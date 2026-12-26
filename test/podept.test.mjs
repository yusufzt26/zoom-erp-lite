// node test/podept.test.mjs : a PO with no project shows the department it was bought for (owner 2026-12-25: "for example 2813 po, if project
// number or any thing is not mentiond, atleast department should get diplayed her for whome it was purchased" + "both in make po, and apporved po").
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const line = start => { const i = app.indexOf(start); assert.ok(i >= 0, start); return app.slice(i, app.indexOf("\n", i)) };
// every PO list + Make PO + the PO window use it
for (const k of ["ltPrjDept(docJob(s),poDept(s))+oldRefNote(s)", "ltPrjDept(docJob(s),poDept(s0))", "ltPrjDept(docJob(p),poDept(p))+oldRefNote(p)",
  ':r.dept?` · <span title="No project: department that asked for it">', "${poDeptRow()}", 'data-pk="dept"'])
  assert.ok(app.includes(k), k);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const ctx = { esc, reqs: [{ no: "420", dept: "Store" }, { no: "419", dept: "Design", job: "ZT2451" }, { no: "421", dept: "Maintenance" }],
  idx: (n, a, b) => b(a), jobsOf: v => (String(v || "").toUpperCase().match(/ZT\s*\d+/g) || []), ltPrj: j => j ? `P:${j}` : "-" };
vm.createContext(ctx);
vm.runInContext(["const poReqNos=", "const reqNoMap=", "const poDept=", "const ltPrjDept="].map(line).join("\n") + ";this.D=poDept;this.L=ltPrjDept", ctx);
assert.equal(ctx.D({ reqNo: "420", reqNos: ["420"] }), "Store", "from the purchase request (PO J/2813)");
assert.equal(ctx.D({ reqNos: ["420", "421", "420"] }), "Store, Maintenance", "clubbed PO: each department once");
assert.equal(ctx.D({ reqNos: ["420"], dept: "QC" }), "QC", "picked on the PO wins");
assert.equal(ctx.D({ ref: "ELECTRICAL CHANGE OVER" }), "", "direct PO, nothing picked: nothing guessed");
assert.equal(ctx.L("ZT2460", "Store"), "P:ZT2460", "a project keeps the project");
assert.match(ctx.L("", "Store"), /^<span[^>]*>Store <span class="note">dept<\/span><\/span>$/);
assert.match(ctx.L("Maintenance work", "Maintenance"), /Maintenance <span class="note">dept<\/span>.*Maintenance work/, "ref text kept under it");
assert.equal(ctx.L("", ""), "-", "no department: as before");
console.log("podept ok");
