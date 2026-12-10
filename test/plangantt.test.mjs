// node test/plangantt.test.mjs : live Gantt per running project in Planning (owner 2026-12-10 "for each project running, a live gantt chart
// is required, planned vs actuals in planning").
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
const R = body("function pplGanttRows(p,gx){", "/* the 📊 Gantt tab"), S = body("function pplGSum(", "function pplGanttRows(");
// planned bar from planned start/end, actual from started to done (or today while running), expected from the linked steps
assert.ok(R.includes("pl:s.ps?[s.ps,s.pe||s.ps]:null"), "planned bar = planned start to end");
assert.ok(R.includes("if(s.done){ac=[s.st&&s.st<=s.done?s.st:s.done,s.done];c=s.pe&&s.done>s.pe?PPL_GC.late:PPL_GC.done}else if(s.st){ac=[s.st,t>s.st?t:s.st];c=s.pe&&t>s.pe?PPL_GC.late:PPL_GC.run}"), "actual bar: done green / late red, running to today");
assert.ok(R.includes("const t=today(),F=p.hold?{E:new Map()}:pplFore(p,t)") && R.includes("sl=!s.done&&x&&x.slip>0?x.slip:0"), "expected end from pplFore (linked steps)");
assert.ok(R.includes('data-pcell="${s.id}"'), "a step row opens the step window");
assert.ok(S.includes("dn?D[D.length-1]:(t>S[0]?t:S[0])"), "plate / project bar runs to today until all done");
// where it shows: plan window tab + Planning > Gantt board for every running project
assert.ok(app.includes('["s2","Stage 2 · Steps and dates"],["g","📊 Gantt"],["h","History"]'), "plan window tab");
assert.ok(app.includes('W.tab==="g"?pplGanttWin(p,v):hist'), "tab draws the chart from the window copy (unsaved changes show too)");
assert.ok(app.includes('[["board","Board"],["gantt","📊 Gantt"]') && app.includes('pplTab==="gantt"?pplGanttBoard():'), "Planning > Gantt tab");
assert.ok(body("function pplGanttBoard(){", "/* the plan window").includes("pplOpenRows().filter(x=>x.p&&(x.p.steps||[]).length)"), "running projects with Stage 2 steps");
assert.ok(app.includes('pplOpen(o.dataset.pplo,o.dataset.pplt2?"s2":o.dataset.pplg?"g":"")'), "a project bar opens its plan on the Gantt tab");
console.log("plangantt ok");
