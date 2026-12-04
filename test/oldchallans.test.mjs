// node test/oldchallans.test.mjs : Masters > Import old data > Old outward challans (Mark Server file 9, one sheet per kind)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => app.slice(app.indexOf(a), app.indexOf(b));
const blk = cut("const ODC_FIELDS=", "/* ODC_END */");
const itg = cut("function itGuess(", "function itParse(");
const obn = cut("const obNum=", "function obDate(");
const obd = app.slice(app.indexOf("function obDate("), app.indexOf("\n", app.indexOf("return\"\"}", app.indexOf("function obDate(")) + 1));
const key = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const { odcParse, odcDcRec, odcRcRec, odcOut, odcKind } = new Function("key", `
  const itNorm=s=>String(s??"").toLowerCase().replace(/[^a-z0-9]+/g,"");const IT_FIELDS=[];
  const r2=v=>Math.round((+v||0)*100)/100;const dmy=iso=>{if(!iso)return"";const[y,m,d]=iso.split("-");return d+"/"+m+"/"+y};
  function addDays(iso,n){const t=new Date(String(iso).slice(0,10)+"T00:00:00Z");t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10)}
  const oldJob=v=>{const m=String(v||"").toUpperCase().match(/ZT[\\s-]*(\\d+)/);return{job:m?"ZT"+m[1]:"",oldRef:""}};
  ${obn}${obd}${itg}${blk};return{odcParse,odcDcRec,odcRcRec,odcOut,odcKind}`)(key);

const H = ["Challan No", "Challan date", "Plant", "Party name", "Party GSTIN", "Sales order No / our PO / JW order No", "Customer PO No", "Customer inward challan No", "Customer inward challan date",
  "Our inward receipt No", "Inward received date", "Job No", "Item", "Description", "HSN", "Qty", "Unit", "Rate", "Value", "GST amount", "Process / purpose", "Returnable (Y/N)",
  "Inter-plant (to our own plant)", "Qty received back", "Received back on (GRN)", "Invoice No if billed", "Vehicle No", "E-way bill No", "LR No", "Remarks", "Cancelled", "Old challan No (raw)",
  "Party code", "Source table", "Header id", "Line id"];
const R = (o) => H.map((h) => o[h] ?? "");
const sheets = [
  { sn: "Summary", rows: [["Old outward challans"], [], ["Kind", "Plant", "Month", "Challans"], ["Delivery", "P1", "Oct", 1]] },
  { sn: "Delivery challans", rows: [H,
    R({ "Challan No": "J0084/26-27", "Challan date": "03/10/2026", Plant: "P2", "Party name": "General Industrial Controls Private Limited", "Party GSTIN": "27AAACG6241J1ZM", "Job No": "ZT2242", Item: "Mould and Tool Child parts", Description: "ZT 2242-2243 SH PAD", HSN: "84801000", Qty: 2, Unit: "nos", Rate: 1000, Value: 2000, "Invoice No if billed": "Marked BILLED (no invoice link)", "Inter-plant (to our own plant)": "No", Cancelled: "No" }),
    R({ "Challan No": "J0084/26-27", "Challan date": "03/10/2026", Plant: "P2", "Party name": "General Industrial Controls Private Limited", Item: "Mould and Tool Child parts", Description: "ZT 2242-2243 SLIDER STOPPER", Qty: 4, Unit: "nos", Rate: 0, Value: 0, Cancelled: "No" }),
    R({ "Challan No": "J0090/26-27", "Challan date": "05/10/2026", Plant: "P2", "Party name": "X", Description: "Y", Qty: 1, Cancelled: "Yes" })] },
  { sn: "Job work returns", rows: [H,
    R({ "Challan No": "Z0239/26-27", "Challan date": "11/10/2026", Plant: "P1", "Party name": "VISISTA MOLDS & TOOLS", "Customer inward challan No": "NO DC", "Customer inward challan date": "07/10/2026", "Our inward receipt No": "1626/26-27", Item: "GUN DRILLING", Description: "LABOUR CHARGES FOR GUN DRILLING OF VM_2650 CORE", HSN: "998898", Qty: 1, Unit: "NOS", "Process / purpose": "No Process", "Invoice No if billed": "Z1435/26-27", Cancelled: "No" })] },
  { sn: "Inter-plant transfers", rows: [H,
    R({ "Challan No": "Z0232/26-27", "Challan date": "04/10/2026", Plant: "P1", "Party name": "ZOOM TECHNOLOGIES ( JADHAVWADI)", "Customer inward challan No": "00676", "Job No": "ZT2290", Description: "ZT2290 CAVITY PLATE", Qty: 1, "Inter-plant (to our own plant)": "Yes" })] },
  { sn: "Job work out", rows: [H,
    R({ "Challan No": "Z00237/26-27", "Challan date": "07/10/2026", Plant: "P1", "Party name": "MANAR TOOLS PVT. LTD.", "Party GSTIN": "27AAJCM0141N1ZC", Item: "GUN DRILL RE TIPPING", Description: "DIA 11X1400 BENDING", Qty: 1, Unit: "NOS", Rate: 1, Value: 1, "Process / purpose": "BENDING", "Returnable (Y/N)": "Y", "Qty received back": 1, "Received back on (GRN)": "Z01646 (17/10/2026)" }),
    R({ "Challan No": "Z00237/26-27", "Challan date": "07/10/2026", Plant: "P1", "Party name": "MANAR TOOLS PVT. LTD.", Item: "GUN DRILL RE TIPPING", Description: "DIA 8X1800", Qty: 1, Unit: "NOS", Rate: 1, Value: 1, "Qty received back": 0 }),
    R({ "Challan No": "J00685/26-27", "Challan date": "02/10/2026", Plant: "P2", "Party name": "ZOOM TECHNOLOGIES (TALAWADE)", "Sales order No / our PO / JW order No": "ZT2292", "Job No": "ZT2292", Description: "GUN DRILLING FOR ZT2292 SPACER", Qty: 2, "Inter-plant (to our own plant)": "Yes", "Qty received back": 2, "Received back on (GRN)": "returned by other plant on Z0232/26-27 (04/10/2026)" })] },
  { sn: "Columns", rows: [["Table", "Column"], ["CsChaO", "ChallanNo"]] }];

assert.equal(odcKind("Job work out"), "rc"); assert.equal(odcKind("Job work returns"), "Job work return"); assert.equal(odcKind("Inter-plant transfers"), "Inter-plant"); assert.equal(odcKind("Delivery challans"), "Delivery");
const P = odcParse(sheets);
assert.deepEqual(P.used, ["Delivery challans", "Job work returns", "Inter-plant transfers", "Job work out"], "Summary and Columns sheets are not challans");
assert.deepEqual(P.cnl, ["J0090/26-27"], "cancelled challans are left out");
assert.deepEqual(P.dcs.map((h) => [h.no, h.kind, h.lines.length]), [["J0084/26-27", "Delivery", 2], ["Z0232/26-27", "Inter-plant", 1], ["Z0239/26-27", "Job work return", 1]]);
assert.deepEqual(P.rcs.map((h) => [h.no, h.lines.length]), [["J00685/26-27", 1], ["Z00237/26-27", 2]]);
const j84 = P.dcs[0]; assert.equal(j84.date, "2026-10-03"); assert.equal(j84.lines[0].unit, "NOS"); assert.equal(j84.lines[0].rate, 1000); assert.equal(j84.lines[1].qty, 4);

const o = { at: "2026-12-04T00:00:00.000Z", fname: "9.xlsx", closeOut: false };
const d = odcDcRec(j84, o);
assert.equal(d.old, true); assert.equal(d.no, "J0084/26-27"); assert.equal(d.job, "ZT2242"); assert.equal(d.so, ""); assert.ok(d.lines.every((l) => l.i == null), "old challans never count as dispatched on a sales order");
assert.match(d.remark, /Invoice Marked BILLED/);
const r = odcDcRec(P.dcs[2], o);
assert.equal(r.oldKind, "Job work return"); assert.equal(r.custDC, "", "\"NO DC\" is not a challan number"); assert.equal(r.oldInward, "1626/26-27"); assert.equal(r.oldInv, "Z1435/26-27"); assert.equal(r.lines[0].process, undefined);

const z = P.rcs[1], rc = odcRcRec(z, o);
assert.equal(odcOut(z), 1); assert.equal(rc.status, "Partly returned"); assert.equal(rc.no, "Z00237/26-27"); assert.equal(rc.old, true);
assert.deepEqual(rc.returns, [{ date: "2026-10-17", dc: "Z01646 (17/10/2026)", by: "Old ERP", qty: [1, 0], old: true }]);
assert.deepEqual(rc.lines.map((l) => [l.desc, l.qty, l.ret, l.remark]), [["DIA 11X1400 BENDING", 1, 1, "GUN DRILL RE TIPPING"], ["DIA 8X1800", 1, 0, "GUN DRILL RE TIPPING"]]);
assert.equal(rc.expected, "2026-11-06"); assert.equal(rc.purpose, "BENDING");
const rcc = odcRcRec(z, { ...o, closeOut: true }); assert.equal(rcc.status, "Closed"); assert.match(rcc.closedNote, /not received back/);
const ip = odcRcRec(P.rcs[0], o); assert.equal(ip.status, "Closed"); assert.equal(ip.closedAt, "2026-10-04"); assert.equal(ip.interPlant, true); assert.equal(ip.oldOrder, "ZT2292");

// the app wires it in
assert.ok(app.includes('["odc","Old outward challans"')); assert.ok(app.includes('if(k==="odc"){odcImport(f);return}'));
assert.ok(app.includes("const rgpEditable=c=>!!c&&!c.old&&"), "old job work out challans cannot be edited");
assert.ok(!/RC-\$\{c\.no\}/.test(app), "returnable challan labels go through rcLbl");
console.log("oldchallans ok");
