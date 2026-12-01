// node test/hr.test.mjs : HR section in the left menu, its page, and the HR right (view / edit) on Users & rights
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('<button id="tab-hr" data-view="hr">Cash book</button>'), "HR tab");
assert.ok(app.includes('<section id="view-hr" class="stack" hidden>'), "HR page");
assert.ok(app.includes('["HR",[["hr","💵","Cash book"],["emp","🪪","Employee master"]]]'), "HR group in the left menu");
assert.ok(/const views=\[[^\]]*"hr","emp","qc"\]/.test(app), "hr is a view");
assert.ok(app.includes('["HR","hr","Cash book","vced"]'), "HR module on Users & rights");
// rights: Admin gets it (all keys), Director can view, people in the HR department get view + edit unless Admin set their rights by hand
const start = app.indexOf("const MODS="), end = app.indexOf("const pRightsOn=");
const { ROLE_RIGHTS, baseRights, ALL_KEYS } = new Function(`${app.slice(start, end)};return{ROLE_RIGHTS,baseRights,ALL_KEYS}`)();
assert.ok(ALL_KEYS.includes("hr.view") && ALL_KEYS.includes("hr.edit"));
assert.ok(ROLE_RIGHTS.Admin.includes("hr.edit"));
assert.ok(ROLE_RIGHTS.Director.includes("hr.view") && !ROLE_RIGHTS.Director.includes("hr.edit"));
assert.ok(!ROLE_RIGHTS.Staff.includes("hr.view"));
assert.ok(baseRights({ role: "Staff", dept: "HR" }).includes("hr.edit") && baseRights({ role: "Staff", dept: "HR" }).includes("hr.create"));
assert.ok(baseRights({ role: "Staff", dept: " Human Resources " }).includes("hr.view"));
assert.ok(!baseRights({ role: "Staff", dept: "Tool room" }).includes("hr.view"));
assert.ok(!baseRights({ role: "Staff", dept: "HR", rights: ["v2", "req.view"] }).includes("hr.view"), "hand-set rights win");
// QC: menu, page, rights (Director view, QC department view + edit)
assert.ok(app.includes('<button id="tab-qc" data-view="qc">CAPA</button>') && app.includes('<section id="view-qc"') && app.includes('["QC",[["qc","🔍","CAPA"]]]'));
assert.ok(ALL_KEYS.includes("qc.view") && ALL_KEYS.includes("qc.edit") && ROLE_RIGHTS.Admin.includes("qc.edit"));
assert.ok(ROLE_RIGHTS.Director.includes("qc.view") && !ROLE_RIGHTS.Staff.includes("qc.view"));
assert.ok(baseRights({ role: "Staff", dept: "Quality" }).includes("qc.edit") && baseRights({ role: "Staff", dept: "QC" }).includes("qc.view"));
assert.ok(!baseRights({ role: "Staff", dept: "QC" }).includes("hr.view"));
// Employee master: under HR, Admin and HR department can add and edit, Director can view, synced as "emps"
assert.ok(app.includes('<section id="view-emp"') && app.includes("emps:{id:e=>String(e.id)}"));
assert.ok(ROLE_RIGHTS.Admin.includes("emp.edit") && ROLE_RIGHTS.Director.includes("emp.view") && !ROLE_RIGHTS.Director.includes("emp.edit"));
assert.ok(["emp.view", "emp.create", "emp.edit"].every((k) => baseRights({ role: "Staff", dept: "HR" }).includes(k)));
assert.ok(!baseRights({ role: "Staff", dept: "Store" }).includes("emp.view"));
const en = app.slice(app.indexOf("const empNext="), app.indexOf("function renderEmp("));
assert.equal(new Function("emps", `${en};return empNext()`)([]), "E001");
assert.equal(new Function("emps", `${en};return empNext()`)([{ code: "E009" }, { code: "X5" }, { code: "e012" }]), "E013");
// cash book: synced collection on the server, running balance and opening balance before the period
assert.ok(app.includes("cash:{id:c=>String(c.id)}"), "cash syncs");
assert.ok(readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8").includes('"tallyout", "cash", "emps", "capa"]'), "server accepts cash");
const cs = app.slice(app.indexOf("const cashAmt="), app.indexOf("function renderCash("));
const { cashBook } = new Function(`${cs};return{cashBook}`)();
const L = [{ date: "2026-11-30", type: "in", amt: 5000, at: "1" }, { date: "2026-11-30", type: "out", amt: 250, at: "2" }, { date: "2026-12-01", type: "out", amt: 120.5, at: "3" }, { date: "2026-12-01", type: "in", amt: 1000, at: "4" }];
const bk = cashBook(L, (c) => c.date >= "2026-12-01");
assert.equal(bk.open, 4750);
assert.deepEqual(bk.rows.map((r) => r.bal), [4629.5, 5629.5]);
assert.equal(bk.close, 5629.5);
console.log("hr ok");
