// Owner-only "do" tools of the Claude connector (owner 2026-12-09: "make it happen, for me only").
// Only a connector key made by the owner (ERP user YUSUF, or CLAUDE_DO_USER on Netlify) while he is Admin gets these tools; every other key
// does not even see them. Every change is two steps: a prepare_* tool builds the exact record and shows a preview with an action id,
// then confirm_action saves it, which Claude calls only after the owner says yes in the chat. A confirm rebuilds the record from the
// current data first: if anything but the next free number changed, it stops and shows the new preview.
// Saves go into records + record_history like the app's own saves, changed by "YUSUF (via Claude)". undo_action puts a record back
// while nobody has changed it since. POs are saved as Draft only (approval and printing stay in the ERP); invoices only as a draft
// that Accounts open on Sales > Tax invoices (the ERP gives the number when they save it). Nothing is ever sent to anyone.
import { pcDay, pcRange, pcKeys } from "./pcact.mjs";
import { randomBytes } from "node:crypto";
import { ledgerView } from "./tally.mjs";
import { rightsKit } from "./rights.mjs";
import "../public/hr-calc.js"; // the same salary rules as the ERP and MY ZT (sets globalThis.HRC)
const HRC = globalThis.HRC;
// small copies of the helpers in netlify/ess.mjs (that file pulls in web-push; keep them the same)
const ukeyE = (x) => String(x || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const attId = (code, m) => ukeyE(code).replace(/ /g, "") + "|" + m;
function salFor(s, m) { if (!s) return null; const H = (Array.isArray(s.hist) ? s.hist : []).filter((h) => h && +h.rate > 0 && (!h.from || h.from <= m)).sort((a, b) => String(a.from || "").localeCompare(String(b.from || ""))); const h = H[H.length - 1]; return h ? { type: h.type === "Daily" ? "Daily" : "Monthly", rate: +h.rate } : null; }
const ADJ_F = ["payout", "add1", "add2", "can", "tds", "d1", "d2"], ADJ_N = { can: "ncan", d1: "nd1", d2: "nd2", add1: "na1", add2: "na2" };
function adjOf(s, m) { const p = s && s.adj && s.adj[m]; if (!p) return null; const o = {}; ADJ_F.forEach((f) => { if (+p[f] > 0) { o[f] = Math.round(+p[f]); const n = ADJ_N[f]; if (n && p[n]) o[n] = String(p[n]).slice(0, 40); } }); return Object.keys(o).length ? o : null; }
function poutOf(set, rec, eid, m) { if (!set || !set.live || (set.from && m < set.from) || !rec || !rec.ok || !rec.ok.per) return null; const q = rec.ok.per[eid] || { a: 0 }; return { a: Math.max(0, Math.round(+q.a || 0)) }; }

export const doOwner = () => String(process.env.CLAUDE_DO_USER || "YUSUF").trim();
const HIST = (sql) => `WITH w AS (${sql} RETURNING coll,id,data,deleted,rev,created_rev,updated_by), h AS (INSERT INTO record_history(coll,id,data,deleted,rev,changed_by) SELECT coll,id,data,deleted,rev,updated_by FROM w) SELECT coll,id,rev,created_rev FROM w`;
const UPSERT = HIST(`INSERT INTO records(coll,id,data,deleted,rev,created_rev,updated_by) VALUES($1,$2,$3,$4,nextval('rev_seq'),currval('rev_seq'),$5)
  ON CONFLICT (coll,id) DO UPDATE SET data=EXCLUDED.data,deleted=EXCLUDED.deleted,rev=EXCLUDED.rev,updated_at=NOW(),updated_by=EXCLUDED.updated_by`);
const KEEP_MIN = 30; // a preview can be confirmed for 30 minutes

const todayIST = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const nowISO = () => new Date().toISOString();
const key = (s) => String(s ?? "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const r2 = (n) => Math.round((+n || 0) * 100) / 100;
const inr = (n) => "₹ " + (+n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const itId = () => Date.now().toString(36) + randomBytes(4).toString("hex").slice(0, 5);
const fyOf = (d) => { const y = +d.slice(0, 4), m = +d.slice(5, 7); const s = m >= 4 ? y : y - 1; return String(s % 100).padStart(2, "0") + "-" + String((s + 1) % 100).padStart(2, "0"); };
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ""));
const bad = (msg) => Object.assign(new Error(msg), { user: true });

// same defaults as app.html (PLANT_DEF, COMPANY, salesCfg)
const PLANT_DEF = [{ id: "P1", name: "Plant 1 - Talwade", short: "Talwade", pre: "Z", addr1: "Plot No.C1, Gat No.100, Behind Zunka Hotel", addr2: "Jyotiba Nagar, Talwade", loc: "PUNE", pin: "412114", ph: "7030953792" },
  { id: "P2", name: "Plant 2 - Jadhavwadi", short: "Jadhavwadi", pre: "J", addr1: "Gat No 669 and 670, Industrial Estate, Wadacha Mala", addr2: "Jadhavwadi, Chikhali", loc: "PUNE", pin: "411062", ph: "7030953792" }];
export const COMPANY = { name: "ZOOM TECHNOLOGIES", gstin: "27AMAPD1813A1Z0", pan: "AMAPD1813A", state: "27 Maharashtra" };
const BANK_DEF = "Name: Kotak Mahindra Bank\nAccount Name: Zoom Technologies\nBranch: Bhosari\nAccount No.: 0212771835 ( Current )\nIFSC: KKBK0001774";
const INV_TERMS = "Payment to be made by A/c. Payee Cheque Only.\nInterest @18% will be charged on bill not paid within due date.";
const plantsOf = (m) => PLANT_DEF.map((d) => Object.assign({}, d, ((m && m.plants) || []).find((x) => x && x.id === d.id) || {}));
const plantAddr = (m, id) => { const p = plantsOf(m).find((x) => x.id === id); return p ? `${p.addr1}, ${p.addr2}, ${p.loc.charAt(0) + p.loc.slice(1).toLowerCase()} - ${p.pin}` : ""; };
const serL = (m, pl) => String((plantsOf(m).find((x) => x.id === pl) || {}).pre || "").replace(/[^A-Za-z0-9]/g, "") || (pl === "P2" ? "J" : "Z");
const STATES = { "27": "Maharashtra", "24": "Gujarat", "29": "Karnataka", "33": "Tamil Nadu", "36": "Telangana", "37": "Andhra Pradesh", "07": "Delhi", "06": "Haryana", "09": "Uttar Pradesh", "08": "Rajasthan", "23": "Madhya Pradesh", "30": "Goa", "32": "Kerala", "19": "West Bengal", "03": "Punjab", "22": "Chhattisgarh", "21": "Odisha", "10": "Bihar", "20": "Jharkhand", "05": "Uttarakhand" };
const stOf = (c) => { const g = String((c && c.gstin) || "").slice(0, 2); if (/^\d\d$/.test(g)) return g; const st = String((c && c.state) || "").padStart(2, "0"); return /^\d\d$/.test(st) && st !== "00" ? st : "27"; };
const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

async function masters(q) { const r = await q("SELECT data FROM records WHERE coll='masters' AND id='_' AND NOT deleted"); return (r[0] && r[0].data) || {}; }
const all = async (q, coll) => (await q("SELECT id, data FROM records WHERE coll=$1 AND NOT deleted", [coll])).map((r) => ({ id: r.id, ...(r.data || {}), _id: r.id }));

// who may use the do tools: the key must be made by the owner, and the owner must still be Admin in Users & rights
export async function doWho(q, k) {
  const owner = doOwner(); if (!k || !k.created_by || key(k.created_by) !== key(owner)) return null;
  const u = ((await masters(q)).users || []).find((x) => x && key(x.name) === key(owner));
  return u && u.role === "Admin" ? u.name : null;
}

// one party / item by name or code: exact name, then code, then the only one containing the words
function pick(list, name, what, extra = (x) => [x.code]) {
  const k = key(name); if (!k) throw bad(`Say which ${what}`);
  const live = list.filter((x) => x && x.name && x.active !== "No");
  let hit = live.filter((x) => key(x.name) === k); if (hit.length === 1) return hit[0];
  hit = live.filter((x) => extra(x).some((c) => c && key(c) === k)); if (hit.length === 1) return hit[0];
  const words = k.split(" ");
  hit = live.filter((x) => { const t = key([x.name, ...extra(x)].join(" ")); return words.every((w) => t.includes(w)); });
  if (hit.length === 1) return hit[0];
  if (!hit.length) throw bad(`No ${what} matches "${name}". Check the name, or add it first with prepare_master.`);
  throw bad(`More than one ${what} matches "${name}": ${hit.slice(0, 8).map((x) => x.name + (x.code ? " (" + x.code + ")" : "")).join("; ")}. Ask the owner which one.`);
}

function lineList(lines, items, need) {
  if (!Array.isArray(lines) || !lines.length) throw bad("Give at least one line (what, qty, unit, rate)");
  if (lines.length > 60) throw bad("At most 60 lines");
  return lines.map((l, i) => {
    const it = l.item ? pick(items, l.item, "item") : (items.find((x) => x && x.active !== "No" && key(x.name) === key(l.desc)) || null);
    const desc = String(l.desc || (it && it.name) || "").trim().slice(0, 600); if (!desc) throw bad(`Line ${i + 1}: say what it is`);
    const qty = +l.qty; if (!(qty > 0)) throw bad(`Line ${i + 1} (${desc}): give a quantity above 0`);
    const rate = l.rate === "" || l.rate == null ? NaN : +l.rate; if (!(rate >= 0)) throw bad(`Line ${i + 1} (${desc}): give the rate per unit before GST`);
    const tax = l.tax != null && l.tax !== "" ? +l.tax : it && it.gst !== "" && it.gst != null ? +it.gst : need.tax;
    if (![0, 5, 12, 18, 28].includes(tax)) throw bad(`Line ${i + 1}: GST must be 0, 5, 12, 18 or 28`);
    const dis = +l.dis || 0; if (dis < 0 || dis >= 100) throw bad(`Line ${i + 1}: discount % must be 0 to 99`);
    return { desc, item: it ? it.name : "", hsn: String(l.hsn || (it && it.hsn) || "").trim(), tax, qty, unit: String(l.unit || (it && (it.puom || it.unit)) || "NOS").toUpperCase().slice(0, 10), rate, dis };
  });
}

// ---------- builders: each returns { coll, id, isNew, data, sig, preview } from the CURRENT data ----------
const B = {};

// PO: next number of the plant's series (as nextPONo in app.html: highest in saved, or the lowest deleted number - 1 when the series is empty)
async function nextPO(q, m, pl, fy) {
  const L = serL(m, pl), re = new RegExp("^" + L + "\\s*/\\s*(\\d+)\\s*/\\s*" + fy.replace("-", "\\-") + "$", "i");
  let hi = null; for (const r of await q("SELECT data->>'no' AS no FROM records WHERE coll='saved' AND NOT deleted")) { const x = String(r.no || "").trim().match(re); if (x) hi = Math.max(hi || 0, +x[1]); }
  if (hi == null) { let lo = null; for (const r of await q("SELECT data->>'no' AS no FROM records WHERE coll='deletedPOs' AND NOT deleted")) { const x = String(r.no || "").trim().match(re); if (x) lo = lo == null ? +x[1] : Math.min(lo, +x[1]); } if (lo != null) hi = lo - 1; }
  return `${L}/${String((hi || 0) + 1).padStart(4, "0")}/${fy}`;
}
B.po = async (q, a, who) => {
  const m = await masters(q), sup = pick(await all(q, "suppliers"), a.supplier, "supplier", (x) => [x.code, x.gstin]);
  const plant = String(a.plant || "").toUpperCase(); if (!["P1", "P2"].includes(plant)) throw bad("Say the plant: P1 (Talawade) or P2 (Jadhavwadi)");
  const date = a.date ? String(a.date) : todayIST(); if (!isDate(date)) throw bad("Date as YYYY-MM-DD");
  if (a.needBy && !isDate(a.needBy)) throw bad("Delivery-by date as YYYY-MM-DD");
  const lines = lineList(a.lines, await all(q, "items"), { tax: 18 }).map((l) => ({ desc: l.desc, item: l.item, spec: l.desc, hsn: l.hsn, tax: l.tax, qty: l.qty, unit: l.unit, rate: l.rate, dis: l.dis }));
  const sub = lines.reduce((s, l) => s + l.qty * l.rate * (1 - l.dis / 100), 0), tax = lines.reduce((s, l) => s + l.qty * l.rate * (1 - l.dis / 100) * l.tax / 100, 0);
  const no = await nextPO(q, m, plant, fyOf(date)), inter = stOf(sup) !== "27";
  const data = { no, date, sup: sup.name, supAddr: sup.addr || "", ref: String(a.ref || "").slice(0, 60), refDate: a.ref ? date : "", attn: String(a.attn || sup.contact || "").slice(0, 80), venCode: sup.gstin || "",
    terms: String(a.terms || sup.terms || "60 Days").slice(0, 120), transport: String(a.transport || "").slice(0, 120), validity: "", reqNo: "", needBy: a.needBy || "", plant, deliv: plantAddr(m, plant),
    gstmode: inter ? "inter" : "intra", remark: String(a.remark || "").slice(0, 400), lines, status: "Draft", total: Math.round(sub + tax), savedAt: nowISO(), viaClaude: true,
    history: [{ by: who, action: "Made through Claude as a draft (not sent for approval)", at: nowISO(), comment: "" }] };
  const { no: _n, savedAt: _s, history: _h, ...rest } = data;
  return { coll: "saved", id: no, isNew: true, data, sig: JSON.stringify(rest),
    preview: { what: "Purchase order (saved as DRAFT, not sent for approval)", "PO No.": no + " (next free number; fixed when saved)", date, plant: plantsOf(m).find((p) => p.id === plant).name, supplier: `${sup.name}${sup.code ? " (" + sup.code + ")" : ""}`, supplier_gstin: sup.gstin || "(none)",
      gst: inter ? "IGST (supplier outside Maharashtra)" : "CGST + SGST", terms: data.terms, delivery_by: data.needBy || "-", ref: data.ref || "-", remark: data.remark || "-",
      lines: lines.map((l, i) => `${i + 1}. ${l.desc} | ${l.qty} ${l.unit} x ${inr(l.rate)}${l.dis ? " less " + l.dis + "%" : ""} | GST ${l.tax}% | HSN ${l.hsn || "-"} = ${inr(r2(l.qty * l.rate * (1 - l.dis / 100)))}`),
      before_gst: inr(r2(sub)), gst_amount: inr(r2(tax)), total: inr(Math.round(sub + tax)), after_saving: "It shows in the PO list as Draft. Purchase checks it and sends it for approval in the ERP; approval and printing stay in the ERP." } };
};

// sales invoice: a draft only (coll cdraft). The ERP gives the invoice number when Accounts open it on Sales > Tax invoices and save it.
B.invoice = async (q, a, who) => {
  const m = await masters(q), cust = pick(await all(q, "customers"), a.customer, "customer", (x) => [x.code, x.gstin]);
  const plant = String(a.plant || "").toUpperCase(); if (!["P1", "P2"].includes(plant)) throw bad("Say the plant: P1 (Talawade) or P2 (Jadhavwadi)");
  const date = a.date ? String(a.date) : todayIST(); if (!isDate(date)) throw bad("Date as YYYY-MM-DD");
  const gst = a.gst == null || a.gst === "" ? 18 : +a.gst; if (![0, 5, 12, 18, 28].includes(gst)) throw bad("GST must be 0, 5, 12, 18 or 28");
  const lines = lineList(a.lines, await all(q, "items"), { tax: gst }).map((l) => ({ desc: l.desc, hsn: l.hsn, qty: l.qty, unit: l.unit, rate: l.rate, ...(l.tax !== gst ? { tax: l.tax } : {}) }));
  if (a.custPODate && !isDate(a.custPODate)) throw bad("Customer PO date as YYYY-MM-DD");
  const intra = stOf(cust) === "27"; let ass = 0, t = 0;
  lines.forEach((l) => { const x = r2(l.qty * l.rate); ass += x; t += intra ? 2 * r2(x * (l.tax ?? gst) / 200) : r2(x * (l.tax ?? gst) / 100); });
  const id = "cd" + itId();
  const data = { id, kind: "inv", status: "Open", plant, date, cust: cust.name, custPO: String(a.custPO || "").slice(0, 60), custPODate: a.custPODate || "", job: String(a.job || "").slice(0, 40), gst, lines,
    note: String(a.note || "").slice(0, 400), by: who, at: nowISO(), via: "Claude", ass: r2(ass), grand: Math.round(ass + t) };
  const { id: _i, at: _a, ...rest } = data;
  return { coll: "cdraft", id, isNew: true, data, sig: JSON.stringify(rest),
    preview: { what: "Sales invoice DRAFT (no invoice number yet, nothing sent, no e-invoice)", plant: plantsOf(m).find((p) => p.id === plant).name, date, customer: `${cust.name}${cust.code ? " (" + cust.code + ")" : ""}`, customer_gstin: cust.gstin || "(none)",
      gst: intra ? `CGST + SGST ${gst}%` : `IGST ${gst}%`, customer_po: data.custPO ? `${data.custPO}${data.custPODate ? " dt " + data.custPODate : ""}` : "-", project: data.job || "-",
      lines: lines.map((l, i) => `${i + 1}. ${l.desc} | ${l.qty} ${l.unit} x ${inr(l.rate)} | HSN ${l.hsn || "-"}${l.tax != null ? " | GST " + l.tax + "%" : ""} = ${inr(r2(l.qty * l.rate))}`),
      before_gst: inr(r2(ass)), gst_amount: inr(r2(t)), total_rounded: inr(Math.round(ass + t)),
      after_saving: "Shows on Sales > Tax invoices under 'Drafts made by Claude'. Accounts press Open, check it, and Save: the ERP gives the invoice number then, and e-invoice / printing stay in the ERP." } };
};

// QC CAPA from a customer complaint (owner 2026-12-10: "if sales has not raised the CAPA, Claude raises it"). Saved as Open, numbered like capaNext
// in app.html (highest no + 1); QC then allots it and the responsible person writes the RCA in the ERP / MY ZT app as usual. Claude never writes the RCA.
B.capa = async (q, a, who) => {
  const m = await masters(q), cust = pick(await all(q, "customers"), a.customer, "customer", (x) => [x.code, x.gstin]);
  const plant = String(a.plant || "").toUpperCase(); if (!["P1", "P2"].includes(plant)) throw bad("Say the plant: P1 (Talawade) or P2 (Jadhavwadi)");
  const date = a.date ? String(a.date) : todayIST(); if (!isDate(date)) throw bad("Date as YYYY-MM-DD");
  const due = a.due ? String(a.due) : new Date(Date.parse(date + "T00:00:00Z") + 2 * 864e5).toISOString().slice(0, 10); if (!isDate(due)) throw bad("Due date as YYYY-MM-DD");
  const prob = String(a.problem || "").trim().slice(0, 1000); if (!prob) throw bad("Say the problem the customer reported");
  const src = String(a.source || "").trim().slice(0, 300);
  let hi = 0; for (const r of await q("SELECT data->>'no' AS no FROM records WHERE coll='capa' AND NOT deleted")) hi = Math.max(hi, +r.no || 0);
  const no = hi + 1;
  const data = { no, date, src: "Customer", job: String(a.job || "").trim().slice(0, 40), cust: cust.name, part: String(a.part || "").trim().slice(0, 200), prob: prob + (src ? `\n(Complaint: ${src})` : ""),
    loss: [], dept: String(a.dept || "Quality").trim().slice(0, 60), emp: "", empCode: "", cost: 0, owner: "", root: "", corr: "", prev: "", due, status: "Open", plant, by: who, at: nowISO(), via: "Claude" };
  const { no: _n, at: _a, ...rest } = data;
  return { coll: "capa", id: String(no), isNew: true, data, sig: JSON.stringify(rest),
    preview: { what: "Customer CAPA (saved as Open; QC allots it and the RCA is written in the ERP as usual)", "CAPA No.": `CAPA-${no} (next free number; fixed when saved)`, date, plant: plantsOf(m).find((p) => p.id === plant).name,
      customer: `${cust.name}${cust.code ? " (" + cust.code + ")" : ""}`, project: data.job || "-", part: data.part || "-", problem: prob, complaint_source: src || "-", responsible_dept: data.dept, due,
      after_saving: "Shows in QC > CAPA as Open. QC allots it to the person responsible, who writes root cause, corrective and preventive action; QC approves and closes it." } };
};

// masters: a new supplier, customer or item
B.master = async (q, a, who) => {
  const kind = String(a.kind || "").toLowerCase(), f = a.fields && typeof a.fields === "object" ? a.fields : {};
  const S = (k, n = 200) => String(f[k] ?? "").trim().slice(0, n);
  const name = S("name").toUpperCase().replace(/\s+/g, " "); if (!name) throw bad("Give the name");
  if (kind === "supplier" || kind === "customer") {
    const coll = kind === "supplier" ? "suppliers" : "customers", list = await all(q, coll);
    const gstin = S("gstin", 15).toUpperCase(); if (gstin && !GSTIN_RE.test(gstin)) throw bad(`GSTIN ${gstin} does not look right (15 characters, e.g. 27ABCDE1234F1Z5)`);
    const same = list.find((x) => key(x.name) === key(name)); if (same) throw bad(`${same.name} is already a ${kind}${same.code ? " (" + same.code + ")" : ""}`);
    const g2 = gstin && list.find((x) => String(x.gstin || "").toUpperCase() === gstin); if (g2) throw bad(`GSTIN ${gstin} is already on ${kind} ${g2.name}`);
    const state = gstin ? gstin.slice(0, 2) : (S("state", 2) || "27");
    const data = { ...(kind === "customer" ? { id: itId() } : {}), name, addr: S("addr", 600), city: S("city", 60), gstin, pan: gstin ? gstin.slice(2, 12) : S("pan", 10).toUpperCase(), state, stname: STATES[state] || "",
      phone: S("phone", 40), email: S("email", 120), contact: S("contact", 80), terms: S("terms", 60) || (kind === "supplier" ? "60 Days" : ""), active: "Yes", addedBy: who, addedAt: nowISO() };
    const id = kind === "supplier" ? key(name) : data.id; const { id: _i, addedAt: _a, ...rest } = data;
    return { coll, id, isNew: true, data, sig: JSON.stringify(rest), preview: { what: `New ${kind}`, ...Object.fromEntries(Object.entries(data).filter(([k, v]) => v && !["id", "addedBy", "addedAt", "active"].includes(k))), code: "given by the ERP when it next opens (next " + (kind === "supplier" ? "S" : "C") + " number)" } };
  }
  if (kind === "item") {
    const list = await all(q, "items"); const same = list.find((x) => key(x.name) === key(name)); if (same) throw bad(`${same.name} is already an item${same.code ? " (" + same.code + ")" : ""}`);
    let code = S("code", 30).toUpperCase();
    if (code) { if (list.some((x) => key(x.code) === key(code))) throw bad(`Item code ${code} is already used`); }
    else { let hi = 0; list.forEach((x) => { const r = String(x.code || "").match(/^ITM-(\d+)$/i); if (r) hi = Math.max(hi, +r[1]); }); code = "ITM-" + String(hi + 1).padStart(4, "0"); }
    const gst = f.gst === "" || f.gst == null ? 18 : +f.gst; if (![0, 5, 12, 18, 28].includes(gst)) throw bad("GST must be 0, 5, 12, 18 or 28");
    const kd = /serv/i.test(S("kind")) ? "Service" : "Item", unit = (S("unit", 10) || "NOS").toUpperCase();
    const data = { id: itId(), kind: kd, active: "Yes", code, name, cat: S("cat", 80).toUpperCase(), unit, puom: unit, suom: unit, hsn: S("hsn", 12), gst, rate: f.rate === "" || f.rate == null ? "" : +f.rate, min: "",
      buy: S("buy") || "Yes", sell: S("sell") || "No", stock: S("stock") || (kd === "Item" ? "Yes" : "No"), type: S("type", 40), addedBy: who, addedAt: nowISO() };
    const { id: _i, addedAt: _a, ...rest } = data;
    return { coll: "items", id: data.id, isNew: true, data, sig: JSON.stringify(rest), preview: { what: "New item", ...Object.fromEntries(Object.entries(data).filter(([k, v]) => v !== "" && !["id", "addedBy", "addedAt", "active", "puom", "suom"].includes(k))) } };
  }
  throw bad("kind must be supplier, customer or item");
};

// user rights: role, rights to add / remove, in both plants or one plant. The Users & rights rules (tools/make-rights.mjs) store it.
B.rights = async (q, a, who) => {
  const m = await masters(q), users = Array.isArray(m.users) ? m.users : [];
  const i = users.findIndex((x) => x && key(x.name) === key(a.user)); if (i < 0) throw bad(`No ERP user "${a.user}". Users: ${users.map((x) => x && x.name).filter(Boolean).join(", ")}`);
  const before = users[i], u = JSON.parse(JSON.stringify(before));
  if (key(u.name) === key(who) && (a.role || (a.remove || []).length)) throw bad("Claude does not change the owner's own role or take away his own rights");
  const K = rightsKit(plantsOf(m).map((p) => ({ id: p.id }))), plant = a.plant ? String(a.plant).toUpperCase() : "";
  if (plant && !["P1", "P2"].includes(plant)) throw bad("Plant must be P1 or P2, or left out for both plants");
  const ROLES = Object.keys(K.ROLE_RIGHTS);
  if (a.role) { const r = ROLES.find((x) => key(x) === key(a.role)); if (!r) throw bad(`Job (role) must be one of: ${ROLES.join(", ")}`); u.role = r; }
  const add = (a.add || []).map(String), rem = (a.remove || []).map(String), unk = [...add, ...rem].filter((k) => !K.ALL_KEYS.includes(k));
  if (unk.length) throw bad(`Unknown right${unk.length > 1 ? "s" : ""}: ${unk.join(", ")}. Use list_rights to see the right names.`);
  if (u.role === "Admin" && (add.length || rem.length)) throw bad("The Admin has every right; nothing to add or remove");
  const now = (pl) => (pl ? K.rightsIn(u, pl) : K.baseRights(u));
  const apply = (arr) => [...new Set(arr.concat(add))].filter((k) => !rem.includes(k));
  const was = Object.fromEntries(plantsOf(m).map((p) => [p.id, K.rightsIn(before, p.id)]));
  if (add.length || rem.length) {
    if (plant) K.rSave(u, apply(now(plant)), plant);
    else if (K.pRightsOn(u)) plantsOf(m).forEach((p) => K.rSave(u, apply(K.rightsIn(u, p.id)), p.id));
    else K.rSave(u, apply(now("")), "");
  }
  const after = Object.fromEntries(plantsOf(m).map((p) => [p.id, K.rightsIn(u, p.id)]));
  const diff = Object.fromEntries(Object.keys(after).map((p) => [p, { added: after[p].filter((k) => !was[p].includes(k)), removed: was[p].filter((k) => !after[p].includes(k)) }]));
  if (JSON.stringify(u) === JSON.stringify(before)) throw bad(`Nothing would change for ${u.name}`);
  const doc = { ...m, users: users.map((x, j) => (j === i ? u : x)) };
  if (!doc.users.some((x) => x && x.role === "Admin")) throw bad("This would leave no Admin");
  return { coll: "masters", id: "_", isNew: false, data: doc, sig: JSON.stringify([before, u]), userBefore: before, userAfter: u,
    preview: { what: `Change rights of ${u.name}`, job: before.role === u.role ? u.role : `${before.role} -> ${u.role}`, plant: plant || "both plants",
      ...Object.fromEntries(Object.entries(diff).map(([p, d]) => [p === "P1" ? "Talawade (P1)" : "Jadhavwadi (P2)", d.added.length || d.removed.length ? `adds ${d.added.join(", ") || "-"}; takes away ${d.removed.join(", ") || "-"}` : "no change"])),
      after_saving: `Takes effect the next time ${u.name}'s ERP page syncs (within a minute). Users & rights shows the same ticks.` } };
};

const KIND_OF = { prepare_po: "po", prepare_invoice: "invoice", prepare_master: "master", prepare_rights: "rights", prepare_capa: "capa" };

// ---------- tools ----------
const S = (d) => ({ type: "string", description: d });
const N = (d) => ({ type: "number", description: d });
const LINES = { type: "array", description: "One per line", items: { type: "object", required: ["desc", "qty", "rate"], additionalProperties: false, properties: {
  desc: S("What it is (as it should print)"), item: S("Optional item name or code from the item master (fills HSN, GST, unit)"), qty: N("Quantity"), unit: S("Unit, e.g. NOS, KGS, SET (default NOS)"),
  rate: N("Rate per unit in rupees, before GST"), hsn: S("Optional HSN / SAC"), tax: N("Optional GST % for this line (0, 5, 12, 18, 28)"), dis: N("Optional discount %") } } };
const ASK = " Show the preview to the owner word for word and call confirm_action only after he clearly says yes to it.";
export const DO_TOOLS = [
  { name: "prepare_po", description: "OWNER ONLY. Build a purchase order from the owner's words and show it before saving. Nothing is saved yet. confirm_action then saves it as a DRAFT PO (not sent for approval; approval and printing stay in the ERP)." + ASK,
    inputSchema: { type: "object", required: ["supplier", "plant", "lines"], additionalProperties: false, properties: { supplier: S("Supplier name or code (from Suppliers)"), plant: S("P1 (Talawade) or P2 (Jadhavwadi)"), lines: LINES,
      date: S("Optional PO date YYYY-MM-DD (default today)"), needBy: S("Optional delivery-by date YYYY-MM-DD"), ref: S("Optional reference, e.g. project ZT2420 or quotation no."), terms: S("Optional payment terms (default the supplier's)"),
      attn: S("Optional kind attention"), transport: S("Optional transport"), remark: S("Optional remark") } } },
  { name: "prepare_invoice", description: "OWNER ONLY. Build a sales (tax) invoice from the owner's words and show it before saving. confirm_action saves it as a DRAFT only: Accounts open it on Sales > Tax invoices and save it, and only then does the ERP give the invoice number. No e-invoice, nothing sent." + ASK,
    inputSchema: { type: "object", required: ["customer", "plant", "lines"], additionalProperties: false, properties: { customer: S("Customer name or code (from Customers)"), plant: S("P1 (Talawade) or P2 (Jadhavwadi)"), lines: LINES,
      gst: N("GST % for the invoice (default 18)"), date: S("Optional invoice date YYYY-MM-DD (default today)"), custPO: S("Optional customer PO No."), custPODate: S("Optional customer PO date YYYY-MM-DD"), job: S("Optional project No., e.g. ZT2350"), note: S("Optional note for Accounts") } } },
  { name: "prepare_capa", description: "OWNER ONLY. Raise a customer-complaint CAPA in QC > CAPA when nobody has raised one (check search_records coll capa first). Built from the complaint (email): customer, plant, project, part, problem. Shows it before saving; confirm_action saves it as Open. Never write root cause or actions: QC and the responsible person do that in the ERP." + ASK,
    inputSchema: { type: "object", required: ["customer", "plant", "problem"], additionalProperties: false, properties: { customer: S("Customer name or code (from Customers)"), plant: S("P1 (Talawade) or P2 (Jadhavwadi)"),
      problem: S("What the customer reports, in their words (short)"), job: S("Optional project No., e.g. ZT2282"), part: S("Optional part, e.g. CORE PLATE"), date: S("Optional complaint date YYYY-MM-DD (default today)"),
      due: S("Optional due date YYYY-MM-DD (default 2 days after the complaint)"), dept: S("Optional department responsible (default Quality)"), source: S("Optional where it came from, e.g. 'email from qa@panasonic.com 09-12-2026, subject ...'") } } },
  { name: "prepare_master", description: "OWNER ONLY. Add a new supplier, customer or item to the masters: checks it is not already there (name, GSTIN, code) and shows it before saving. Supplier / customer codes are given by the ERP." + ASK,
    inputSchema: { type: "object", required: ["kind", "fields"], additionalProperties: false, properties: { kind: { type: "string", enum: ["supplier", "customer", "item"] },
      fields: { type: "object", description: "supplier / customer: name, gstin, addr, city, state (2-digit code if no GSTIN), phone, email, contact, terms. item: name, kind (Item / Service), code (default next ITM-), cat, unit, hsn, gst, rate, buy, sell, stock (Yes/No), type" } } } },
  { name: "list_rights", description: "OWNER ONLY. The names of every user right (e.g. po.create = Create purchase orders) and one user's current rights in each plant, to prepare a rights change.",
    inputSchema: { type: "object", additionalProperties: false, properties: { user: S("Optional ERP user name to show their current rights") } } },
  { name: "prepare_rights", description: "OWNER ONLY. Change one ERP user's job (role) or add / take away rights, in both plants or one plant, the same way Users & rights does. Shows exactly what changes before saving." + ASK,
    inputSchema: { type: "object", required: ["user"], additionalProperties: false, properties: { user: S("ERP user name"), role: S("Optional new job (role)"), add: { type: "array", items: { type: "string" }, description: "Right names to give (from list_rights)" },
      remove: { type: "array", items: { type: "string" }, description: "Right names to take away" }, plant: S("Optional P1 or P2: only in that plant (default both)") } } },
  { name: "confirm_action", description: "OWNER ONLY. Save a change shown by a prepare_* tool. Call it ONLY after the owner has seen that preview and said yes in this chat. If the data changed since the preview it saves nothing and shows the new preview.",
    inputSchema: { type: "object", required: ["action_id"], additionalProperties: false, properties: { action_id: S("The action_id from the preview") } } },
  { name: "undo_action", description: "OWNER ONLY. Undo a change Claude saved (by its action_id), when the owner asks. Works while nobody has changed that record in the ERP since; a new PO / invoice draft / master is removed, a rights change is put back.",
    inputSchema: { type: "object", required: ["action_id"], additionalProperties: false, properties: { action_id: S("The action_id of the saved change") } } },
  { name: "claude_actions", description: "OWNER ONLY. The changes Claude saved in the ERP, newest first, with their action_id, what was saved and whether it was undone.",
    inputSchema: { type: "object", additionalProperties: false, properties: { limit: N("Max rows, default 20") } } },
  { name: "party_ledger", description: "OWNER ONLY. A customer's or supplier's ledger from the Tally entries (Accounts > Party ledger): opening, every entry with running balance, closing. Then make the PDF or Excel the owner asked for with your own file tools (columns: Date, Voucher No., Type, Particulars, Narration, Debit, Credit, Balance), headed with the company name and period.",
    inputSchema: { type: "object", required: ["party"], additionalProperties: false, properties: { party: S("Customer or supplier name as in Tally (part of the name is enough)"), from: S("Optional from date YYYY-MM-DD"), to: S("Optional to date YYYY-MM-DD") } } },
  { name: "payslip", description: "OWNER ONLY, read only (owner 2026-12-10: \"give me\" payslips). One employee's salary slip for a month, the same figures as ERP HR > Salary > Payslip and MY ZT: the paid salary HR imported for that month if there is one, else worked out from attendance with the ERP's own rules. Show it only to the owner in this chat; never send it to anyone, never put it in a shared file or message.",
    inputSchema: { type: "object", required: ["employee", "month"], additionalProperties: false, properties: { employee: S("Employee name or code (from the Employee master)"), month: S("Month YYYY-MM, e.g. 2026-11") } } },
  { name: "pc_activity", description: "OWNER ONLY, read only (owner 2026-12-14). What the office PCs were used for, from the ZT-Activity program on each PC: start and end time, active and idle time (idle = no mouse / keyboard for 5 minutes, or locked), Windows user, and the programs / websites used most. One day (all PCs, or one PC with hour-by-hour and window titles) or a date range. Show it only to the owner.",
    inputSchema: { type: "object", additionalProperties: false, properties: { day: S("Day YYYY-MM-DD (default today)"), pc: S("Optional PC name or the name of the person who uses it (part is enough)"), from: S("Optional range start YYYY-MM-DD (with to)"), to: S("Optional range end YYYY-MM-DD") } } },
  { name: "bank_details", description: "OWNER ONLY. Our company's bank details, GSTIN, PAN and plant address as kept in Masters > Format settings, as text ready to paste in a message. Claude never sends it; the owner copies it.",
    inputSchema: { type: "object", additionalProperties: false, properties: { plant: S("Optional P1 or P2 for the plant address") } } },
];
export const DO_NAMES = new Set(DO_TOOLS.map((t) => t.name));

async function saveRec(q, x, by) {
  return (await q(UPSERT, [x.coll, x.id, x.deleted ? null : JSON.stringify(x.data), !!x.deleted, by]))[0];
}

export async function callDo(q, name, a = {}, ctx = {}) {
  const who = ctx.doer; if (!who) throw new Error("Only the owner's Claude key can do this. Ask the owner.");
  const by = who + " (via Claude)";
  try {
    if (KIND_OF[name]) {
      const kind = KIND_OF[name], x = await B[kind](q, a, who), aid = "a" + randomBytes(5).toString("hex");
      await q("INSERT INTO claude_actions(id,kind,args,sig,coll,rid,by_name,key_id,preview) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)", [aid, kind, JSON.stringify(a), x.sig, x.coll, x.id, who, ctx.keyId || null, JSON.stringify(x.preview)]);
      return { action_id: aid, saved: false, preview: x.preview, next: `Show this to the owner. If he says yes, call confirm_action with action_id ${aid} (valid ${KEEP_MIN} minutes).` };
    }
    if (name === "confirm_action") {
      const row = (await q(`SELECT * FROM claude_actions WHERE id=$1 AND by_name=$2`, [String(a.action_id || ""), who]))[0];
      if (!row) throw bad("No such action. Prepare it again.");
      if (row.done_at) return { saved: true, already: true, coll: row.coll, id: row.rid, note: "This action was already saved." };
      if (Date.now() - new Date(row.created_at).getTime() > KEEP_MIN * 60000) throw bad("This preview is more than 30 minutes old. Prepare it again and show the owner the new preview.");
      const x = await B[row.kind](q, row.args, who);
      if (x.sig !== row.sig) {
        const aid = "a" + randomBytes(5).toString("hex");
        await q("INSERT INTO claude_actions(id,kind,args,sig,coll,rid,by_name,key_id,preview) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)", [aid, row.kind, JSON.stringify(row.args), x.sig, x.coll, x.id, who, ctx.keyId || null, JSON.stringify(x.preview)]);
        return { saved: false, changed: true, note: "The ERP data changed since the preview, so nothing was saved. Show the owner this new preview and confirm the new action_id only if he says yes.", action_id: aid, preview: x.preview };
      }
      if (x.isNew && (await q("SELECT 1 FROM records WHERE coll=$1 AND id=$2 AND NOT deleted", [x.coll, x.id]))[0]) throw bad("That number was just taken in the ERP. Prepare it again.");
      const r = await saveRec(q, x, by);
      await q("UPDATE claude_actions SET done_at=NOW(), done_rev=$2, rid=$3, before=$4, after=$5 WHERE id=$1", [row.id, Number(r.rev), x.id, x.userBefore ? JSON.stringify(x.userBefore) : null, x.userAfter ? JSON.stringify(x.userAfter) : null]);
      return { saved: true, action_id: row.id, what: x.preview.what, number: x.coll === "saved" ? x.id : undefined, id: x.id,
        note: x.coll === "saved" ? `Saved as DRAFT PO ${x.id}. Open it in the ERP PO list to send it for approval.` : x.coll === "cdraft" ? "Saved as an invoice draft. Accounts open it on Sales > Tax invoices (Drafts made by Claude) and save it to get the number." : x.coll === "masters" ? "Rights saved." : x.coll === "capa" ? `Saved as CAPA-${x.id} (Open) in QC > CAPA. Tell QC to allot it (send_telegram if the owner wants).` : "Added to the masters." };
    }
    if (name === "undo_action") {
      const row = (await q(`SELECT * FROM claude_actions WHERE id=$1 AND by_name=$2`, [String(a.action_id || ""), who]))[0];
      if (!row || !row.done_at) throw bad("Nothing saved under this action_id");
      if (row.undone_at) return { undone: true, already: true };
      const cur = (await q("SELECT rev, data, deleted, updated_by FROM records WHERE coll=$1 AND id=$2", [row.coll, row.rid]))[0];
      if (row.kind === "rights") {
        const m = cur && cur.data; const i = ((m && m.users) || []).findIndex((u) => u && key(u.name) === key(row.after.name));
        if (i < 0 || JSON.stringify(m.users[i]) !== JSON.stringify(row.after)) throw bad(`${row.after.name}'s rights were changed again in the ERP since. Undo it in Users & rights instead.`);
        const users = m.users.slice(); users[i] = row.before; await saveRec(q, { coll: "masters", id: "_", data: { ...m, users } }, by + " undo");
      } else {
        if (!cur || cur.deleted) throw bad("It was already removed in the ERP");
        if (Number(cur.rev) !== Number(row.done_rev)) throw bad(`${cur.updated_by || "Someone"} changed it in the ERP since, so Claude will not remove it. Change or delete it in the ERP.`);
        await saveRec(q, { coll: row.coll, id: row.rid, deleted: true }, by + " undo");
      }
      await q("UPDATE claude_actions SET undone_at=NOW() WHERE id=$1", [row.id]);
      return { undone: true, what: row.preview && row.preview.what };
    }
    if (name === "claude_actions") {
      const lim = Math.min(Math.max(Number(a.limit) || 20, 1), 100);
      const r = await q("SELECT id,kind,coll,rid,preview,created_at,done_at,undone_at FROM claude_actions WHERE by_name=$1 AND done_at IS NOT NULL ORDER BY done_at DESC LIMIT $2", [who, lim]);
      return { actions: r.map((x) => ({ action_id: x.id, what: x.preview && x.preview.what, record: x.rid, saved_at: x.done_at, undone: !!x.undone_at })) };
    }
    if (name === "list_rights") {
      const m = await masters(q), K = rightsKit(plantsOf(m).map((p) => ({ id: p.id })));
      const out = { rights: K.ALL_KEYS, jobs: Object.keys(K.ROLE_RIGHTS), meaning: "module.action: view / create / edit / delete. Modules: req purchase requests, est make PO, po purchase orders, grn GRN, rgp returnable challans, stock issue, acct GRN booking, dn debit notes, fin final accounts, gst GST reports, sales RFQs/quotations, so sales orders, dc sales challans, inv invoices, cn credit notes, proj projects, prod production, rep reports, mast masters, users users & rights, hr / emp / att / lv / sal / adv / kz / fb HR, qc, mnt maintenance, mydash / eff dashboard. Approvals: req.check, req.approve, po.approve, sales.all and others." };
      if (a.user) { const u = (m.users || []).find((x) => x && key(x.name) === key(a.user)); if (!u) throw bad(`No ERP user "${a.user}"`);
        out.user = { name: u.name, job: u.role, dept: u.dept || "", plant: u.plant || "", sees: u.plants || "", per_plant: K.pRightsOn(u), P1: K.rightsIn(u, "P1"), P2: K.rightsIn(u, "P2") }; }
      return out;
    }
    if (name === "party_ledger") {
      const k = key(a.party); if (!k) throw bad("Say which party");
      const L = await q("SELECT id, data->>'name' AS name, data->>'kind' AS kind, data->>'co' AS co FROM records WHERE coll='tallyled' AND NOT deleted AND id LIKE 'e:%'");
      if (!L.length) throw bad("No Tally ledger entries in the ERP yet (Tally sync 1.3 has not sent them).");
      let hit = L.filter((x) => key(x.name) === k); if (!hit.length) hit = L.filter((x) => k.split(" ").every((w) => key(x.name).includes(w)));
      if (!hit.length) throw bad(`No Tally party matches "${a.party}"`);
      if (hit.length > 1) throw bad(`More than one Tally party matches: ${hit.slice(0, 10).map((x) => x.name + (x.co ? " [" + x.co + "]" : "")).join("; ")}. Ask the owner which one.`);
      if ((a.from && !isDate(a.from)) || (a.to && !isDate(a.to))) throw bad("Dates as YYYY-MM-DD");
      const row = (await q("SELECT data FROM records WHERE coll='tallyled' AND id=$1", [hit[0].id]))[0].data, v = ledgerView(row, a.from, a.to);
      const R = v.rows.map((r) => ({ date: r.d, voucher: r.no, type: r.vt, particulars: r.by, narration: r.nar, debit: r.dr > 0 ? r.dr : 0, credit: r.dr < 0 ? -r.dr : 0, balance: r.bal }));
      const dc = (n) => `${inr(Math.abs(n))} ${n >= 0 ? "Dr" : "Cr"}`;
      return { company: COMPANY.name, tally_company: v.co, party: v.name, kind: v.kind === "cust" ? "Customer" : v.kind === "sup" ? "Supplier" : v.kind, period: { from: v.from, to: v.to || todayIST() }, data_from_tally: { from: v.dataFrom, to: v.dataTo },
        opening: dc(v.open), total_debit: inr(v.dr), total_credit: inr(v.cr), closing: dc(v.close), matches_tally_closing: v.adds, entries: R.length, rows: R.slice(0, 3000),
        note: "Balance is Dr when the party owes us. Make the PDF or Excel the owner asked for from these rows." };
    }
    if (name === "payslip") {
      const m = String(a.month || ""); if (!/^\d{4}-\d{2}$/.test(m)) throw bad("Month as YYYY-MM");
      const E = (await q("SELECT id, data FROM records WHERE coll='emps' AND NOT deleted")).map((r) => ({ ...(r.data || {}), id: r.id }));
      const k = key(a.employee); let hit = E.filter((x) => key(x.code) === k); if (!hit.length) hit = E.filter((x) => key(x.name) === k);
      if (!hit.length) hit = E.filter((x) => k.split(" ").every((w) => key([x.name, x.alias, x.code].join(" ")).includes(w)));
      if (hit.length > 1) { const work = hit.filter((x) => (x.status || "Active") !== "Left"); if (work.length === 1) hit = work; }
      if (!hit.length) throw bad(`No employee matches "${a.employee}"`);
      if (hit.length > 1) throw bad(`More than one employee matches: ${hit.slice(0, 8).map((x) => `${x.name} (${x.code || "-"}, ${x.plant || ""}, ${x.status || "Active"})`).join("; ")}. Ask the owner which one.`);
      const e = hit[0], pl = e.plant || "P1", nx = HRC.addMon(m, 1);
      const one = async (coll, id) => { const r = (await q("SELECT data FROM records WHERE coll=$1 AND id=$2 AND NOT deleted", [coll, id]))[0]; return r ? r.data : null; };
      const [set, sal, a1, b1, a2, b2, lv, hl, adv, kz, pset, prec, md] = await Promise.all([one("hrset", "_"), one("sal", String(e.id)), one("att", attId(e.code, m)), one("bio", attId(e.code, m)), one("att", attId(e.code, nx)), one("bio", attId(e.code, nx)),
        q("SELECT data FROM records WHERE coll='leaves' AND NOT deleted AND data->>'eid'=$1", [String(e.id)]), q("SELECT data->>'date' AS d, data->>'plant' AS p FROM records WHERE coll='hols' AND NOT deleted"),
        q("SELECT data FROM records WHERE coll='adv' AND NOT deleted AND data->>'eid'=$1", [String(e.id)]), q("SELECT data FROM records WHERE coll='kz' AND NOT deleted AND data->>'eid'=$1", [String(e.id)]),
        one("pout", "set-" + pl), one("pout", pl + "-" + m), masters(q)]);
      const S0 = set || {}, s = sal || {}, f = salFor(s, m), paid = (s.paid || {})[m];
      let sl = null, how = "";
      if (paid) { sl = HRC.oldSlip(paid, m, { rate: f && f.type !== "Daily" ? f.rate : 0, ctc: s.ctc, set: S0 }); how = "Salary paid, as imported by HR for this month"; }
      else {
        if (!f) throw bad(`${e.name} has no salary set in HR > Salary for ${m}`);
        const R = HRC.month(m, { emp: e, rec: HRC.withBio(a1, b1), next: HRC.withBio(a2, b2), leaves: lv.map((x) => x.data), hols: hl.filter((h) => !h.p || h.p === pl).map((h) => h.d), sal: f, set: S0, upto: todayIST(), now: "23:59" });
        if (!R || !R.money) throw bad(`No salary figures for ${e.name} in ${m} (attendance not filled?)`);
        const pa = poutOf(pset, prec, e.id, m); let adj = adjOf(s, m); if (pa) { adj = { ...(adj || {}) }; adj.payout = pa.a; }
        sl = HRC.slip(R, { advs: adv.map((x) => x.data), pf: !!s.pf, esic: !!s.esic, pt: !!s.pt, pfOut: !!s.pfOut, esiOut: !!s.esiOut, gender: e.gender, ctc: s.ctc, adj,
          extra: kz.map((x) => x.data).filter((x) => x && x.status === "Approved" && x.fin && x.fin.rm === m && +x.fin.reward > 0).map((x) => ["Kaizen reward KZ-" + x.no, +x.fin.reward]),
          emp: e, trainee: HRC.isTrainee(e), canYes: HRC.canYes(e), pstate: HRC.poutState(pset, prec, m), final: !!HRC.payDtOf(S0, pl, m) });
        how = "Worked out from attendance with the ERP's salary rules" + (HRC.payDtOf(S0, pl, m) ? " (month finalised)" : " (month not finalised by HR yet: indicative)");
      }
      const P = plantsOf(md).find((x) => x.id === pl) || {}, payDt = HRC.payDtOf(S0, pl, m);
      const html = HRC.slipDoc([{ sl, emp: e, plant: { name: P.name || "", addr: plantAddr(md, pl) }, payDt }], { co: "Zoom Technologies", print: false });
      const L = (x) => (x || []).map((r) => [r[0], Math.round(+r[1] || 0)]);
      return { employee: { name: e.name, code: e.code || "", dept: e.dept || "", desig: e.desig || "", plant: P.name || pl, doj: e.doj || "", status: e.status || "Active" }, month: m, source: how, paid_on: payDt || "",
        salary: { type: sl.type || (f && f.type) || "", rate: Math.round(+sl.rate || 0) }, days: sl.days || null, earnings: { full_month: Math.round(+sl.full || 0), lost_for_days: Math.round(+sl.lostSum || 0), pay: Math.round(+sl.pay || 0), additions: L(sl.adds), extra: L(sl.extra), gross: Math.round(+sl.gross || 0) },
        deductions: L(sl.ded), total_deductions: Math.round(+sl.dedSum || 0), net_pay: Math.round(+sl.net || 0), advance_left: Math.round(+sl.advLeft || 0), slip_html: html,
        note: "Owner's eyes only. To give a PDF, save slip_html as a PDF with your own file tools and send it to the owner in this chat only." };
    }
    if (name === "pc_activity") {
      let kid = null;
      if (a.pc) { const ks = (await pcKeys(q)).filter((k) => key(k.label).includes(key(a.pc)) || key(k.last_pc || "").includes(key(a.pc)) || key(k.person || "").includes(key(a.pc)));
        if (!ks.length) throw bad(`No PC called "${a.pc}". PCs: ${(await pcKeys(q)).map((k) => k.label + (k.person ? " (" + k.person + ")" : "")).join(", ") || "none yet"}`);
        if (ks.length > 1) throw bad(`More than one PC matches: ${ks.map((k) => k.label).join(", ")}. Ask the owner which one.`); kid = ks[0].id; }
      const r = a.from || a.to ? await pcRange(q, a.from || a.to, a.to || a.from, kid) : await pcDay(q, a.day, kid);
      return { ...r, note: (r.pcs || []).length ? "Active = minutes with the mouse or keyboard used in the last 5 minutes. A PC switched off or asleep sends nothing. Owner's eyes only." : "No PC sent any activity for that day. PCs are added in ZT-ERP > Users & rights > PC activity." };
    }
    if (name === "bank_details") {
      const m = await masters(q), bank = ((m.salesCfg || {}).bank || BANK_DEF).trim(), pl = a.plant ? String(a.plant).toUpperCase() : "";
      const P = pl ? plantsOf(m).find((p) => p.id === pl) : null; if (pl && !P) throw bad("Plant must be P1 or P2");
      const text = [COMPANY.name, ...(P ? [plantAddr(m, pl)] : []), `GSTIN: ${COMPANY.gstin}`, `PAN: ${COMPANY.pan}`, "", "Bank details:", bank].join("\n");
      return { text_to_paste: text, source: "Masters > Format settings (bank details on invoices)", note: "Give this text to the owner to copy. Claude does not send it." };
    }
    throw new Error("Unknown tool: " + name);
  } catch (e) { if (e.user) return { saved: false, problem: e.message }; throw e; }
}
