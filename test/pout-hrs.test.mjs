// owner 2026-12-06: Plant 2 VMC/CAM staff are paid by weightage × days until the Director switches the group to hours
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const g = {}; new Function("window", readFileSync(new URL("../public/hr-calc.js", import.meta.url), "utf8"))(g); const H = g.HRC;
const people = [
  { id: "v1", w: 2, by: "vmc", tot: 26, act: 26, pay: 26, score: 120 },
  { id: "v2", w: 1, by: "vmc", tot: 26, act: 26, pay: 26, score: 0 },
  { id: "c1", w: 2, by: "cam", tot: 26, act: 26, pay: 26, score: 0 },
  { id: "o1", w: 1, by: "", tot: 26, act: 26, pay: 26, score: 0 },
];
const base = { sale: 3000000, cogs: 1500000, pct: 26, ctc: 200000, people };
const off = H.payout(Object.assign({ hrs: { vmc: false, cam: false } }, base), { rule: "p2" }, "P2");
assert.ok(off.rows.v2.amt > 0 && off.rows.c1.amt > 0, "not switched: paid by weightage × days");
assert.equal(off.rows.v1.amt, off.rows.c1.amt, "same weightage, same pay");
assert.match(off.rows.v1.how, /VMC hours not used yet/);
const on = H.payout(Object.assign({ hrs: { vmc: true, cam: false } }, base), { rule: "p2" }, "P2");
assert.equal(on.rows.v2.amt, 0, "switched: no hours, no VMC share");
assert.ok(on.rows.v1.amt > off.rows.v1.amt, "switched: the VMC pool goes to the person with hours");
assert.equal(on.rows.c1.amt, off.rows.c1.amt, "CAM not switched");
const old = H.payout(base, { rule: "p2" }, "P2");
assert.equal(old.rows.v1.amt, on.rows.v1.amt, "no hrs given (back-tests): hours as before");
console.log("pout-hrs ok");
