// node test/deptday.test.mjs : attendance by department for one day on Home > Today and HR > Attendance (owner 2026-12-05)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes("function deptDayData(day,f){") && app.includes("function deptDayHtml(day,where){"));
assert.ok(app.includes('${isBoss()||can("att")?deptTile(day,"home")+') && app.includes('(daOpen.home?`<div style="grid-column:1/-1">${deptDayHtml(day,"home")}</div>`:"")'), "Today tab: small tile, table only when clicked");
assert.ok(app.includes('daOpen.att?deptDayHtml(daAttDay||t,"att"):inK?""') && app.includes('<div id="attDept"></div>'), "Attendance page");
assert.ok(app.includes('"Attendance by department":["att"]'), "HR users get the Today tab");
// same day rules as the grid: P/HD/OD present, A absent, L/LWP leave, WO/H off, rest not punched
const kind = eval(app.match(/const daKind=(x=>\{[^\n]*?\});/)[1]);
for (const [st, k] of [["P", "p"], ["HD", "p"], ["OD", "p"], ["A", "a"], ["L", "l"], ["LWP", "l"], ["WO", "off"], ["H", "off"], ["NM", "nm"]]) assert.equal(kind({ st }), k, st);
console.log("dept day ok");
