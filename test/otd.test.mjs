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
assert.ok(app.includes("const otdSee=()=>!!me&&(otdCo()||otdMyAny()),otdCu=()=>pjCan(\"a\",\"view\");") && app.includes('const otdCo=()=>!!me&&has("dbotd.view");'), "tick = company view, own steps = Mine; Part A rule");
assert.ok(H.includes("${CU?`<div class=\"otdk\"><span class=\"t\">OTD · customer date</span>") && LS.includes("...(CU?[[\"Customer date\"]]:[])") && LS.includes("...(CN?[[\"Customer\"]]:[])"), "customer date and customer name hidden without the right");
assert.ok(body("function otdLine(", "/* department bars").includes("const ser=[[\"i\",\"otd-pi\"]].concat(CU?[[\"e\",\"otd-pc\"]]:[]);"), "month chart: plan line, customer line only with Part A");
// four parts like the owner's sheet: month-wise OTD, by department, month-wise dispatched, plus the list
assert.ok(H.includes("Month-wise OTD") && H.includes("OTD by department") && H.includes("Month-wise moulds dispatched") && H.includes('<div id="otdLst">'), "charts + list");
assert.ok(body("function otdDept(", "const otdSg=").includes("const d=otdDd(s.done,s.pe);") && app.includes("const D=otdDept(L,f+\"|\"+t);"), "department = plan steps of those moulds, done − planned end");
// owner 2026-12-19 "is it correct" (QC 100% on time): sheet-import ticks (done = planned end) left out, dated steps never ticked = not on time
{ const src = body("function otdDept(", "const otdSg=");
  const plans = [{ id: "ZT1", steps: [
    { dept: "QC", pe: "2026-12-10", done: "2026-12-10", doneBy: "Sheet import" }, { dept: "QC", pe: "2026-12-10", done: "2026-12-12", doneBy: "NILESH" },
    { dept: "QC", pe: "2026-12-11", done: "2026-12-11" }, { dept: "QC", pe: "2026-12-12" }, { dept: "QC", pe: "2026-12-13" }, { dept: "QC" },
    { dept: "Stores", pe: "2026-12-05" }] }];
  const D = new Function("idx", "plans", "key", "otdC", "otdDd", src + "return otdDept")((n, a, b) => b(a), plans, x => String(x).toUpperCase(), { D: new Map() },
    (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5))([{ no: "zt1" }], "k");
  const qc = D.find(d => d.d === "QC"), st = D.find(d => d.d === "Stores");
  assert.deepEqual([qc.n, qc.nt, qc.a, qc.p], [2, 2, 1, 25], "2 real ticks (avg +1 d), 2 never ticked, 1 of 4 on time; sheet import + undated left out");
  assert.deepEqual([st.n, st.nt, st.a, st.p], [0, 1, null, 0], "only unticked steps: no average, 0% on time");
  assert.equal(D[D.length - 1].d, "Stores", "no-average rows go last");
  assert.ok(body("function otdDepHTML(", "/* month bars").includes("*38/m"), "bars leave room for the label after the longest bar"); }
// where + who: Dashboard tab, tick in Users & rights, defaults
assert.ok(app.includes('<button type="button" data-dtab="otd" aria-pressed="false">On-time delivery</button>') && app.includes('if(dashTab==="otd"){'), "Dashboard > On-time delivery tab");
assert.ok(app.includes('["Dashboard","dbotd","Dashboard: On-time delivery of dispatched moulds'), "tick in Users & rights > Dashboard");
assert.ok(app.includes('on("dbotd",J.some(x=>/^sales\\b/.test(x))||hs("ppl.create")||hs("ppl.edit")||hs("req.check")'), "default: boss, sales, planner, HODs");
assert.ok(app.includes('u.rights.includes("db2")') && app.includes('"db1","db2",') && app.includes("u.prDb2?x:dbOtdAdd(x,u)"), "rights saved before the tick still get its default");
assert.ok(app.includes('has("dbemp.view")||otdSee()))'), "the tick or own steps alone open the Dashboard page");
assert.ok(app.includes("<div data-otdgo=\"1\"") && app.includes('if(e.target.closest("[data-otdgo]")&&otdCo()){dashTab="otd";otdV="co"'), "Projects dashboard 'Dispatched this month' tile opens it");
// owner 2026-12-19 "add on time delivery chart of the user to them" + "let this also be present" (company charts): Mine | Company switch
assert.ok(app.includes('if(dashTab==="otd"&&otdMine()){') && app.includes('P.innerHTML=otdSw()+otdMyHTML();') && app.includes('P.innerHTML=otdSw()+otdHTML();'), "Mine view, switch on both");
assert.ok(app.includes('const otdMine=()=>otdMyAny()&&(!otdCo()||(otdV||(isBoss()?"co":"me"))==="me");'), "Director/Admin open on Company, others on Mine");
// My on-time rows: only my steps (pplMine), planned end, done − pe, open past end = not ticked, sheet import + future + closed-plan open steps left out
{ const src = body("function otdMyRows(){", "function otdMyHTML(");
  const pplW1 = s => String(s || "").trim().split(/\s+/)[0].toUpperCase(), me = { name: "Ravi Kumar" };
  const plans = [{ id: "ZT1", plant: "P1", steps: [
    { who: "Ravi Kumar", op: "VMC", pe: "2026-12-10", done: "2026-12-12" }, { who: "RAVI", op: "VMC", pe: "2026-12-10", done: "2026-12-09" },
    { who: "Ravi Kumar", op: "QC", pe: "2026-12-11", done: "2026-12-11", doneBy: "Sheet import" }, { who: "Ravi Kumar", op: "QC", pe: "2026-12-15" },
    { who: "Ravi Kumar", op: "QC", pe: "2026-12-25" }, { who: "Sunil", op: "VMC", pe: "2026-12-10" }] }, { id: "ZT2", plant: "P2", steps: [{ who: "Ravi", op: "X", pe: "2026-12-01" }] },
    { id: "ZT3", plant: "P1", shut: 1, steps: [{ who: "Ravi", op: "Y", pe: "2026-12-01" }] }];
  const m = new Map(); plans.forEach(p => p.steps.forEach(s => { const w = pplW1(s.who); m.set(w, (m.get(w) || []).concat({ p, s })) }));
  const R = new Function("today", "DGEN", "curPlant", "me", "otdWho", "pplW1", "pplMine", "pplShut", "otdDd", "otdMyC", src + "return otdMyRows")(() => "2026-12-19", 1, "P1", me, () => m, pplW1,
    s => pplW1(s.who) === pplW1(me.name), p => !!p.shut, (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5), { k: "" })();
  assert.deepEqual(R.map(r => [r.no, r.op, r.d, r.od]).sort(), [["ZT1", "QC", null, 4], ["ZT1", "VMC", -1, null], ["ZT1", "VMC", 2, null]].sort(), "mine only, this plant, open past end = not ticked"); }
// speed: list after the first screen, 30 rows, search redraws only the list
assert.ok(app.includes('requestAnimationFrame(()=>setTimeout(()=>{const x=$("#otdLst");if(x&&dashTab==="otd"&&!$("#view-dash").hidden)x.innerHTML=otdListHTML()},30))'), "list drawn after the charts");
assert.ok(LS.includes('const LN=limN("otd",30)') && app.includes('if(e.target.id==="otdQ"){otdQ=e.target.value;const x=$("#otdLst");if(x)x.innerHTML=otdListHTML()}'), "30 rows, search redraws the list only");
console.log("otd ok");
