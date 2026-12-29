// node test/sez.test.mjs : SEZ (LUT) tax invoice (2026-12-29): no GST, inter-state, e-invoice SEZWOP, GSTR-1 6B (not nil rated), 3B 3.1(b), print line, Tally ledger
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i >= 0 && j > i, "slice " + a); return app.slice(i, j) };
const core = cut("const lnAmt=l=>", "function einvCheck(");
const chk = cut("function einvCheck(", "\n  return P}") + "\n  return P}";
const gst = cut("function gstData(P)", "/* ITC from booked GRNs");
const sheets = cut("function gst1Sheets(P)", "const G1_WORDS=");
const notes = cut("/* credit note on an SEZ", "const dnAdj=") + cut("function einvNoteJSON", "async function einvExportMixed");
const cust = [{ name: "Portescap", gstin: "27AAACK4896K1ZZ", state: "27", sez: "Yes", pin: "400096", addr: "SEEPZ-SEZ, Andheri", city: "Mumbai" },
  { name: "Local Ltd", gstin: "27AAAAA0000A1Z5", state: "27", pin: "411001", addr: "Bhosari", city: "Pune" }];
const env = {
  invoices: [], cnotes: [], grns: [], dnotes: [],
  custByName: (n) => cust.find((c) => c.name === n) || null, key: (s) => String(s || "").toLowerCase().trim(),
  fyOf: (d) => { const y = +d.slice(0, 4), m = +d.slice(5, 7), f = m >= 4 ? y : y - 1; return `${f % 100}-${(f + 1) % 100}` },
  today: () => "2026-12-29", dmy: (d) => d.split("-").reverse().join("/"), isIntra: (c) => ((cust.find((x) => x.name === c) || {}).state || "27") === "27",
  sellerCfg: () => ({ sAddr1: "Plot C1", sLoc: "PUNE", sPin: "412114" }), salesCfg: () => ({}), COMPANY: { gstin: "27AAAFZ0000A1Z0", name: "ZOOM" },
  invNo: (x) => "J" + x.no, dMon: (d) => d, inPlant: () => true, inR: (d, P) => d >= P.from && d <= P.to, 
  posLbl: (s) => s, suppliers: [], ntInvId: (v) => v.fy + "-" + v.no, idx: (n, A, b) => b(A), ntNo: (t, n) => "CN" + n.no,
 uqc: (u) => u || "NOS", gstinOk: (g) => /^\d{2}[A-Z0-9]{13}$/.test(String(g || "")),
};
const names = Object.keys(env);
const R = new Function(...names, `${core}\n${chk}\n${gst}\n${sheets}\n${notes}\nreturn{ntSez,ntCalc,einvNoteJSON,custSez,invSez,invCalc,einvJSON,einvCheck,sezLutBad,sezLastLut,gst1,gst1Sheets,SEZ_WORDS}`)(...names.map((k) => env[k]));

const sez = { no: 348, plant: "P2", fy: "26-27", date: "2026-12-29", cust: "Portescap", gst: 18, sez: true, lut: "AD271226062232C", lutDt: "2026-12-29", lines: [{ desc: "Mould base", hsn: "84801000", qty: 1, unit: "NOS", rate: 112000 }] };
const k = R.invCalc(sez);
assert.equal(k.sez, true);
assert.equal(k.intra, false, "SEZ supply is inter-state even inside Maharashtra");
assert.equal(k.cg + k.sg + k.ig, 0, "no GST charged");
assert.equal(k.grand, 112000);
assert.equal(k.groups[0].rt, 18, "applicable rate kept for the e-invoice / GSTR-1 rate");
// normal invoice is unchanged
const loc = { ...sez, cust: "Local Ltd", sez: undefined };
const kl = R.invCalc(loc);
assert.equal(kl.intra, true); assert.equal(kl.cg, 10080); assert.equal(kl.grand, 132160);
// e-invoice
const j = R.einvJSON(sez);
assert.equal(j.TranDtls.SupTyp, "SEZWOP");
assert.equal(j.ItemList[0].IgstAmt + j.ItemList[0].CgstAmt + j.ItemList[0].SgstAmt, 0);
assert.equal(j.ItemList[0].GstRt, 18);
assert.equal(j.ValDtls.TotInvVal, 112000);
assert.equal(R.einvJSON(loc).TranDtls.SupTyp, "B2B");
assert.ok(R.einvCheck({ ...sez, sez: false }).some((p) => /SEZ unit/.test(p)), "SEZ customer without the tick is flagged");
assert.ok(!R.einvCheck(sez).some((p) => /SEZ|LUT/.test(p)));
assert.match(R.sezLutBad({ ...sez, lut: "" }), /LUT No/);
assert.match(R.sezLutBad({ ...sez, lutDt: "2026-03-20" }), /not of this invoice's year/);
assert.equal(R.sezLutBad(sez), "");
env.invoices.push(sez);
assert.deepEqual(R.sezLastLut("26-27"), { lut: "AD271226062232C", lutDt: "2026-12-29" });
assert.deepEqual(R.sezLastLut("27-28"), { lut: "", lutDt: "" });
// GSTR-1: 6B, not nil rated; b2b sheet invoice type
env.invoices.push({ ...loc, no: 349 });
const P = { from: "2026-12-01", to: "2026-12-31" }, G = R.gst1(P);
assert.equal(G.T.SEZWOP.n, 1); assert.equal(G.T.SEZWOP.a, 112000);
assert.equal(G.T.NIL.a, 0, "not counted as nil rated");
assert.equal(G.T.B2B.n, 1);
const b2b = R.gst1Sheets(P).find((s) => s[0] === "b2b")[1];
assert.deepEqual(b2b.map((r) => r["Invoice Type"]).sort(), ["Regular B2B", "SEZ supplies without payment"]);
assert.equal(b2b.find((r) => r["Invoice Type"] !== "Regular B2B")["Taxable Value"], 112000);
assert.equal(R.gst1Sheets(P).find((s) => s[0] === "exemp")[1].length, 0);
// credit note against the SEZ invoice: no GST, SEZWOP, 9B SEZ, 3B nets
const cn = { fy: "26-27", no: 5, date: "2026-12-30", party: "Portescap", inv: "26-27-348", reason: "Rate difference", lines: [{ desc: "Mould base", hsn: "84801000", qty: 1, unit: "NOS", rate: 12000, tax: 18 }] };
const kc = R.ntCalc("cn", cn);
assert.equal(kc.sez, true); assert.equal(kc.intra, false); assert.equal(kc.tax, 0); assert.equal(kc.grand, 12000);
assert.equal(R.ntCalc("cn", { ...cn, party: "Local Ltd", inv: "" }).tax, 2160, "normal note keeps GST");
assert.equal(R.ntCalc("cn", { ...cn, inv: "" }).sez, false, "unlinked note needs the tick");
assert.equal(R.ntCalc("cn", { ...cn, inv: "", sez: true }).tax, 0);
const jn = R.einvNoteJSON(cn);
assert.equal(jn.TranDtls.SupTyp, "SEZWOP"); assert.equal(jn.DocDtls.Typ, "CRN"); assert.equal(jn.ValDtls.TotInvVal, 12000); assert.equal(jn.RefDtls.PrecDocDtls[0].InvNo, "J348");
assert.ok(!R.einvCheck({ cust: "Portescap", lines: cn.lines, fy: "", no: "", cn: 1, sez: true }).some((p) => /SEZ|LUT/.test(p)), "note needs no LUT of its own");
env.cnotes.push(cn);
const G2 = R.gst1(P);
assert.equal(G2.T.CDNSEZ.n, 1); assert.equal(G2.T.CDNSEZ.a, -12000); assert.equal(G2.T.CDNR.n, 0);
const cdnr = R.gst1Sheets(P).find((s) => s[0] === "cdnr")[1];
assert.equal(cdnr.length, 1); assert.equal(cdnr[0]["Note Supply Type"], "SEZ supplies without payment"); assert.equal(cdnr[0]["Taxable Value"], 12000);
for (const s of ['id="nt-sez" data-nf="sez"', 'row("CDNSEZ","9B', 'Credit note on supply to SEZ unit', 'kind:k.sez?"CDNSEZ"']) assert.ok(app.includes(s), "missing " + s);
// wiring
for (const s of ['id="sd-sez" data-sf="sez"', 'data-sf="lut"', 'data-sf="lutDt"', '["sez","SEZ unit (supply under LUT, no GST)",0,"yn"]', 'row("SEZWOP","6B', "<b>3.1(b)</b> Zero rated", '["s","sz","Sales ledger (SEZ under LUT)"', 'sled=k.sez&&tlxV(C,"sz",pl)', "${k.sez?`<tr><td colspan=\"2\" class=\"sezln\"><b>${SEZ_WORDS}.</b>", "(LUT) On Amt"])
  assert.ok(app.includes(s), "missing " + s);
assert.match(R.SEZ_WORDS, /UNDER LETTER OF UNDERTAKING WITHOUT PAYMENT OF INTEGRATED TAX/);
console.log("sez ok");
