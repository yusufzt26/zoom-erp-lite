// node test/otd.test.mjs : Dashboard > On-time delivery of dispatched moulds (owner 2026-12-16: "on time delivery details based on internal and
// customer dispatch date, for the projects which are already delivered", like their sheet OTD dashboard "but better in graphics and looks").
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
const R = body("function otdRows(){", "function otdRange("), H = body("function otdHTML(){", "/* the list under the charts"), LS = body("function otdListHTML(){", "function otdWire(");
// OTD = days actual − date, + late / − early, both dates
assert.ok(R.includes("i:otdDd(a,v.pb.plan),e:otdDd(a,v.pa.cdue)"), "internal = actual − plan, external = actual − customer date");
assert.ok(R.includes("if(v.st===\"Cancelled\"||(v.plant&&!inPlant(v)))return;") && R.includes("if(!v.done||!/^\\d{4}-\\d\\d-\\d\\d$/.test(a)){a=IV.get(gsJobs(r.no)[0])||\"\";iv=1;if(!a)return}"), "dispatched moulds with an actual date, else their first invoice date, this plant");
// owner 2026-12-18 "why december showing only 4?": 11 moulds invoiced in December were never marked dispatched -> first invoice date counts
{ const src = body("function otdInv(){", "function otdRows(){");
  const gsJobs = s => (String(s ?? "").toUpperCase().match(/ZT\s*-?\s*\d+/g) || []).map(x => x.replace(/[\s-]+/g, ""));
  const otdInv = new Function("idx", "invoices", "gsJobs", "lnJobs", "invVoid", src + "return otdInv")((n, a, b) => { assert.ok(n.startsWith("invoices:")); return b(a) },
    [{ date: "2026-12-12", job: "ZT2375, ZT2376", lines: [] }, { date: "2026-12-15", lines: [{ job: "ZT2355" }] }, { date: "2026-12-10", job: "ZT2355", cancelled: true, lines: [] },
     { date: "2026-12-18", job: "ZT2375", lines: [] }, { date: "2026-12-09", jw: "JW1", job: "ZT2400", lines: [] }],
    gsJobs, l => Array.isArray(l && l.jobs) && l.jobs.length > 1 ? l.jobs : null, v => !!v.cancelled)();
  assert.equal(otdInv.get("ZT2375"), "2026-12-12", "first invoice date"); assert.equal(otdInv.get("ZT2376"), "2026-12-12", "every ZT in the Job No.");
  assert.equal(otdInv.get("ZT2355"), "2026-12-15", "line Job No.; cancelled invoice left out"); assert.ok(!otdInv.has("ZT2400"), "job work bill left out");
  assert.ok(LS.includes('(r.iv?` <span class="note" title="No dispatch date in Part B: invoice date used">invoice</span>`:"")'), "list marks the invoice date"); }
assert.ok(R.includes("const t=today(),k=[DGEN,t,curPlant].join(\"|\");if(otdC.k===k)return otdC.R;"), "speed: worked out once per data change / day / plant");
assert.ok(app.includes("otdStat=") || app.includes("function otdStat(L,f){const V=L.map(f).filter(x=>x!=null&&!isNaN(x));return{n:V.length,avg:V.length?V.reduce((a,x)=>a+x,0)/V.length:null,on:V.filter(x=>x<=0).length}}"), "average days and on-time count (≤ 0 = on time)");
// customer date only for Part A viewers
assert.ok(app.includes("const otdSee=()=>!!me&&has(\"dbotd.view\"),otdCu=()=>pjCan(\"a\",\"view\");"), "tick + Part A rule");
assert.ok(H.includes("${CU?`<div class=\"otdk\"><span class=\"t\">OTD · customer date</span>") && LS.includes("...(CU?[[\"Customer date\"]]:[])") && LS.includes("...(CN?[[\"Customer\"]]:[])"), "customer date and customer name hidden without the right");
assert.ok(body("function otdLine(", "/* department bars").includes("const ser=[[\"i\",\"otd-pi\"]].concat(CU?[[\"e\",\"otd-pc\"]]:[]);"), "month chart: plan line, customer line only with Part A");
// four parts like the owner's sheet: month-wise OTD, by department, month-wise dispatched, plus the list
assert.ok(H.includes("Month-wise OTD") && H.includes("OTD by department") && H.includes("Month-wise moulds dispatched") && H.includes('<div id="otdLst">'), "charts + list");
assert.ok(body("function otdDept(", "const otdSg=").includes("const d=otdDd(s.done,s.pe);") && app.includes("const D=otdDept(L,f+\"|\"+t);"), "department = plan steps of those moulds, done − planned end");
// where + who: Dashboard tab, tick in Users & rights, defaults
assert.ok(app.includes('<button type="button" data-dtab="otd" aria-pressed="false">On-time delivery</button>') && app.includes('if(dashTab==="otd"){'), "Dashboard > On-time delivery tab");
assert.ok(app.includes('["Dashboard","dbotd","Dashboard: On-time delivery of dispatched moulds'), "tick in Users & rights > Dashboard");
assert.ok(app.includes('on("dbotd",J.some(x=>/^sales\\b/.test(x))||hs("ppl.create")||hs("ppl.edit")||hs("req.check")'), "default: boss, sales, planner, HODs");
assert.ok(app.includes('u.rights.includes("db2")') && app.includes('"db1","db2",') && app.includes("u.prDb2?x:dbOtdAdd(x,u)"), "rights saved before the tick still get its default");
assert.ok(app.includes('has("dbemp.view")||has("dbotd.view")))'), "the tick alone opens the Dashboard page");
assert.ok(app.includes("<div data-otdgo=\"1\"") && app.includes('if(e.target.closest("[data-otdgo]")&&otdSee()){dashTab="otd"'), "Projects dashboard 'Dispatched this month' tile opens it");
// speed: list after the first screen, 30 rows, search redraws only the list
assert.ok(app.includes('requestAnimationFrame(()=>setTimeout(()=>{const x=$("#otdLst");if(x&&dashTab==="otd"&&!$("#view-dash").hidden)x.innerHTML=otdListHTML()},30))'), "list drawn after the charts");
assert.ok(LS.includes('const LN=limN("otd",30)') && app.includes('if(e.target.id==="otdQ"){otdQ=e.target.value;const x=$("#otdLst");if(x)x.innerHTML=otdListHTML()}'), "30 rows, search redraws the list only");
console.log("otd ok");
