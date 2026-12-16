// node test/pcdgantt.test.mjs : Gantt of open projects against the CUSTOMER dispatch date for Sales, Admin and Director
// (owner 2026-12-16 "similar gantt chart considering dispatch date specified by customer, for sales, admin and director").
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
const P1 = body("function pcd1(", "function pcdBoard("), B = body("function pcdBoard(", "/* CUSTOMER GANTT");
assert.ok(app.includes('function pcdSee(){return!!me&&(isRole("Admin","Director","Sales")||/^sales\\b/i.test('), "Sales, Admin, Director only");
assert.ok(P1.includes('cd=pa.cdue||""') && P1.includes("const tg=cd||plan,late=!hold&&exp&&tg&&exp>tg?pplDiff(exp,tg):0"), "late = new expected dispatch - customer date (planned when none)");
assert.ok(P1.includes("const g=pplGB1(x,t)"), "same start / new expected dispatch as Planning > Gantt");
assert.ok(B.includes("pplOpenRows()") && B.includes(".slice(0,200)") && !/\.filter\([^)]*\)\.map\([^)]*pplOpenRows/.test(B), "one pass over open rows, newest 200 shown");
assert.ok(B.includes('class="pgbq"') && B.includes("Customer dispatch date"), "customer date marker");
// where it shows
assert.ok(app.includes('if(pjVw==="g"){$("#pjFil").innerHTML=sw;P.innerHTML=pcdBoard({q:pjQ,open:"data-pjo"});return}'), "Projects: List | Gantt switch, before job costing");
assert.ok(app.includes('pplTab==="gantt"?pplGantt2():') && app.includes("function pplGantt2(){if(!pcdSee())return pplGanttBoard();"), "Planning > Gantt: Against switch only for pcdSee");
assert.ok(app.includes("if(pv){pjVw=pv.dataset.pjview;renderPj();return}") && app.includes("if(gcd){pplGcd=gcd.dataset.pplgcd;renderPpl();return}"), "switch clicks");
