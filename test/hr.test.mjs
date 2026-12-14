// node test/hr.test.mjs : HR section in the left menu, its page, and the HR right (view / edit) on Users & rights
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('<button id="tab-hr" data-view="hr">Cash book</button>'), "HR tab");
assert.ok(app.includes('<section id="view-hr" class="stack" hidden>'), "HR page");
assert.ok(app.includes('["HR",[["hr","💵","Cash book"],["emp","🪪","Employee master"],'), "HR group in the left menu");
assert.ok(/const views=\[[^\]]*"hr","emp","qc","mnt",/.test(app), "hr is a view");
assert.ok(app.includes('["HR","hr","Cash book","vce"],["HR","emp","Employee master","vce"]'), "HR module on Users & rights (no Delete tick: only the Admin deletes HR records)");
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
assert.ok(app.includes('<button id="tab-qc" data-view="qc">CAPA &amp; PDI</button>') && app.includes('<section id="view-qc"') && app.includes('["QC",[["qc","🔍","CAPA & PDI"]]]'));
assert.ok(ALL_KEYS.includes("qc.view") && ALL_KEYS.includes("qc.edit") && ROLE_RIGHTS.Admin.includes("qc.edit"));
assert.ok(ROLE_RIGHTS.Director.includes("qc.view") && !ROLE_RIGHTS.Staff.includes("qc.view"));
assert.ok(baseRights({ role: "Staff", dept: "Quality" }).includes("qc.edit") && baseRights({ role: "Staff", dept: "QC" }).includes("qc.view"));
assert.ok(!baseRights({ role: "Staff", dept: "QC" }).includes("hr.view"));
// Maintenance: menu, placeholder page, rights (Director view, Maintenance department view + edit)
assert.ok(app.includes('<button id="tab-mnt" data-view="mnt">Maintenance</button>') && app.includes('<section id="view-mnt"') && app.includes('["Maintenance",[["mnt","🛠️","Maintenance"]]]'));
assert.ok(ALL_KEYS.includes("mnt.view") && ALL_KEYS.includes("mnt.edit") && ROLE_RIGHTS.Admin.includes("mnt.edit"));
assert.ok(ROLE_RIGHTS.Director.includes("mnt.view") && !ROLE_RIGHTS.Director.includes("mnt.edit") && !ROLE_RIGHTS.Staff.includes("mnt.view"));
assert.ok(baseRights({ role: "Staff", dept: "Maintenance" }).includes("mnt.edit") && baseRights({ role: "Staff", dept: "Maintenance" }).includes("mnt.create") && baseRights({ role: "Staff", dept: "maint" }).includes("mnt.view"));
assert.ok(!baseRights({ role: "Staff", dept: "Maintenance" }).includes("qc.view") && !baseRights({ role: "Staff", dept: "QC" }).includes("mnt.view"));
// Employee master: under HR, Admin and HR department can add and edit, Director can view, synced as "emps"
assert.ok(app.includes('<section id="view-emp"') && app.includes("emps:{id:e=>String(e.id)}"));
assert.ok(ROLE_RIGHTS.Admin.includes("emp.edit") && ROLE_RIGHTS.Director.includes("emp.view") && !ROLE_RIGHTS.Director.includes("emp.edit"));
assert.ok(["emp.view", "emp.create", "emp.edit"].every((k) => baseRights({ role: "Staff", dept: "HR" }).includes(k)));
assert.ok(!baseRights({ role: "Staff", dept: "Store" }).includes("emp.view"));
const en = app.slice(app.indexOf("const empNext="), app.indexOf("function renderEmp("));
assert.equal(new Function("emps", `${en};return empNext()`)([]), "E001");
assert.equal(new Function("emps", `${en};return empNext()`)([{ code: "E009" }, { code: "X5" }, { code: "e012" }]), "E013");
// Employee import (Import old data): headings found by name, existing codes skipped, missing codes numbered on, Left from status or leaving date
assert.ok(app.includes('["emp","Employee master",') && app.includes('Emp:ad||has("emp.create")'));
const ei = app.slice(app.indexOf("const EMPI_FIELDS="), app.indexOf("async function empImport("));
const key = (x) => String(x || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const { empParse, EMPI_FIELDS } = new Function("key", "obDate", "plants", "defPlant", "EMP_TYPES", `${ei};return{empParse,EMPI_FIELDS}`)(
  key, (v) => { const m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(String(v)); return m ? `${m[3]}-${m[2]}-${m[1]}` : ""; },
  () => [{ id: "P1", name: "Plant 1 - Talwade", short: "Talwade" }, { id: "P2", name: "Plant 2 - Jadhavwadi", short: "Jadhavwadi" }], () => "P1",
  ["Permanent", "Probation", "Contract", "Trainee / apprentice", "Casual"]);
const rows = [["Sr", "Emp Code", "Employee Name", "Department", "Plant", "Type", "DOJ", "Status", "PAN"],
  [1, "E005", "Old Person", "Store", "Talwade", "", "01/01/2020", "", ""],
  [2, "", "Asha More", "HR", "Jadhavwadi", "contract", "15/08/2024", "Working", "abcpm1234k"],
  [3, "E020", "Raju", "Tool room", "", "", "", "Resigned", ""],
  [4, "", "", "", "", "", "", "", ""],
  [5, "E021", "", "Store", "", "", "", "", ""]];
const hdr = rows[0].map((h) => String(h).toLowerCase().replace(/[^a-z0-9]+/g, ""));
const map = {}; EMPI_FIELDS.forEach(([f, , syn]) => { const j = hdr.findIndex((h) => syn.includes(h)); if (j >= 0) map[f] = j; });
const R = empParse(rows, 0, map, new Set(["E005"]), [{ id: "x5", code: "E005", name: "Old Person", dept: "Tool room", plant: "P1", doj: "2020-01-01", status: "Active" }]);
assert.deepEqual(R.dup, []);
assert.deepEqual(R.upd, [{ id: "x5", code: "E005", name: "Old Person", ch: { dept: "Store" } }], "a code already in the app is updated from the filled cells");
assert.equal(R.bad.length, 1);
assert.deepEqual(R.recs.map((x) => [x.code, x.name, x.plant, x.etype, x.status, x.doj]), [["E022", "Asha More", "P2", "Contract", "Active", "2024-08-15"], ["E020", "Raju", "P1", "Permanent", "Left", ""]]);
assert.equal(R.recs[0].pan, "ABCPM1234K");
// passport photo crop: 35 x 45 portrait, centred across, kept near the top
const pc = app.slice(app.indexOf("const PP_W="), app.indexOf("function empPhoto("));
const ppCrop = new Function(`${pc};return ppCrop`)();
const k1 = ppCrop(1000, 1000); assert.equal(Math.round(k1.cw), 778); assert.equal(k1.ch, 1000); assert.equal(Math.round(k1.sx), 111);
const k2 = ppCrop(700, 1800); assert.equal(k2.cw, 700); assert.equal(Math.round(k2.ch), 900); assert.equal(Math.round(k2.sy), 225);
// cash book: synced collection on the server, running balance and opening balance before the period
assert.ok(app.includes("cash:{id:c=>String(c.id)}"), "cash syncs");
assert.ok(readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8").includes('"tallyout", "cash", "emps", "macs", "mreqs", "pms", "capa", '), "server accepts cash");
const cs = app.slice(app.indexOf("const cashAmt="), app.indexOf("function renderCash("));
const { cashBook } = new Function(`${cs};return{cashBook}`)();
const L = [{ date: "2026-11-30", type: "in", amt: 5000, at: "1" }, { date: "2026-11-30", type: "out", amt: 250, at: "2" }, { date: "2026-12-01", type: "out", amt: 120.5, at: "3" }, { date: "2026-12-01", type: "in", amt: 1000, at: "4" }];
const bk = cashBook(L, (c) => c.date >= "2026-12-01");
assert.equal(bk.open, 4750);
assert.deepEqual(bk.rows.map((r) => r.bal), [4629.5, 5629.5]);
assert.equal(bk.close, 5629.5);
console.log("hr ok");
