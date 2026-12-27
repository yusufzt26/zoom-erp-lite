// node test/attwp.test.mjs : attendance grid marks WP / HP for days worked on a weekly off / holiday, totals on the right (owner 2026-12-27)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
new Function(readFileSync(new URL("../public/hr-calc.js", import.meta.url), "utf8"))();
const H = globalThis.HRC;
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const attChar = new Function("return " + /const attChar=(x=>[^;]+);/.exec(app)[1])();
const d = {
  "06": { st: "P", in: "08:30", out: "18:30" },              // Sunday = weekly off, worked -> WP
  "13": { st: "WP", sh: 2, in: "08:30", out: "20:30" },     // register's 2WP
  "25": { st: "P", in: "08:30", out: "17:30" },             // holiday, worked -> HP
  "20": {},                                                  // Sunday, nothing -> WO
  "07": { st: "P", in: "08:30", out: "17:30" },
};
const R = H.month("2026-12", { emp: { code: "1" }, rec: { d }, hols: ["2026-12-25"], upto: "2026-12-27" });
const day = (n) => R.days[n - 1];
assert.equal(attChar(day(6)), "WP"); assert.equal(day(6).st, "P", "status stays P: pay and counts unchanged");
assert.equal(attChar(day(13)), "2WP");
assert.equal(attChar(day(25)), "HP");
assert.equal(attChar(day(20)), "WO");
assert.equal(attChar(day(7)), "P");
// WP / HP days count in WO / PH, not in Present (no day counted twice)
assert.equal(R.sum.present, 1); assert.equal(R.sum.hol, 1); assert.equal(R.sum.wo, 4);
// MY ZT calendar shows the same mark
assert.ok(readFileSync(new URL("../public/my.html", import.meta.url), "utf8").includes('x.st==="P"&&x.off?(x.shifts===2?"2":"")+(x.hol?"HP":"WP")'));
// grid totals: Present, Absent, WO, PH, Late min, Extra min (+ Leave, not marked)
const th = /const ATT_TOT_TH=`([^`]+)`/.exec(app)[1].replace(/<div class="note">min<\/div>/g, " min").replace(/<[^>]+>/g, "|").split("|").filter(Boolean);
assert.deepEqual(th, ["Present", "Absent", "WO", "PH", "Late min", "Extra min", "Leave", "?"]);
assert.ok(app.includes("table.att>:is(thead,tbody)>tr>:is(th,td)+:is(th,td){border-left:1px solid var(--grid)}"), "column lines");
console.log("attwp ok");
