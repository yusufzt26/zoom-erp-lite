// node test/planthursday.test.mjs : owner 2026-12-11 "include thursday also in planning and allot people and department and machines,
// presently thursday is completely showing blank". Planning has no whole-plant weekly off by default; each person keeps their own HR weekly off.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const line = (start) => { const i = app.indexOf(start); assert.ok(i >= 0, start); return app.slice(i, app.indexOf("\n", i)); };
const pplOff0 = new Function(line("const pplOff0=") + ";return pplOff0")();
assert.equal(pplOff0({}), -1, "default: no weekly off, plan all 7 days");
assert.equal(pplOff0({ off: 4 }), -1, "Thursday saved before the change is read as none");
assert.equal(pplOff0({ off: "4" }), -1, "same as text");
assert.equal(pplOff0({ off: 4, offV: 2 }), 4, "Thursday picked again in Masters after the change is kept");
assert.equal(pplOff0({ off: 0 }), 0, "another day saved earlier is kept");
assert.equal(pplOff0({ off: -1, offV: 2 }), -1, "None picked in Masters");
// Thursday 2026-12-10 is a working day with the default
const add = line("const pplAdd="), isOff = line("const pplIsOff=");
const f = new Function("pplOffK", add + ";" + isOff + ";return pplIsOff")(() => ({ w: -1, h: new Set() }));
assert.equal(f("2026-12-10"), false, "Thursday is plannable");
assert.equal(new Function("pplOffK", isOff + ";return pplIsOff")(() => ({ w: 4, h: new Set() }))("2026-12-10"), true, "a weekly off day picked in Masters still blocks");
// Masters: None option, saved with offV 2; Excel None both ways
assert.ok(app.includes('[["-1","None, plan all 7 days"]].concat(["Sunday"'), "None in the Masters Weekly off box");
assert.ok(app.includes("off:+W.cal.off,offV:2,"), "Masters save marks the choice");
assert.ok(app.includes('[+C.off]||"None"]') && app.includes('else if(!v||/^(NONE|NO|NIL|-)/.test(key(v)))W.cal.off=-1'), "Excel out / in");
// people (owner 2026-12-12 "THURSDAY FOR PEOPLE ALSO NO SKIPPING ... IN PROJECT PLAN", "YES HOLIDAY WILL BE SKIPPED"):
// the person queue skips only holidays and approved full-day leave, never the person's HR weekly off
assert.ok(app.includes('pOff=r[0]==="w"?pplWhoOff(s.who):null') && app.includes("if(pplIsOff(d,O)||(pOff&&pOff(d))){d=pplAdd(d,1);k=0;o=0;continue}"), "person queue uses the person's own days off");
const whoF = app.slice(app.indexOf("function pplWhoOff(n)"), app.indexOf("function pplQueue("));
assert.ok(!/isOff|forEmp/.test(whoF), "person queue does not skip the HR weekly off");
assert.ok(whoF.includes("hd.includes(d)||L.some("), "holidays and approved leave still skipped");
// run pplWhoOff: Thursday weekly off is a working day, holiday and approved leave are not
const run = new Function("HC", "pplEmpBy", "pplWho", "key", "curPlant", "hrSet", "holDates", "lvs", whoF + ";return pplWhoOff")(
  () => ({ forEmp: () => ({}), isOff: (d) => new Date(d).getUTCDay() === 4 }), () => ({}), () => ({ k: "ok", e: { id: "e1", plant: "P2" } }),
  (x) => String(x).toUpperCase(), "P2", () => ({}), () => ["2026-12-25"],
  [{ eid: "e1", kind: "leave", status: "Approved", from: "2026-12-15", to: "2026-12-16" }, { eid: "e1", kind: "leave", status: "Pending", from: "2026-12-18" }]);
const off = run("Ravi");
assert.equal(off("2026-12-10"), false, "Thursday weekly off: planned");
assert.equal(off("2026-12-17"), false, "next Thursday: planned");
assert.equal(off("2026-12-25"), true, "holiday skipped");
assert.equal(off("2026-12-15"), true, "approved leave skipped");
assert.equal(off("2026-12-18"), false, "leave only applied: planned");
// operator chips: weekly off no longer gives "No operator (... weekly off)"
const away = app.slice(app.indexOf("function pplOpAway("), app.indexOf("/* {machine: [day i][shift k]"));
assert.ok(!away.includes('"weekly off"') && away.includes('return"holiday"') && away.includes('"on leave"'), "operator plan: weekly off is not away");
assert.ok(app.includes("function pplQueue0(over){pplWhoOff.c=null;"), "fresh HR data each queue run");
console.log("planthursday ok");
