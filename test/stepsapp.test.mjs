// node test/stepsapp.test.mjs : steps sent by the MY ZT Android app (Health Connect) — window, zero days, phone marks
import assert from "node:assert/strict";
import { cleanStepDays, mergePhoneSteps, stepsPhone, stepsMap } from "../netlify/ess.mjs";

const T = "2026-12-01";
assert.match(cleanStepDays([], T).error, /No steps/);
assert.match(cleanStepDays("x", T).error, /No steps/);
assert.match(cleanStepDays(Array(8).fill({ date: T, n: 1 }), T).error, /No steps/);
// zero days and days outside the 7-day window are skipped, never an error
assert.deepEqual(cleanStepDays([{ date: T, n: 5234 }, { date: "2026-11-30", n: 0 }, { date: "2026-12-02", n: 9 }, { date: "2026-11-24", n: 9 }], T), { days: [{ date: T, n: 5234 }] });

const cur = { eid: "7", d: { "30": 100, "29": 4000 } };
const a = mergePhoneSteps(cur, [{ date: "2026-11-30", n: 6100 }]);
assert.deepEqual(a.d, { "30": 6100, "29": 4000 });        // phone number replaces the typed one
assert.deepEqual(a.ph, { "30": 1 });                      // and marks the day as from the phone
assert.equal(mergePhoneSteps(a, [{ date: "2026-11-30", n: 6100 }]), a); // nothing changed: no write
assert.notEqual(mergePhoneSteps(a, [{ date: "2026-11-30", n: 6200 }]), a);
assert.deepEqual(stepsPhone([{ id: "7|2026-11", data: a }, { id: "7|2026-12", data: { d: { "01": 5 } } }]), ["2026-11-30"]);
assert.deepEqual(stepsMap([{ id: "7|2026-11", data: a }]), { "2026-11-30": 6100, "2026-11-29": 4000 });
console.log("stepsapp tests passed");
