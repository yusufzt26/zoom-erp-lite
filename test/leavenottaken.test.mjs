// node test/leavenottaken.test.mjs : leave applied but not taken (owner 2027-01-01): HR cancels or shortens an approved leave after its dates,
// and the attendance grid shows "came to work on leave" days
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../public/hr-calc.js";
const H = globalThis.HRC;
// 4-6 Jan 2027 leave (Mon-Wed), punches on 5 and 6 Jan: leave still decides the day, but the days are flagged
const d = { "05": { st: "P", in: "09:01", out: "18:05" }, "06": { st: "", in: "09:10", out: "" } };
const lv = [{ kind: "leave", type: "CL", from: "2027-01-04", to: "2027-01-06", status: "Approved", days: 3 }];
let R = H.month("2027-01", { emp: {}, rec: { d }, hols: [], leaves: lv, sal: { type: "Monthly", rate: 30000 }, upto: "2027-01-08" });
assert.equal(R.days[3].lvWork, undefined, "4 Jan no punch: taken as leave");
assert.equal(R.days[4].lvWork, 1, "5 Jan present on a leave day");
assert.equal(R.days[5].lvWork, 1, "6 Jan in punch only on a leave day");
assert.equal(R.sum.lvWork, 2);
assert.equal(R.days[4].st, "L", "the approved leave still decides the day");
// shortened to 4 Jan only: 5 Jan back to present, no flags
R = H.month("2027-01", { emp: {}, rec: { d }, hols: [], leaves: [{ ...lv[0], to: "2027-01-04", days: 1 }], sal: { type: "Monthly", rate: 30000 }, upto: "2027-01-08" });
assert.equal(R.days[4].st, "P");
assert.ok(!R.sum.lvWork);
// cancelled: balance comes back
const b = H.balance(2027, { CL: 8 }, [{ ...lv[0], status: "Cancelled" }], H.settings({}), [], "P1");
assert.equal(b.CL.left, 8);
// half-day leave with a normal half worked is not flagged
R = H.month("2027-01", { emp: {}, rec: { d: { "05": { st: "HD", in: "13:30", out: "18:00" } } }, hols: [], leaves: [{ kind: "leave", type: "CL", from: "2027-01-05", to: "2027-01-05", half: "first", status: "Approved", days: 0.5 }], sal: { type: "Monthly", rate: 30000 }, upto: "2027-01-08" });
assert.ok(!R.days[4].lvWork);
// ERP: HR Cancel and Shorten buttons no longer stop at the start date; reason needed once started; paid month refused
const A = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(A.includes(`if(hr&&a.status==="Approved"&&(a.from>=today()||a.kind!=="ot"))s+=`), "Cancel after the dates");
assert.ok(A.includes(`data-lvcut="`) && A.includes("function lvFixWin(a,mode)"), "Shorten button + window");
assert.ok(A.includes("lvPaidOn(a);if(paid&&a.from<today())"), "salary paid month refused");
assert.ok(A.includes(`x.lvWork?" att-lvw":""`) && A.includes("lvCameChip(a)"), "came-to-work marks in grid and leave list");
console.log("leavenottaken ok");
