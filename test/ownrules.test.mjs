// node test/ownrules.test.mjs : attendance rules per employee (Employee master `rules`) and the sandwich leave rule
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
await import("../public/hr-calc.js");
const H = globalThis.HRC;
const co = { grace: 5, lateCut: 3, wo: [0] };
const rec = { d: { "01": { st: "P", in: "09:08" }, "02": { st: "P", in: "09:08" }, "03": { st: "P", in: "09:08" } } };
// company rule: 8 minutes late is a late mark, 3 of them cut half a day
let R = H.month("2026-12", { set: co, emp: { code: "1", plant: "P1" }, rec, upto: "2026-12-03" });
assert.equal(R.sum.late, 3); assert.equal(R.sum.lateCutDays, 0.5);
// own rule: late mark only after 10 minutes, so none
R = H.month("2026-12", { set: co, emp: { code: "1", plant: "P1", rules: { grace: 10 } }, rec, upto: "2026-12-03" });
assert.equal(R.sum.late, 0); assert.equal(R.sum.lateSoft, 3); assert.equal(R.set.lateCut, 3, "rules not set follow the company");
// own rule: no late cut
R = H.month("2026-12", { set: co, emp: { code: "1", plant: "P1", rules: { lateCut: 0 } }, rec, upto: "2026-12-03" });
assert.equal(R.sum.late, 3); assert.equal(R.sum.lateCutDays, 0);
// blank values are ignored
assert.equal(H.ownRules({ rules: { grace: "", lateCut: null } }), null);
// own weekly off from a date wins over the plant's, earlier days keep the plant's
const s2 = H.forEmp({ wo: [0], wop: [{ plant: "P1", from: "2026-12-01", wo: [4] }] }, { plant: "P1", rules: { wo: [2], woFrom: "2026-12-10" } });
assert.deepEqual(H.woOn(s2, "2026-12-05", "P1"), [4]); assert.deepEqual(H.woOn(s2, "2026-12-15", "P1"), [2]);
R = H.month("2026-12", { set: { wo: [0] }, emp: { code: "1", plant: "P1", rules: { wo: [2], woFrom: "2026-12-01" } }, rec: { d: {} }, upto: "2026-12-31" });
assert.equal(R.days.filter((x) => x.st === "WO").length, 5, "5 Tuesdays in Dec 2026");
// sandwich: Sat 5 absent, Sun 6 off, Mon 7 absent
const sw = { d: { "05": { st: "A" }, "07": { st: "A" } } }, sal = { type: "Monthly", rate: 31000 };
R = H.month("2026-12", { set: { wo: [0], wbFrom: "off" }, emp: { code: "1" }, rec: sw, sal, upto: "2026-12-07" });
assert.equal(R.days[5].st, "WO", "rule off by default (before the payroll workbook rules, which turn it on from Dec 2026)"); assert.equal(R.money.lost, 2000);
R = H.month("2026-12", { set: { wo: [0], sandwich: 1 }, emp: { code: "1" }, rec: sw, sal, upto: "2026-12-07" });
assert.equal(R.days[5].st, "A"); assert.ok(R.days[5].sw); assert.equal(R.sum.absent, 3); assert.equal(R.money.lost, 3000); assert.equal(R.sum.sandwich, 1);
// per employee: on for one, off for another
R = H.month("2026-12", { set: { wo: [0] }, emp: { code: "1", rules: { sandwich: 1 } }, rec: sw, sal, upto: "2026-12-07" });
assert.equal(R.days[5].st, "A");
R = H.month("2026-12", { set: { wo: [0], sandwich: 1 }, emp: { code: "1", rules: { sandwich: 0 } }, rec: sw, sal, upto: "2026-12-07" });
assert.equal(R.days[5].st, "WO");
// leave on one side, or present on one side: no sandwich
R = H.month("2026-12", { set: { wo: [0], sandwich: 1 }, emp: { code: "1" }, rec: { d: { "05": { st: "CL" }, "07": { st: "A" } } }, sal, upto: "2026-12-07" });
assert.equal(R.days[5].st, "WO");
R = H.month("2026-12", { set: { wo: [0], sandwich: 1 }, emp: { code: "1" }, rec: { d: { "05": { st: "P" }, "07": { st: "A" } } }, sal, upto: "2026-12-07" });
assert.equal(R.days[5].st, "WO");
// a holiday next to the Sunday: both days between the absences are absent (Fri 4 A, Sat 5 holiday, Sun 6 off, Mon 7 A)
R = H.month("2026-12", { set: { wo: [0], sandwich: 1 }, emp: { code: "1" }, rec: { d: { "04": { st: "A" }, "07": { st: "A" } } }, hols: ["2026-12-05"], sal, upto: "2026-12-07" });
assert.equal(R.days[4].st, "A"); assert.equal(R.days[5].st, "A"); assert.equal(R.sum.sandwich, 2);
// leave days are not changed by the rule
assert.equal(H.leaveDays("2026-12-05", "2026-12-07", false, { wo: [0], sandwich: 1 }, [], "P1"), 2);
const { leaveDaysSrv } = await import("../netlify/ess.mjs").catch(() => ({}));
if (leaveDaysSrv) assert.equal(leaveDaysSrv("2026-12-01", "2026-12-07", false, H.forEmp({ wo: [0] }, { rules: { wo: [3], woFrom: "2026-12-01" } }), new Set(), "P1"), 6);
// screens: the Rules panel has the per-employee box and the sandwich tick; the phone and server use the employee's rules
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8"), my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8"), ess = readFileSync(new URL("../netlify/ess.mjs", import.meta.url), "utf8");
assert.ok(app.includes('id="attOwnBox"') && app.includes("attOwnRender();") && app.includes('id="as-sw"') && app.includes('id="ao-sw"'));
assert.ok(app.includes("HC().forEmp(hrSet(),e)") && app.includes("H.forEmp(hrSet(),e)"));
assert.ok(my.includes("HRC.forEmp(D.set,D.emp)") && ess.includes("rules: e.rules || null") && ess.includes("HRC.forEmp(set, e)"));
console.log("ownrules ok");
