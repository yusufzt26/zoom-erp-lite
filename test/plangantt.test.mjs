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
assert.ok(app.includes('["s2","Stage 2 · Steps and dates"],') && app.includes('["g","📊 Gantt"]].concat(pplTopOk()?[["h","History"]]:[])'), "plan window tab");
assert.ok(app.includes('W.tab==="g"?pplGanttWin(p,v):hist'), "tab draws the chart from the window copy (unsaved changes show too)");
assert.ok(app.includes('[["board","Board"],["gantt","📊 Gantt"]') && app.includes('pplTab==="gantt"?pplGantt2():'), "Planning > Gantt tab");
assert.ok(body("function pplGanttBoard(){", "/* the plan window").includes("pplOpenRows().filter(x=>x.p&&(x.p.steps||[]).length)"), "running projects with Stage 2 steps");
assert.ok(app.includes('pplOpen(o.dataset.pplo,o.dataset.pplt2?"s2":o.dataset.pplg?"g":"")'), "a project bar opens its plan on the Gantt tab");
console.log("plangantt ok");
// simplified board (owner 2026-12-13 "a better simplified and easy to understand chart", picked option A + "new expected date dispatch" shown)
{const GB=body("function pplGanttBoard(){", "/* CUSTOMER GANTT"),G1=body("function pplGB1(", "function pplGanttBoard(");
assert.ok(G1.includes("exp=p.hold?\"\":dn?") && G1.includes("late=plan&&exp&&exp>plan?pplDiff(exp,plan):0,k=p.hold?\"h\":late>7?\"r\":late>0?\"a\":\"g\""), "one status per project from new expected vs planned dispatch: >7 d red, 1-7 orange, on time green, hold grey");
assert.ok(GB.includes("<span class=\"pgbpl\"><i>Planned dispatch </i>") && GB.includes("<i>New expected </i>") && GB.includes("🚚 ${esc(pplGd(g.exp))}"), "planned and new expected dispatch shown on every row and at the bar end");
assert.ok(GB.includes("sort((a,b)=>b.late-a.late") && GB.includes('data-pglf="${k}"') && app.includes('if(gtf){pplGtF=gtf.dataset.pglf;renderPpl();return}'), "most late first, filter chips by status");
assert.ok(!GB.includes("pplGanttDraw(") && !GB.includes("pplGLegend()"), "board no longer uses the two-bar step chart");
assert.ok(app.includes("@media (max-width:640px){.pgbr{grid-template-columns:1fr auto"), "phone: one card per project");}
console.log("gantt board simple ok");

// customer Gantt (owner 2026-12-10 "if our sales people want update customer with gantt chart with customer date and description"; chose "Live dates, sales can edit")
const PB = body("function pcgBuild(", "function docPGantt("), PD = body("function pcgDraw(", "document.addEventListener(\"click\",e=>{const b=e.target.closest&&e.target.closest(\"[data-pgopen]\")");
assert.ok(PB.includes("cd=pa.cdue||\"\";") && !PB.includes("pb.plan"), "dispatch = the customer dispatch date only, never the internal planned dispatch (owner \"not internal date\")");
assert.ok(PB.includes('rows.unshift({k:"fin",lbl:"Final data received"') && app.includes('[["Final data received",fn&&fn.ae?dmy(fn.ae):"-"],["Your dispatch date"'), "final data received date on the customer copy");
assert.ok(PB.includes("proj:v.proj||pa.proj||\"\"") && PB.includes("po:pa.custPO"), "customer project description + PO");
assert.ok(!/\.(who|mac|hrs)\b/.test(body("function docPGantt(", "const pcgFile") + PB), "no people, machines or hours go to the customer");
// both chart options (owner "gantt chart required for all operations", "or all parts and there progress", "give both option")
assert.ok(PB.includes('r.kids=cols.map(op=>') && PB.includes('sub:`${o.d}/${o.n}${nx?') && PB.includes('view:"ops"'), "operation rows + part rows with progress, all operations by default");
assert.ok(app.includes('[["ops","All operations"],["parts","All parts with progress"],["ms","Milestones only"]]'), "switch in the window");
assert.ok(app.includes("if(CR.length<=10)return") && app.includes("Schedule chart on the next page${") && app.includes("if(u+h>45&&cur.length){PG.push(cur)"), "long chart on the next page(s), cut only between rows");
assert.ok(app.includes('function pcgOpen(no,pOver){if(!pjCustOk())'), "only users who may see the customer name");
assert.ok(PD.includes('r[k]=k==="on"?el.checked:el.value') && !/pplPut|savePlans/.test(PD), "sales edits change only the copy, never the plan");
assert.ok(app.includes('cust:["qt","so","ch","inv","cn","st","pg"]') && app.includes('if(kind==="pg"){const c=pcgCur&&key(pcgCur.no)===key(ref)?pcgCur:pcgBuild(ref)'), "Send by mail / WhatsApp like other documents");
assert.ok(app.includes('data-pgopen="${esc(j.no)}"') && app.includes('data-pgopen="${esc(p.id)}"'), "button in the project window and the plan window");
console.log("customer gantt ok");
// image download (owner 2026-12-10 "give option to download in image format also")
assert.ok(app.includes('id="pg-img"') && app.includes('if(id==="pg-img"){pcgImg(c);return}') && body("async function pcgImg(c){", "const pcgFile").includes('cv.toBlob(r,"image/png")'), "Download image: same pages as one PNG");
console.log("customer gantt image ok");
