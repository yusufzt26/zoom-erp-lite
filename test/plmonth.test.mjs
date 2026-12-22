// node test/plmonth.test.mjs : Machine load has a Month view beside Week (owner 2026-12-10 "machine calender, we should have option for month also, along with week")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
assert.ok(app.includes('let pplCalV="w",pplMo="";'), "week is the default view");
assert.ok(app.includes("function pplLoad(wk0,n=7,doneOnly,jw){const days=[...Array(n)]") && !/function pplLoad\([\s\S]*?Array\(7\)[\s\S]*?return\{days,by\}\}/.test(body("function pplLoad(", "function pplFillSlots(")), "load works for any number of days");
assert.ok(app.includes('if(pplCalV==="m")return pplMonthHTML();'), "Month switch draws the month");
const M = body("function pplMonthHTML(){", "/* BOM upload");
assert.ok(M.includes("pplLoad(pplMo,n,false,1)"), "month uses the same machine queue as the week");
assert.ok(M.includes('data-pplmd="${d}"'), "each day can be tapped");
assert.ok(M.includes("Free machines") && M.includes("free day"), "free days and free machines shown");
assert.ok(app.includes('const md=t.closest("[data-pplmd]");if(md){') && app.includes('pplCalV="w";renderPpl()'), "tapping a day opens that week");
assert.ok(body("function pplOutRows(days){", "function pplLoadHTML(").includes("s.ps>days[days.length-1]"), "outside rows not tied to 7 days");
console.log("plmonth ok");
