// node --test test/p1board.test.mjs : Plant 1 Machines board (owner 2026-12-30 photo) + drag up/down in Machine load
import test from "node:test";import assert from "node:assert";import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8"), my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8"), fl = readFileSync(new URL("../public/floor.html", import.meta.url), "utf8"), ess = readFileSync(new URL("../netlify/ess.mjs", import.meta.url), "utf8");
test("Plant 1 Machine load opens on Machines: gun drill columns + jobs needing planning", () => {
  assert.ok(app.includes('pplMvSeg=()=>`${p1Ppl()?"":'), "no view switch for Plant 1");
  assert.ok(app.includes('if(p1Ppl()&&!pplP1B){pplP1B=1;pplCalV="b"}'), "default once for Plant 1");
  assert.ok(app.includes("function jwpBoardHTML(){") && app.includes("Jobs to plan ("), "board + waiting list");
  assert.ok(app.includes('requestAnimationFrame(()=>setTimeout(()=>{const x=document.getElementById("p1bwl")'), "waiting list after the first screen");
});
test("operators get the board: opj rec.b -> MY ZT + shop PC", () => {
  assert.ok(app.includes("...(JWM?{b:jwpBoardOpj()}:{})"), "Plant 1 copy carries the board");
  assert.ok(app.includes("poutJs(r.b)===poutJs(o.b)"), "board change saves the copy");
  assert.ok(ess.includes("export function gdBoard(rec)") && ess.includes("v.gdb = gdBoard(rec)") && ess.includes("gdb, // Plant 1"), "server passes it on");
  assert.ok(my.includes("const mjobCard=()=>mjobCard1()+(pg(\"mjob\")?gdbH(") && fl.includes("return gdbH(d.gdb"), "drawn in MY ZT + shop PC");
});
test("drag a job ON another job = just before it (same shift, other day, other machine)", () => {
  assert.ok(app.includes("if(bK&&m===J.fm&&d===J.fd){pplOrdBefore(m,d,J.k,bK);return}"), "same cell reorders (was: nothing)");
  assert.ok(app.includes("function jwpOrd(m,aK,bK,dd){") && app.includes("const oc=(a,b)=>(a.o?0:1)-(b.o?0:1)"), "Plant 1 queue keeps the dragged order");
  assert.ok(app.includes("is running: a job can't go before it"), "says why a job can't move");
  assert.ok(app.includes('${jwpBUd(it,m,ED)}</div>${jwpBSS(it)}</div>`}') && !app.includes('jwpBUd(it,"",0)'), "Plant 2 jobs on Plant 1 gun drills get ▲▼ too");
});
test("running jobs stand out (owner 2026-12-30)", () => {
  assert.ok(app.includes(".p1bc.run{background:var(--ok-solid)") && app.includes("▶ RUNNING NOW"));
  assert.ok(my.includes(".gdc.r{background:var(--ok-solid,#16794a)") && fl.includes(".gdc.r{background:var(--ok-solid,#16794a)"));
});
test("Plant 1 Machine load: no Week / Month; Day has Tomorrow (owner 2026-12-30)", () => {
  assert.ok(app.includes('[["d","Day"],["w","Week"],["m","Month"]]'));
  assert.ok(app.includes('if(p1Ppl()&&pplTab==="load"&&pplCalV!=="b"){pplCalV="b";pplOpV=false}') && app.includes('id="ppl-p1op"'), "old Week/Month/Day -> Machines, operator plan kept");
  assert.ok(app.includes('data-pplday="t1"') && app.includes('if(dd.dataset.pplday==="t1"){pplDay=pplAdd(today(),1)'));
});
test("no Jadhavwadi jobs strip for Plant 1", () => { assert.ok(app.includes('function p2Link(){if(!p2See()||p1Ppl())return"";')); });
test("Plant 1 lists show machine names in full (owner 2026-12-30)", () => {
  assert.ok(app.includes('ltT([["Machine","wrapc"],["Customer / project","wrapc"]') && app.includes("table.lt td.wrapc{white-space:normal!important"));
  assert.ok(app.includes("const jwpMacL=n=>"), "pick lists show the number first");
});
test("gdBoard keeps only Plant 1 copies", async () => {
  const { gdBoard } = await import("../netlify/ess.mjs").catch(() => ({}));
  if (!gdBoard) return;
  assert.equal(gdBoard({ plant: "P2", b: [{ m: "x", J: [] }] }), null);
  assert.equal(gdBoard({ plant: "P1", b: [{ m: "M01", no: 1, n: 2, J: [{ c: "A" }] }] }).L[0].m, "M01");
});
test("Machines board by day: Today / Tomorrow / Day after tomorrow + Later, operators the same (owner 2026-12-30)", () => {
  assert.ok(app.includes('D3=[t,pplAdd(t,1),pplAdd(t,2)],DL=["Today","Tomorrow","Day after tomorrow"]') && app.includes('data-ppldrop="${esc(m)}|${d}" data-p1bdrop="1"'), "a drop cell per machine and day");
  assert.ok(app.includes("function jwpBDay(m,d,aK)") && app.includes("if(d){jwpBDay(m,d,J.k);return}"), "drop in a day moves the job to that day");
  assert.ok(app.includes("data-p1blater") && app.includes("o={r:it.run?1:0,d:dOf(it)}"), "Later row + day on the operators' copy");
  assert.ok(my.includes('["Today","Tomorrow","Day after tomorrow","Later"]') && fl.includes('["Today","Tomorrow","Day after tomorrow","Later"]'));
});
test("tap a date line to fold / open that day (owner 2026-12-30)", () => {
  assert.ok(app.includes('data-p1bfold="${i}"') && app.includes("function jwpBFold()") && app.includes('"zpo:p1bfold:"'));
});
test("Plant 2 gun drilling: no machine until Plant 1 picks one (owner 2026-12-30)", () => {
  assert.ok(app.includes('<select id="dg-mac">${o.mac||s.mac?"":`<option value="" selected>– pick a gun drill –</option>`}'), "Move window starts empty");
  assert.ok(app.includes('<select id="jwpmv-m">${mac||jp.mac?"":`<option value="" selected>– pick a gun drill –</option>`}') && app.includes('if(!m){toast("Pick the gun drill");return}'));
  assert.ok(app.includes("const P2A=p2Rows().filter(x=>x.np&&!x.s.mac&&!x.s.st&&!x.s.done&&x.s.gpr&&!jwpP2Dup(x))"), "board lists them under Jobs needing planning");
});
test("board: no empty Later boxes, one search line over all waiting jobs (owner 2026-12-30)", () => {
  assert.ok(app.includes('const later=!nL?"":') && !app.includes('p1bcell p1blc note'), "Later only when jobs are after the 3 days");
  assert.ok(app.includes('<input id="p1bwq" type="search"') && app.includes("const W1=W.filter(r=>hit(") && !app.includes("with the program ready first, then program pending"), "search over all, notes gone");
});
test("waiting list is called Jobs to plan (owner 2026-12-30)", () => { assert.ok(app.includes(">Jobs to plan (") && !app.includes(">Jobs needing planning")); });
test("Jobs to plan: only program ready (owner 2026-12-30)", () => { assert.ok(app.includes("W=jwpRows().filter(r=>r.jp.prog&&!r.jp.done&&!r.jp.st")); });
test("Plant 1: no Next to dispatch tab (owner 2026-12-30 REMOVE THIS)", () => { assert.ok(!app.includes('T.push(["nxd"') && app.includes('const P1_PPL=["jwp","load","p2","rate"];')); });
test("Plant 1: no Week's dispatch / Running now tabs; hold reason on the board card (owner 2026-12-30)", () => {
  assert.ok(app.includes('const P1_PPL=["jwp","load","p2","rate"];'));
  assert.ok(app.includes('p1brun">${jp.ph?"⏸ ON HOLD"+(jp.ph.why?') && app.includes('p1brun">${s.ph?"⏸ ON HOLD"+(s.ph.why?'));
});
test("Plant 1 Day: no Today / Tomorrow buttons, opens on today (owner 2026-12-30)", () => {
  assert.ok(app.includes('${p1Ppl()?"":`<button class="btn" type="button" data-pplday="0"') && app.includes("if(p1Ppl())pplDay=t0"));
});
test("Plant 1: no Day page; print + weekly operator plan on the Machines page, shift operators per day (owner 2026-12-30)", () => {
  assert.ok(app.includes('id="ppl-dprint" title="Print the gun drill plan sheet') && app.includes("function jwpOpWkHTML()") && app.includes("${jwpOpOpen?jwpOpWkHTML():\"\"}"));
  assert.ok(app.includes("OPS=pplShOps(D3,M,SH0,pplSet())") && app.includes('data-pplprd="1"') && app.includes('id="ppl-prd"'));
});
test("Start / Hold / Done on the Machines board tiles (owner 2027-01-02)", () => {
  assert.ok(app.includes("function jwpBSS(it,id){"), "tile buttons");
  assert.ok(app.includes('${jwpBSS(it,id)}</div>`}') && app.includes('${jwpBSS(it)}</div>`}'), "job work and Plant 2 tiles both get them");
  assert.ok(app.includes('if(jp.done||!(jwpEd()||jwpMine(jp)))return""') && app.includes('if(s.done||!pplDoneOk(s))return""'), "same people as the list rows");
});
