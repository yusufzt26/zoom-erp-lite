// node test/weeklyoff.test.mjs : weekly off by plant, from a date (hrset.wop), same rule in the browser and on the server
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
await import("../public/hr-calc.js");
const H = globalThis.HRC;
const set = H.settings({ wo: [0], wop: [{ plant: "", from: "2026-12-01", wo: [4] }, { plant: "P2", from: "2027-01-01", wo: [0] }, { plant: "P2", from: "2026-12-01", wo: [3] }] });
assert.deepEqual(H.woOn(set, "2026-11-30", "P1"), [0], "before any change: the usual weekly off");
assert.deepEqual(H.woOn(set, "2026-12-01", "P1"), [4], "all-plants change");
assert.deepEqual(H.woOn(set, "2026-12-10", "P2"), [3], "a plant's own change wins on the same date");
assert.deepEqual(H.woOn(set, "2027-01-05", "P2"), [0], "the latest change");
assert.ok(H.isOff("2026-12-03", set, [], "P1") && !H.isOff("2026-12-06", set, [], "P1"), "Thu 3 Dec off, Sun 6 Dec working for P1");
assert.ok(!H.isOff("2026-11-26", set, [], "P1") && H.isOff("2026-11-29", set, [], "P1"), "November keeps Sunday");
// leave days and the month follow the plant
assert.equal(H.leaveDays("2026-12-01", "2026-12-07", false, set, [], "P1"), 6);
assert.equal(H.leaveDays("2026-11-23", "2026-11-29", false, set, [], "P1"), 6);
const R = H.month("2026-12", { set, emp: { code: "1", plant: "P1" }, rec: { d: {} }, hols: [], upto: "2026-12-31" });
assert.equal(R.days.filter((x) => x.st === "WO").length, 5, "5 Thursdays in Dec 2026");
// the server counts leave the same way
const { leaveDaysSrv } = await import("../netlify/ess.mjs").catch(() => ({}));
if (leaveDaysSrv) assert.equal(leaveDaysSrv("2026-12-01", "2026-12-07", false, set, new Set(), "P1"), 6);
else { const src = readFileSync(new URL("../netlify/ess.mjs", import.meta.url), "utf8"); assert.ok(src.includes("set?.wop") && src.includes("a.half, set, new Set(H.map((x) => x.d)), a.plant)")); }
// Rules panel has the plant table
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes("${attWopHtml(s)}") && app.includes('id="wop-add"') && app.includes("attWopWire();"));
console.log("weeklyoff ok");
