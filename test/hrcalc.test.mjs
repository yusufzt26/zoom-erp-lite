// node test/hrcalc.test.mjs : attendance, leave and day-by-day salary rules (public/hr-calc.js), shared by the ERP and the employee app
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
new Function(readFileSync(new URL("../public/hr-calc.js", import.meta.url), "utf8"))();
const H = globalThis.HRC;
// codes from registers and biometric exports
assert.equal(H.code("p"), "P"); assert.equal(H.code("Absent"), "A"); assert.equal(H.code("½"), "HD"); assert.equal(H.code("LOP"), "LWP"); assert.equal(H.code("PL"), "EL"); assert.equal(H.code("xyz"), "");
// November 2026: Sundays 1, 8, 15, 22, 29; holiday on the 10th
const hols = ["2026-11-10"], d = {};
for (let i = 1; i <= 30; i++) { const k = String(i).padStart(2, "0"), dt = "2026-11-" + k; if (H.isOff(dt, H.settings({}), hols)) continue; d[k] = { st: "P", in: "08:55" }; }
d["17"] = { st: "A" }; d["18"] = { st: "A" }; d["24"] = { st: "HD", in: "08:55" };
["05", "12", "19", "26", "27"].forEach((k) => (d[k] = { st: "P", in: "09:25" }));
d["01"] = { st: "A" }; // a register saying A on a Sunday is still a weekly off
let R = H.month("2026-11", { emp: { code: "E001" }, rec: { d }, hols, sal: { type: "Monthly", rate: 30000 }, upto: "2026-11-30" });
assert.equal(R.sum.absent, 2); assert.equal(R.sum.half, 1); assert.equal(R.sum.late, 5); assert.equal(R.sum.wo, 5); assert.equal(R.sum.hol, 1); assert.equal(R.days[0].st, "WO");
const M = R.money; assert.equal(M.full, 30000); assert.equal(M.perDay, 1000);
assert.equal(M.cut.absent, 2000); assert.equal(M.cut.half, 500); assert.equal(M.cut.late, 500, "3rd late mark cuts half a day; the 5th does not yet");
assert.equal(M.lost, 3000); assert.equal(M.earned, 27000); assert.equal(M.willGet, 27000);
assert.equal(R.days.reduce((a, x) => a + x.earn + x.loss, 0), 30000, "every day's pay is either earned or lost");
// an approved short leave on a late day covers the late mark (up to 2 a month)
const sh = [{ kind: "short", status: "Approved", from: "2026-11-05", to: "2026-11-05" }, { kind: "short", status: "Pending", from: "2026-11-12", to: "2026-11-12" }];
R = H.month("2026-11", { emp: {}, rec: { d }, hols, leaves: sh, sal: { type: "Monthly", rate: 30000 }, upto: "2026-11-30" });
assert.equal(R.sum.late, 4); assert.equal(R.sum.lateExcused, 1); assert.equal(R.money.cut.late, 500);
// an approved paid leave over absent days: no loss; LWP: loss
const lv = [{ kind: "leave", type: "CL", status: "Approved", from: "2026-11-17", to: "2026-11-17" }, { kind: "leave", type: "LWP", status: "Approved", from: "2026-11-18", to: "2026-11-18" }];
R = H.month("2026-11", { emp: {}, rec: { d }, hols, leaves: lv, sal: { type: "Monthly", rate: 30000 }, upto: "2026-11-30" });
assert.equal(R.sum.absent, 0); assert.equal(R.sum.leave, 1); assert.equal(R.sum.lwp, 1); assert.equal(R.money.cut.lwp, 1000); assert.equal(R.money.cut.absent, 0);
// days not marked yet and days to come are neither earned nor lost
R = H.month("2026-11", { emp: {}, rec: { d: { "02": { st: "P", in: "08:50" } } }, hols, sal: { type: "Monthly", rate: 30000 }, upto: "2026-11-03" });
assert.equal(R.sum.notMarked, 1); assert.equal(R.money.lost, 0); assert.equal(R.money.earned, 2000, "Sunday 1st + present 2nd"); assert.equal(R.days[10].st, "coming");
// daily wage: paid for working days present; full = rate x working days
R = H.month("2026-11", { emp: {}, rec: { d }, hols, sal: { type: "Daily", rate: 650 }, upto: "2026-11-30" });
assert.equal(R.sum.workDays, 24); assert.equal(R.money.full, 650 * 24); assert.equal(R.money.cut.absent, 1300);
// before joining: not on the rolls
R = H.month("2026-11", { emp: { doj: "2026-11-16" }, rec: { d }, hols, sal: { type: "Monthly", rate: 30000 }, upto: "2026-11-30" });
assert.equal(R.days[0].st, "NA"); assert.equal(R.money.full, 30000);
// leave days skip weekly offs and holidays; balance = given - approved
assert.equal(H.leaveDays("2026-11-07", "2026-11-11", "", {}, hols), 3);
assert.equal(H.leaveDays("2026-11-09", "2026-11-09", "first", {}, hols), 0.5);
const B = H.balance("2026", { CL: 8, SL: 7 }, [{ kind: "leave", type: "CL", status: "Approved", from: "2026-11-03", days: 3 }, { kind: "leave", type: "CL", status: "Pending", from: "2026-12-03", days: 1 }, { kind: "leave", type: "CL", status: "Rejected", from: "2026-12-04", days: 2 }]);
assert.deepEqual(B.CL, { open: 8, used: 3, pend: 1, left: 5 }); assert.equal(B.SL.left, 7);
// approvals: leave needs HOD and HR (HR alone with no HOD); a gate pass needs either
const a = { kind: "leave", status: "Pending", hod: "Singh" };
assert.deepEqual(H.waitingOn(a), ["HOD", "HR"]); H.approve(a, "HR", "Priya", "t"); assert.deepEqual(H.waitingOn(a), ["HOD"]); assert.equal(a.status, "Pending"); H.approve(a, "HOD", "Singh", "t"); assert.equal(a.status, "Approved");
assert.deepEqual(H.waitingOn({ kind: "leave", status: "Pending", hod: "" }), ["HR"]);
const g = { kind: "gate", status: "Pending", hod: "Singh" }; H.approve(g, "HOD", "Singh", "t"); assert.equal(g.status, "Approved");
console.log("hrcalc ok");
