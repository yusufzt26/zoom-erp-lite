// node test/grnbook.test.mjs : Accounts > GRNs to book search + filters, and Close/Back on the GRN window (owner 2026-12-09)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => app.slice(app.indexOf(a), app.indexOf(b));
const key = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const dmy = (iso) => { if (!iso) return ""; const [y, m, d] = iso.split("-"); return `${d}/${m}/${y}` };
const addDays = (iso, n) => { const t = new Date(iso + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10) };
const T0 = "2026-12-09";
const src = cut("function apendTxt(", "function renderAcctPend(");
const { apendTxt, apendDue } = new Function("dmy", "grnBill", "fmt", "docJob", "lineTxt", "dueDate", "today", "addDays",
  `${src};return{apendTxt,apendDue}`)(dmy, (g) => g.amt, (n) => n.toFixed(2), (g) => g.job || "", (L) => (L || []).map((l) => l.desc).join(" "), (g) => g.due || "", () => T0, addDays);
const hit = (g, q) => { const t = " " + key(apendTxt(g).filter((x) => x != null && x !== "").join(" ")); return key(q).split(" ").every((w) => t.includes(w)) };

const g = { no: "J/02341/26-27", poNo: "J/2448/26-27", sup: "POONAM TECHNO AID", inv: "3317/26-27", dc: "DC-200", job: "ZT2354", status: "With accounts",
  date: "2026-12-04", invDate: "2026-12-03", due: "2027-01-02", amt: 1416, lines: [{ desc: "MS ROUND BAR" }] };
for (const q of ["02341", "poonam", "poonam techno", "2448", "3317", "inv 3317", "DC-200", "zt2354", "round bar", "1416", "04/12/2026", "2026-12-03", "02/01/2027"])
  assert.ok(hit(g, q), "should find: " + q);
for (const q of ["bhansali", "2449", "cavity"]) assert.ok(!hit(g, q), "should not find: " + q);

assert.ok(apendDue({ due: "2026-12-01" }, "over") && !apendDue({ due: "2026-12-09" }, "over"));
assert.ok(apendDue({ due: "2026-12-09" }, "d7") && apendDue({ due: "2026-12-16" }, "d7") && !apendDue({ due: "2026-12-17" }, "d7"));
assert.ok(apendDue({ due: "2026-12-17" }, "later") && apendDue({}, "none") && !apendDue({}, "over") && apendDue({}, ""));

// the filter row, its listeners and the page wiring
for (const id of ["apend-q", "apend-sup", "apend-due", "apend-sort", "apend-clr", "apend-n"]) assert.match(app, new RegExp(`id="${id}"`));
assert.match(app, /<select class="prj" id="prj-apend"/);
assert.match(app, /<select class="per" id="per-apend"/);
assert.match(app, /PER_RENDER\.apend=\(\)=>renderAcctPend\(\)/);
assert.match(cut("function renderAcct(", "function acctClose("), /renderAcctPend\(pend\)/);

// the GRN window has Close (Back presses it), which clears the picked GRN so it does not open again; booking closes it too
assert.match(app, /id="btn-a-close"/);
// the voucher box starts with the supplier invoice number and stays editable (owner 2026-12-09)
assert.match(app, /<input id="a-voucher" value="\$\{esc\(g\.inv\|\|""\)\}">/);
assert.match(app, /function acctClose\(\)\{acctSel=null;renderAcct\(\)/);
assert.match(app, /toast\(`GRN \$\{g\.no\} booked`\);acctClose\(\)/);
console.log("grnbook ok");
