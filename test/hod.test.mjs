// node test/hod.test.mjs : HOD approvers list (Users & rights) - built from department heads the first time, backup approver gets the alert and can approve
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { alertsFor } from "../netlify/telegram.mjs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const src = app.slice(app.indexOf("function migHods("), app.indexOf("m.hods=rows;return m}") + "m.hods=rows;return m}".length);
const migHods = new Function(src + ";return migHods")();
// first time: one row per department head, with the people of that department; an old per-user checker wins; HOD not under themselves
const m = migHods({ users: [{ name: "Singh", dept: "Design", role: "Department head" }, { name: "Niksal", dept: "Design" }, { name: "Shweta", dept: "Design", checker: "Prakash" }, { name: "Prakash", dept: "Tool Room" }, { name: "Ravi", dept: "Tool Room" }, { name: "Raj", dept: "Purchase" }],
  depts: [{ name: "Design", hod: "Singh" }, { name: "Tool Room", hod: "Prakash" }, { name: "Purchase", hod: "" }, { name: "Old", hod: "Gone" }] });
assert.deepEqual(m.hods, [{ hod: "Prakash", backup: "", users: ["Shweta", "Ravi"] }, { hod: "Singh", backup: "", users: ["Niksal"] }]);
// a list already made is never rebuilt
const kept = migHods({ users: [{ name: "A", dept: "D" }], depts: [{ name: "D", hod: "A" }], hods: [] });
assert.deepEqual(kept.hods, []);
// the request logic uses the list, and a backup can approve
for (const s of ["const a=approverFor(r.by,r.dept),c=a.hod;", "r.checker2=a.backup&&a.backup!==r.by?a.backup:\"\"", "(r.checker?isReqChecker(r):", "r.by===me.name||isReqChecker(r)||", 'id="hodPanel"', "hodRename(old,nn)", "hodDrop(gone.name)"]) assert.ok(app.includes(s), "missing " + s);
// alert for a submitted request goes to the HOD and the backup approver
const users = [{ name: "Singh", role: "Department head" }, { name: "Prakash", role: "Department head" }, { name: "Ravi", role: "Staff" }];
const al = alertsFor("reqs", { status: "Draft" }, { no: "067", by: "Ravi", dept: "Tool Room", status: "Submitted", checker: "Singh", checker2: "Prakash", lines: [] }, { users }, "Ravi");
assert.deepEqual(al.find((a) => a.k === "req_check").to, ["Singh", "Prakash"]);
const al2 = alertsFor("reqs", { status: "Draft" }, { no: "068", by: "Ravi", status: "Submitted", checker: "Singh", lines: [] }, { users }, "Ravi");
assert.deepEqual(al2.find((a) => a.k === "req_check").to, ["Singh"]);
console.log("hod ok");
