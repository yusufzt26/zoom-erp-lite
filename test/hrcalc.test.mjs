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
assert.equal(R.days[0].st, "NA"); assert.equal(R.money.full, 15000, "joined on the 16th: 15 of 30 days on the rolls"); assert.equal(R.money.willGet, 15000 - R.money.lost); assert.equal(R.money.offRoll, 15);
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
// working hours: own shift > designation > usual; minutes late and extra working
const set = { end: "17:30", otMin: 30, hours: { "cnc operator": { s: "08:00", e: "16:30" } } };
assert.deepEqual(H.shiftOf({ desig: "CNC  Operator" }, set), { s: "08:00", e: "16:30", from: "designation" });
assert.deepEqual(H.shiftOf({ desig: "CNC operator", shift: "20:00" }, set), { s: "20:00", e: "04:30", from: "own" });
assert.deepEqual(H.shiftOf({ desig: "Fitter" }, set), { s: "09:00", e: "17:30", from: "usual" });
R = H.month("2026-11", { emp: { desig: "CNC operator" }, set, rec: { d: { "01": { st: "P", in: "09:00", out: "13:00" }, "02": { st: "P", in: "08:25", out: "18:00" }, "03": { st: "P", in: "07:55", out: "16:50" }, "04": { st: "P", in: "08:05", out: "16:31" } } }, upto: "2026-11-30" });
assert.equal(R.days[0].otMin, 240, "all time worked on a Sunday is extra");
assert.equal(R.days[1].lateMin, 25); assert.equal(R.days[1].otMin, 90);
assert.equal(R.days[2].lateMin, undefined); assert.equal(R.days[2].otMin, undefined, "20 min past end is under the 30 min minimum");
assert.equal(R.days[3].lateMin, 5, "late punch minutes show"); assert.ok(!R.days[3].late, "but 5 minutes is no late mark"); assert.equal(R.sum.lateMin, 30); assert.equal(R.sum.late, 1); assert.equal(R.sum.otMin, 330); assert.equal(R.sum.otDays, 2);
assert.equal(H.dur(330), "5h 30m"); assert.equal(H.dur(45), "45m"); assert.equal(H.dur(0), "");
// late rule: exact punch time, late only after 5 minutes, minutes counted from the shift start
R = H.month("2026-11", { emp: {}, set: {}, rec: { d: { "02": { st: "P", in: "09:05", out: "17:30" }, "03": { st: "P", in: "09:06", out: "17:30" } } }, upto: "2026-11-30" });
assert.equal(R.days[1].lateMin, 5, "09:05 shows 5 minutes late"); assert.ok(!R.days[1].late, "09:05 is no late mark"); assert.equal(R.days[2].lateMin, 6, "09:06 is 6 minutes late"); assert.equal(R.days[2].late, 1, "09:06 is a late mark"); assert.equal(R.sum.late, 1); assert.equal(R.sum.lateSoft, 1);
// night shift: out after midnight
R = H.month("2026-11", { emp: { shift: "20:00", shiftEnd: "04:30" }, rec: { d: { "02": { st: "P", in: "20:20", out: "06:00" } } }, upto: "2026-11-30" });
assert.equal(R.days[1].lateMin, 20); assert.equal(R.days[1].otMin, 90);
// absent without information: no leave application at all for the day (a turned-down one still counts as told)
R = H.month("2026-11", { rec: { d: { "10": { st: "A" }, "11": { st: "A" }, "12": { st: "A" } } }, leaves: [{ kind: "leave", status: "Rejected", from: "2026-11-11" }, { kind: "leave", status: "Cancelled", from: "2026-11-12" }], upto: "2026-11-30" });
assert.deepEqual(R.days.filter((x) => x.awi).map((x) => x.date), ["2026-11-10", "2026-11-12"]); assert.equal(R.sum.awi, 2);
// salary advance: equal parts from the month after it is paid (or the month HR picks), skipped months move it on
const adv = { no: 1, amt: 10000, months: 3, status: "Paid", paidOn: "2026-10-20" };
assert.deepEqual(H.advPlan(adv).map((p) => [p.m, p.amt, p.left]), [["2026-11", 3334, 6666], ["2026-12", 3334, 3332], ["2027-01", 3332, 0]]);
assert.deepEqual(H.advPlan({ ...adv, skip: ["2026-12"] }).map((p) => p.m), ["2026-11", "2027-01", "2027-02"]);
assert.equal(H.advPlan({ ...adv, status: "Approved" }).length, 0, "nothing cut until paid");
assert.deepEqual(H.advDue([adv], "2026-12"), { due: 3334, left: 3332, list: [{ no: 1, amt: 3334, left: 3332 }] });
// salary slip: pay after cuts + rewards - PF (on basic % of pay, up to the limit) - ESIC (salary up to the limit) - PT - advance
R = H.month("2026-11", { rec: { d: { "10": { st: "A" } } }, sal: { type: "Monthly", rate: 18000 }, upto: "2026-11-30" });
let sl = H.slip(R, { advs: [adv], pf: true, esic: true, extra: [["Kaizen reward KZ-1", 500]] });
assert.equal(sl.pay, 17400); assert.deepEqual(sl.adds, [["Leave With Wages", 580]], "one day's earned pay a month, as in the payroll workbook"); assert.equal(sl.gross, 18480); assert.deepEqual(sl.ded.map((d) => d[1]), [1044, 139, 3334]); assert.equal(sl.net, 18480 - 1044 - 139 - 3334);
assert.deepEqual(sl.base, [9000, 3600, 5400], "Basic 50%, HRA 20%, Duty allowance the rest"); assert.deepEqual(sl.earn, [8700, 3480, 5220]);
// fixed CTC like the workbook's Total CTC: gross + LWW + PF employer 13% of basic + ESIC employer 3.25% + gratuity + bonus 1,250
assert.equal(sl.ctc, Math.round(18000 + 600 + 9000 * 0.13 + 18000 * 0.0325 + 9000 * 0.02404 + 1250)); assert.equal(H.slip(R, { ctc: 21709 }).ctc, 21709, "HR's imported Fixed CTC wins");
{ const s2 = H.slip(R, { adj: { payout: 1026, add1: 100, can: 300, tds: 50, d1: 20, d2: 10 } }); assert.equal(s2.gross, 17400 + 580 + 1026 + 100); assert.deepEqual(s2.ded, [["Canteen", 300], ["TDS", 50], ["Any Other Deduction 1", 20], ["Any Other Deduction 2", 10]]);
  const doc = H.slipDoc([{ sl: s2, emp: { name: "A" } }], { logo: "" }); assert.doesNotMatch(doc, /BASE SALARY \(CTC\)/, "owner 2026-12-09: no CTC word in the heading"); for (const t of ["BASE SALARY", "House Rent Allowance", "Duty Allowance", "Leave With Wages", "Payout", "Any Other Addition 1", "Canteen", "TDS (if any)", "Any Other Deduction 2", "Coff Days", "Fixed Cost to Company Per Month"]) assert.ok(doc.includes(t), "slip shows " + t); }
sl = H.slip(R, { pf: true, esic: true, pt: true, set: {} }); assert.equal(sl.ded.length, 2, "PT only when switched on in the rules");
R = H.month("2026-11", { rec: {}, sal: { type: "Monthly", rate: 40000 }, set: { ptOn: true }, upto: "2026-11-30" });
sl = H.slip(R, { pf: true, esic: true, pt: true }); assert.deepEqual(sl.ded, [["PF (12% of ₹20000)", 2400], ["Professional tax", 200]], "no ESIC above ₹21,000"); assert.equal(H.slip(H.month("2026-11", { rec: {}, sal: { type: "Monthly", rate: 60000 }, upto: "2026-11-30" }), { pf: true }).ded[0][1], 3000, "PF wage limit ₹25,000 (payroll workbook: PF at most ₹3,000)");
assert.equal(H.words(17387), "Seventeen thousand three hundred eighty-seven"); { const doc = H.slipDoc([{ sl, emp: { name: "A", code: "E1", pan: "ABCPS1234K", doj: "2021-09-04" }, plant: {} }], { co: "Z", logo: "", date: "2026-12-08" });
  for (const t of ["PAYSLIP FOR THE MONTH OF", "Nov-2026", "NET PAY", "Gross Salary", "Gross Earnings", "Total Deductions", "PF Deduction", "Advance (Loan)", "ABCPS1234K", "04-Sep-2021", "08-Dec-2026", "Payable Days", "Loan Balance"]) assert.ok(doc.includes(t), "slip shows " + t); assert.match(doc, /Rupees ([A-Z][a-z-]*( |-))+Only/, "amount in words, capitalised"); }
// kaizen: waiting on HOD and HR, then the Admin / Director
assert.deepEqual(H.kzWaiting({ status: "Submitted", hod: "Singh" }), ["HOD", "HR"]); assert.deepEqual(H.kzWaiting({ status: "Submitted", hod: "" }), ["HR"]);
assert.deepEqual(H.kzWaiting({ status: "Evaluated", hod: "Singh", hodEv: {}, hrEv: {} }), ["Admin / Director"]); assert.deepEqual(H.kzWaiting({ status: "Approved" }), []);
// old salary paid (HR import) shaped as a slip; deductions not itemised become one line
sl = H.oldSlip({ days: 30, gross: 24000, pf: 1440, pt: 200, adv: 2000, net: 20360 }, "2025-04");
assert.equal(sl.old, true); assert.equal(sl.dedSum, 3640); assert.equal(sl.net, 20360); assert.deepEqual(sl.ded.map((d) => d[0]), ["PF", "Professional tax", "Salary advance recovered"]);
sl = H.oldSlip({ gross: 20000, ded: 1500 }, "2025-05"); assert.deepEqual(sl.ded, [["Deductions", 1500]]); assert.equal(sl.net, 18500);
assert.equal(H.oldSlip({}, "2025-05"), null); assert.ok(H.slipDoc([{ sl, emp: { name: "A", code: "E1" }, plant: {} }], { co: "Z" }).includes("salary register HR uploaded"));
// an old register: late minutes (or just a late mark) with no in time
R = H.month("2025-04", { emp: {}, rec: { d: { "01": { st: "P", late: 25 }, "02": { st: "P", late: true }, "03": { st: "P", in: "09:20", late: 99 } } }, sal: { type: "Monthly", rate: 30000 }, upto: "2025-04-03" });
assert.equal(R.sum.late, 3); assert.equal(R.sum.lateMin, 25 + 20); assert.equal(R.days[0].lateMin, 25); assert.equal(R.days[1].late, 1);
console.log("hrcalc ok");
