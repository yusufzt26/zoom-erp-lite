// node test/attinout.test.mjs : punch in/out times in the attendance grid + MY ZT calendar, shift correction in the day box, names in Attendance by department (owner 2026-12-09)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8"), my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
// grid: in/out under the day letter, "–" when a punch is missing
assert.ok(app.includes("const attIO=x=>"), "grid has the in/out helper");
assert.ok(app.includes('${x.awi?"!":""}${attIO(x)}'), "each day cell shows in/out");
assert.ok(/td\.att-c \.att-io\{[^}]*font-size:9px/.test(app), "times stay small to keep the grid compact");
// MY ZT calendar
assert.ok(my.includes("const ioT=x=>") && my.includes("${ioT(x)}"), "MY ZT day box shows in/out");
assert.ok(my.includes("<sup>+1</sup>"), "night out next morning marked +1");
// shift correction for one date, saved as a change for the date (hrset.sx)
assert.ok(app.includes('<select id="ac-sh"'), "day box has a Shift pick");
assert.ok(app.includes('why:"Corrected on the attendance day"'), "saved as a shift change for that date");
assert.ok(app.includes("if(dayCh){attPut("), "only the shift changed: machine punches are not turned into a hand entry");
// names by department
assert.ok(app.includes('const NC=[["a","Absent"],["lt","Late coming"],["l","On leave"],["gp","Gate pass"],["hd","Half day"]]'), "names for absent, late, leave, gate pass, half day");
assert.ok(app.includes('a.kind==="gate"&&a.status==="Approved"&&a.eid===e.id'), "gate passes come from approved gate passes for that day");
assert.ok(app.includes('<table class="da danm">'), "names table (own Excel export)");
// the helper formats times as HH:MM
const attT = eval(app.match(/const attT=(t=>\{[^\n]*?\});/)[1]);
assert.equal(attT("9:02"), "09:02"); assert.equal(attT("20:31:00"), "20:31"); assert.equal(attT(""), "");
console.log("attinout ok");
