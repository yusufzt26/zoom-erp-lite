// node test/rajahide.test.mjs : owner 2026-12-22 for RAJA.N (Sales HOD): Masters shows only Suppliers, Customers and Items to a department head,
// and Import old data (customers/suppliers/items) needs its own tick imp.view besides Masters edit.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('["Admin","imp","Import old data: customers, suppliers and items (also needs Masters edit)","v"]'), "Import old data tick in Users & rights");
assert.ok(app.includes('Mast:ad||(has("mast.edit")&&has("imp.view"))'), "masters imports need the Import tick");
// mastPick: run it with a fake page
const src = app.slice(app.indexOf('const projOnly=()=>'), app.indexOf("const MCHIP="));
const run = (role, rights, pick) => {
  const opts = ["items", "sups", "custs", "projs", "depts", "ptypes", "jwprocs", "plants", "mach", "mmac", "salescfg", "all"].map((value) => ({ value, hidden: false }));
  const sel = { options: opts, value: "", querySelector: (q) => opts.find((o) => q.includes(`"${o.value}"`)) || null };
  const $ = () => sel, document = { querySelectorAll: () => [] }, me = { role };
  const has = (r) => rights.includes(r), isRole = (...r) => r.includes(me.role), localStorage = { getItem: () => pick };
  const f = new Function("$", "document", "me", "has", "isRole", "localStorage", "mastChips", src + ";mastPick();return mastSel");
  const got = f($, document, me, has, isRole, localStorage, () => {});
  return { sel: got, shown: opts.filter((o) => !o.hidden).map((o) => o.value) };
};
let r = run("Department head", ["mast.view", "mast.edit"], "plants");
assert.deepEqual(r.shown, ["items", "sups", "custs"], "HOD sees 3 lists");
assert.equal(r.sel, "items", "remembered Plants list falls back to Items");
r = run("Department head", ["mast.view"], "custs");
assert.equal(r.sel, "custs");
r = run("Admin", ["mast.view", "mast.edit"], "plants");
assert.equal(r.shown.length, 12, "Admin sees every list");
r = run("Accounts", ["mast.view"], "depts");
assert.equal(r.shown.length, 12, "other jobs unchanged");
r = run("Department head", ["proj.view"], "items");
assert.deepEqual(r.shown, ["projs"], "projects-only HOD unchanged");
console.log("rajahide ok");
