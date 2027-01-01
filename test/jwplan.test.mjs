// node test/jwplan.test.mjs : Planning > "Job work plan" for Plant 1 (owner 2026-12-22 "for plant 1 since it is only doing job works, we would like
// to add a job planning tab for plant 1 for job works"; flow: inward -> data -> programming -> program ready -> one of the 5 machines by size)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const src = app.slice(app.indexOf("const JWP_PL="), app.indexOf("let jwpV="));
assert.ok(src.length > 2000);

const run = (jwins, macs, steps, M) => new Function("jwins", "macs", "steps", "M", `let DGEN=1,curPlant="P1";const me={name:"Raja N",role:"Department head",dept:"GUN DRILLING"};
  const today=()=>"2026-12-22",key=x=>String(x||"").toUpperCase().replace(/[^A-Z0-9]+/g," ").trim(),idx=(n,a,b)=>b(a),pplMacN=m=>m.name+" ("+m.code+")",
  pplMacFind=(n,pl)=>macs.filter(m=>pplMacN(m)===n||m.name===n),pplD=d=>d,pplDiff=(a,b)=>Math.round((Date.parse(a)-Date.parse(b))/864e5),pplW1=s=>key(String(s).split(" ")[0]),
  jwOutPend=c=>c.lines.map((l,i)=>(+l.qty||0)-((c.sent||[])[i]||0)),p2Rows=()=>steps,pplFixOn=()=>false,isRole=()=>false,has=()=>false,pplEd=()=>false,pplSee=()=>false,p2Sales=()=>false,userPlant=()=>"P1",emps=[],deals=(globalThis.__D||[]),dealKey=d=>String(d.no),pplAdd=(iso,n)=>{const d=new Date(iso+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)},
  gdRate=(c,t)=>({rate:t==="Cooling holes"?2:t==="Counter"?50:0}),gdMinFor=()=>0,jwpSpecAmt=()=>({v:0});
  ${src};return{rows:jwpRows(),Q:jwpQueue(),min:jwpMin,stage:jwpStage,macs:jwpMacs(),st:jwpSt,jobMin:jwpJobMin,hrs:jwpHrs,valAuto:jwpValAuto,val:jwpVal,ed:jwpEd,enq:jwpEnq}`)(jwins, macs, steps, M);

const macs = [{ name: "ZONJET-15-1612", code: "M01", type: "Gun drilling", plant: "P1", dept: "GUN DRILLING" }, { name: "ENS", code: "M07", type: "Compressor", plant: "P1" },
  { name: "RESHAPNING", code: "M06", type: "DRILL GRANDING", plant: "P1" }, { name: "VANTO V3-1818S", code: "M05", type: "Gun drilling", plant: "P1" }, { name: "VMC 1", code: "V1", type: "VMC", plant: "P2" }];
const G1 = "ZONJET-15-1612 (M01)";
const jw = [
  { no: "Z/1", plant: "P1", date: "2026-12-20", cust: "A", lines: [{ desc: "SHAFT", qty: 2, jp: { data: "2026-12-20", prog: "2026-12-21", mac: G1, hrs: 2, pr: 2, w: { s: 650 } } }, { desc: "PLATE", qty: 1 }] },
  { no: "Z/2", plant: "P1", date: "2026-12-21", cust: "B", lines: [{ desc: "CORE", qty: 1, jp: { data: "2026-12-21", prog: "2026-12-21", mac: G1, hrs: 4, pr: 1, due: "2026-12-22" } }] },
  { no: "Z/3", plant: "P1", date: "2026-12-21", cust: "C", lines: [{ desc: "BLOCK", qty: 1, jp: { data: "2026-12-21" } }, { desc: "SENT", qty: 1, jp: { mac: G1, hrs: 9 } }], sent: [0, 1] },
  { no: "Z/4", plant: "P2", date: "2026-12-21", cust: "D", lines: [{ desc: "OTHER PLANT", qty: 1 }] },
  { no: "Z/5", plant: "P1", date: "2026-12-19", cust: "E", lines: [{ desc: "RUNNING", qty: 1, jp: { data: "2026-12-19", prog: "2026-12-19", mac: G1, hrs: 3, pr: 5, st: new Date(Date.now() - 36e5).toISOString() } }] },
];
const p2 = [{ p: { id: "ZT2424", plant: "P2" }, s: { id: "s1", op: "Gun drilling", plate: "Core", mac: G1, hrs: 5, ps: "2026-12-21" }, pr: 3, tp: "P1" }];
const r = run(jw, macs, p2, {});
// one job per Plant 1 inward line still with us; a line sent back and the other plant's inward are not jobs
assert.deepEqual(r.rows.map(x => x.l.desc), ["SHAFT", "PLATE", "CORE", "BLOCK", "RUNNING"]);
assert.deepEqual(r.rows.map(x => r.stage(x.jp)), ["pl", "data", "pl", "prog", "pl"]);
// 40 mm a minute (owner 2026-12-28 "average speed of gun drilling is 40mm per minute"; was 650 mm = 33 min from the job sheet)
assert.equal(r.min({ s: 650 }), 16);
assert.equal(r.min({ s: 100, c: 2, set: 1 }), Math.round(2.5 + 2 + 10));
// owner 2026-12-28: counter 1 min, lifting 2 min, baffle + angular 16 mm/min, each setting 10 min
assert.equal(r.min({ b: 160, a: 320, c: 3, l: 2, set: 2 }), 10 + 20 + 3 + 4 + 20);
// speeds saved under By machine before that change: the 5 changed figures give way to the new ones, others (straight) still hold
{ const o = run(jw, macs, p2, { jwpRate: { s: 30, c: 5, l: 10, b: 20, a: 40, set: 30 } });
  assert.equal(o.min({ s: 60, c: 1, l: 1, b: 16, a: 16, set: 1 }), 2 + 1 + 2 + 1 + 1 + 10);
  // typed after the change (jwpRateV 2): the typed speed wins again
  const t = run(jw, macs, p2, { jwpRate: { c: 5 }, jwpRateV: 2 });
  assert.equal(t.min({ c: 2 }), 10); }
// work content is per piece (owner 2026-12-22): SHAFT 650 mm x 2 pcs = 32 min at 40 mm/min (16 a piece), hours follow it until typed
assert.equal(r.jobMin({ c: jw[0], l: jw[0].lines[0], jp: { w: { s: 650 } }, q: 2 }), 32);
assert.equal(r.hrs({ c: jw[0], l: jw[0].lines[0], jp: { w: { s: 1200 } }, q: 2 }), 1);
assert.equal(r.hrs({ c: jw[0], l: jw[0].lines[0], jp: { w: { s: 600 }, hrs: 3, hrsM: 1 }, q: 2 }), 3);
// invoice value per piece: quoted rate, else work content x gun drilling rates, typed value wins
assert.deepEqual(r.valAuto("A", { s: 650, c: 2 }, null), { v: 1400, src: "customer rates" });
assert.equal(r.valAuto("A", { s: 650 }, { d: { no: 7, pre: "ZQ-" }, l: { rate: 2351 } }).v, 2351);
assert.deepEqual(r.val({ c: jw[0], l: jw[0].lines[0], jp: { w: { s: 100 }, val: 999, valM: 1 } }), { v: 999, src: "typed" });
// who changes the plan (owner 2026-12-22 "admin and HOD and sales"): the gun drilling HOD here; Store / GRN users only view
assert.equal(r.ed(), false); // the stub isRole() is false for everyone
// gun drills only (compressor + drill regrinding left out), gun drills first
assert.deepEqual(r.macs.map(m => m.code), ["M01", "M05"]);
// queue: running first, then priority (1 Top), then priority 2, then the Plant 2 step (Normal)
const L = r.Q.by.get(G1);
assert.deepEqual(L.map(it => it.r ? it.r.l.desc : it.x.p.id), ["RUNNING", "CORE", "SHAFT", "ZT2424"]);
for (let i = 1; i < L.length; i++) assert.ok(L[i].s >= L[i - 1].e - 1, "no overlap on one machine");
// 20 machine hours a day by default: 4 h of work = 4.8 clock hours
const core = L[1]; assert.equal(Math.round((core.e - core.s) / 36e5 * 10) / 10, 4.8);
{const x = { jp: { mac: G1, hrs: 1, prog: "2026-12-01", due: "2026-12-20" } }; assert.equal(r.st(x, "2026-12-19", { at: new Map([[x, { e: Date.parse("2026-12-23T12:00:00") }]]) })[0], "Planned · will be late 3 d");
 assert.equal(r.st(x, "2026-12-19", { at: new Map([[x, { e: Date.parse("2026-12-19T12:00:00") }]]) })[0], "Planned");
 assert.equal(r.st({ jp: { data: "2026-12-01" } }, "2026-12-19", r.Q)[0], "Program pending"); assert.equal(r.st({ jp: {} }, "2026-12-19", r.Q)[0], "Waiting for data");
 assert.equal(r.st({ jp: { mac: G1, hrs: 2 } }, "2026-12-19", { at: new Map() })[0], "Planned · waiting for data");}
// the owner's status flow (2026-12-28): inward only -> Waiting for data, + data -> Program pending, + program -> Not yet planned, machine -> Planned,
// Start -> Running, Done -> Completed · not invoiced; a program marked before data counts as data received
{const Q0 = { at: new Map() }, st = jp => r.st({ jp, l: { qty: 1 } }, "2026-12-19", Q0)[0];
 assert.equal(st({}), "Waiting for data"); assert.equal(st({ data: "d" }), "Program pending"); assert.equal(st({ data: "d", prog: "d" }), "Not yet planned");
 assert.equal(st({ prog: "d" }), "Not yet planned"); assert.equal(st({ data: "d", prog: "d", mac: G1, hrs: 1 }), "Planned");
 assert.equal(st({ data: "d", mac: G1, hrs: 1 }), "Planned · program pending"); assert.equal(st({ prog: "d", mac: G1, hrs: 1, st: "2026-12-19T08:00" }), "Running");
 assert.equal(st({ prog: "d", mac: G1, hrs: 1, st: "x", done: "2026-12-19T09:00" }), "Completed · not invoiced");}
// hours per day from the settings
const r2 = run(jw, macs, p2, { jwpH: 24 }); const c2 = r2.Q.by.get(G1)[1]; assert.equal(Math.round((c2.e - c2.s) / 36e5), 4);

// wiring: tab in Project planning (first for Plant 1), desk button, saves on the inward line, speed limits
assert.ok(app.includes('if(jwpSee())T.splice(curPlant===JWP_PL?0:T.length,0,["jwp","🔧 Job work plan"]);'));
assert.ok(app.includes('pplTab==="jwp"?jwpHTML():'));
assert.ok(app.includes('const pplTab0=()=>curPlant===JWP_PL&&jwpSee()?"jwp":'));
assert.ok(app.includes('id="btn-jwd-plan"') && app.includes('$("#btn-jwd-plan").onclick=()=>{pplTab="jwp";show("ppl")};'));
assert.ok(/function jwpRows\(\)\{const g=DGEN\+"\|"\+today\(\);if\(jwpRows\.g===g/.test(app)); // worked out once per data change
assert.ok(app.includes('const N0=ph?30:100,V=L.slice(0,limN("jwp"+jwpV,N0));'));
assert.ok(app.includes("L.slice(0,JWP_MALL.has(n)?L.length:15).map(li)"));
console.log("jwplan ok");

// Enquiry stage (owner 2026-12-22 "jobs for which rfq received, but job is not in inwards, will be in enquiry stage only")
{
  const src2 = app.slice(app.indexOf("const JWP_RX="), app.indexOf("function jwpEnqHTML("));
  const e = new Function("deals", "jwins", `let DGEN=1;const JWP_PL="P1",today=()=>"2026-12-22",idx=(n,a,b)=>b(a),dealKey=d=>String(d.no),key=x=>String(x||"").toUpperCase().replace(/[^A-Z0-9]+/g," ").trim(),
    pplAdd=(iso,n)=>{const d=new Date(iso+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)},JWP_W=[["s","Straight holes","mm"],["c","Counter holes","Nos"]],
    jwpMin=w=>w?Math.round((+w.s||0)/20+(+w.c||0)*5):0;${src2};return{parse:jwpParse,enq:jwpEnq(),quote:jwpQuote,work:jwpWork}`);
  const D = [
    { no: 1012, plant: "P1", stage: "Enquiry", date: "2026-12-20", cust: "SAI GANESH TOOLING", lines: [{ qty: 1, desc: "SGT 607 CORE PLATE\nSTRAIGHT HOLES : 3929 MM\nBAFFLE HOLES : 1954 MM\nCOUNTER : 50 NOS\nLIFTING HOLES : 08 NOS\nTAPPING : 12 NOS" }] },
    { no: 1011, plant: "P1", stage: "Quotation sent", date: "2026-12-19", cust: "MARCOPOLO", lines: [{ qty: 1, desc: "270968 CORE PLATE\nSTRAIGHT HOLES : 4,204 MM" }, { qty: 1, desc: "270968 CAVITY PLATE\nRELIEF HOLES : 3274 MM" }] },
    { no: 900, plant: "P1", stage: "Lost", date: "2026-12-19", cust: "X", lines: [{ desc: "LOST PART" }] },
    { no: 901, plant: "P2", stage: "Enquiry", date: "2026-12-19", cust: "X", lines: [{ desc: "MOULD" }] },
    { no: 800, plant: "P1", stage: "Enquiry", date: "2026-05-01", cust: "OLD", lines: [{ desc: "TOO OLD" }] },
  ];
  const J = [{ no: "Z/1", plant: "P1", date: "2026-12-21", cust: "MARCOPOLO", lines: [{ desc: "270968 CORE PLATE", qty: 1 }] }];
  const r = e(D, J);
  assert.deepEqual(r.parse(D[0].lines[0].desc), { s: 3929, b: 1954, c: 50, l: 8, t: 12 });
  assert.deepEqual(r.parse("270968 CORE PLATE\nSTRAIGHT HOLES : 4,204 MM"), { s: 4204 });
  assert.equal(r.parse("SHAFT"), null);
  // enquiries = quote lines whose part has not come in yet (Lost, Plant 2 and older than 120 days left out)
  assert.deepEqual(r.enq.map(x => x.d.no + " " + x.p), ["1012 SGT 607 CORE PLATE", "1011 270968 CAVITY PLATE"]);
  // the inward line takes the quote's work content until it is typed in the plan
  const row = { c: J[0], l: J[0].lines[0], jp: {} };
  assert.deepEqual(r.work(row), { s: 4204 });
  assert.deepEqual(r.work({ c: J[0], l: J[0].lines[0], jp: { w: { s: 10 } } }), { s: 10 });
}
assert.ok(app.includes('${tb("enq","📨 RFQ",eqn)}') && app.includes('${tb("sent","🚚 Dispatched",sn)}'));
assert.ok(app.includes('const jwpEd=()=>!!me&&(isRole("Admin","Director")||jwpHod()||(p2Sales()&&(userPlant()===JWP_PL||!userPlant())));'));
assert.ok(app.includes("function jwpShiftDoc(d,k){") && app.includes('data-jwpprint="1"'));
assert.ok(app.includes("+l.rate||jwpBillRate(c,i)||jwRateFor(c.cust,l.process)")); // Send & bill takes the plan's value per piece
console.log("jwplan enquiry ok");
// Machine load (owner 2026-12-22 picked "Yes, like the mockup"): job work + Plant 2 steps on the gun drills at the queue's times, split by day and shift
{
  const fn = n => { const a = app.indexOf("function " + n + "("); let d = 0, i = app.indexOf("{", a); for (; i < app.length; i++) { if (app[i] === "{") d++; else if (app[i] === "}" && !--d) break } return app.slice(a, i + 1) };
  const src3 = fn("jwpLoadAdd");
  const run3 = (Q, days, SH) => new Function("Q", "days", "SH", `const jwpH=()=>20,jwpSee=()=>true,jwLbl=c=>"JW-"+c.no,jwpPr=jp=>+jp.pr||3,pplPri=()=>3,pplAlOk=()=>true,jwpMacs=()=>[{code:"M01"},{code:"M02"}],pplMacN=m=>m.code;
    ${src3};const by=new Map();jwpLoadAdd({Q,S:new Set()},days,by,SH);return by`)(Q, days, SH);
  const t0 = new Date("2026-12-22T08:00:00").getTime(), hr = 24 / 20 * 36e5;
  const r = { c: { no: 7, cust: "ACME" }, i: 0, l: { desc: "CORE PLATE\nSTRAIGHT HOLES : 400 MM" }, jp: { pr: 2 } };
  const x = { p: { id: "ZT2400" }, s: { id: "s1", plate: "CAVITY", op: "Gun drilling", ps: "2026-12-23" } };
  const Q = { by: new Map([["M01", [{ r, s: t0, e: t0 + 20 * hr, hrs: 20 }, { x, s: t0 + 20 * hr, e: t0 + 25 * hr, hrs: 5 }]]]) };
  const SH = [["Day", "08:00", "20:00"], ["Night", "20:00", "08:00"]];
  const by = run3(Q, ["2026-12-22", "2026-12-23"], SH), o = by.get("M01");
  assert.deepEqual(o.h.map(h => Math.round(h * 10) / 10), [20, 5]); // 20 work hours = 24 clock hours; then 5 h of the Plant 2 step
  const J = o.j[0];
  assert.deepEqual(J.map(j => [j.jw || j.p, j.sh, Math.round(j.h * 10) / 10]), [["7|0", "Day", 10], ["7|0", "Night", 10]]);
  assert.equal(J[0].p, "ACME"); assert.equal(J[0].plate, "CORE PLATE"); assert.equal(J[0].op, "JW-7"); // Plant 1 jobs go by customer + job name (owner 2026-12-22) assert.equal(J[0].pr, 2);
  assert.deepEqual(o.j[1].map(j => [j.p, j.sid, j.sh, j.jw || ""]), [["ZT2400", "s1", "Day", ""]]);
  assert.ok(by.has("M02")); // every gun drill gets a row, free or not
}
assert.ok(app.includes("if(JW&&!s.done&&JW.S.has(s))return;") && app.includes("if(JW)jwpLoadAdd(JW,days,by,SH);")); // Plant 2 steps from the queue, not twice
assert.ok(app.includes("pplLoad(pplWk,7,false,1)") && app.includes("pplLoad(pplMo,n,false,1)") && app.includes("pplLoad(d,1,false,1)"));
assert.ok(app.includes('if(pid==="§JW"){jwpMoveWin(') && app.includes('data-jwpml="${esc(j.jw)}"'));
console.log("jwplan machine load ok");
// search + filters on every Plant 1 list, newest first (owner 2026-12-22)
assert.ok(app.includes('const JWP_FT={enq:"",dat:"",data:"gp",prog:"gp",plan:"gp",pl:"mogp",mac:"mop",done:"mo",sent:""};'));
// owner 2026-12-30 "remove this, make by default newest first": no Promised filter, no order switch
assert.ok(!app.includes('sel("d","Promised"') && !app.includes("data-jwpso") && !app.includes("jwpSo") && app.includes("(G[jwpV]||[]).slice().sort(nwd)"));
assert.ok(app.includes("function jwpFit(r,q,st,t){") && app.includes("${jwpStarBar()}${jwpFlHTML(R,EQ,MS)}${jwpSetHTML(MS)}${body}") && app.includes("jwpMacHTML(Q,MS,ED,q,t)") && app.includes("jwpEnqHTML(pplQ,ph,jwpFl.c,jwpV===\"dat\")"));
assert.ok(app.includes('let jwpFl={c:"",m:"",o:"",g:"",p:""};') && app.includes("G.done.slice().sort((a,b)=>String(b.jp.done).localeCompare(String(a.jp.done))||nwd(a,b))"));
assert.ok(app.includes('id="ppl-mlq"') && app.includes("function pplMLDim(B){"));
{
  const fn = n => { const a = app.indexOf("function " + n + "("); let d = 0, i = app.indexOf("{", a); for (; i < app.length; i++) { if (app[i] === "{") d++; else if (app[i] === "}" && !--d) break } return app.slice(a, i + 1) };
  const fit = new Function("V", "Fl", `const key=s=>String(s??"").toUpperCase().replace(/\\s+/g," ").trim(),jwLbl=c=>"JW-"+c.no,jwpPr=jp=>+jp.pr||3,pplAdd=(iso,n)=>{const d=new Date(iso+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
    const JWP_FT={data:"cgpd",pl:"cmogpd"};let jwpV=V,jwpFl=Fl;${fn("jwpFit")};return jwpFit`);
  const r = { c: { no: 5, cust: "ACME" }, i: 0, l: { desc: "CORE" }, jp: { mac: "M01", who: "RAM", cam: "SNEHAL", pr: 2, due: "2026-12-25" } };
  const F0 = { c: "", m: "", o: "", g: "", p: "", d: "" };
  assert.equal(fit("pl", F0)(r, "ACM", "Planned", "2026-12-22"), true);
  assert.equal(fit("pl", F0)(r, "XYZ", "Planned", "2026-12-22"), false);
  assert.equal(fit("pl", { ...F0, m: "M02" })(r, "", "Planned", "2026-12-22"), false);
  assert.equal(fit("data", { ...F0, m: "M02" })(r, "", "Planned", "2026-12-22"), true); // no machine filter on this tab
  assert.equal(fit("pl", { ...F0, d: "7" })(r, "", "Planned", "2026-12-22"), true);
  assert.equal(fit("pl", { ...F0, d: "late" })(r, "", "Planned", "2026-12-22"), false);
  assert.equal(fit("pl", { ...F0, p: "2", g: "SNEHAL", o: "RAM", c: "ACME" })(r, "", "", "2026-12-22"), true);
}
console.log("jwplan filters ok");

// Dispatched (owner 2026-12-28): sent back on a challan with no invoice = Dispatched · invoicing pending; billed = Dispatched; own plant never billed
{
  const src4 = app.slice(app.indexOf("const jwpBilledQ="), app.indexOf("/* Enquiry stage (owner 2026-12-22"));
  const f = new Function("jwins", "billed", `let DGEN=1;const JWP_PL="P1",today=()=>"2026-12-28",fmt0=n=>String(n),jwBill=(c,i)=>(billed[c.no]||[])[i]||0,jwInternal=c=>c.cust==="ZOOM TECH";${src4};return{rows:jwpSentRows(),st:jwpSentSt}`);
  const J = [
    { no: "Z/1", plant: "P1", date: "2026-12-01", cust: "A", lines: [{ desc: "CORE", qty: 2 }, { desc: "CAVITY", qty: 1 }], outs: [{ date: "2026-12-10", qty: [2, 0], sdc: "DC/5" }] },
    { no: "Z/2", plant: "P1", date: "2026-12-02", cust: "B", lines: [{ desc: "PLATE", qty: 3 }], outs: [{ date: "2026-12-12", qty: [3] }] },
    { no: "Z/3", plant: "P1", date: "2026-12-03", cust: "ZOOM TECH", lines: [{ desc: "P2 PART", qty: 1 }], outs: [{ date: "2026-12-11", qty: [1] }] },
    { no: "Z/4", plant: "P2", date: "2026-12-03", cust: "C", lines: [{ desc: "OTHER PLANT", qty: 1 }], outs: [{ date: "2026-12-11", qty: [1] }] },
  ];
  const o = f(J, { "Z/2": [3] });
  assert.deepEqual(o.rows.map(x => [x.l.desc, o.st(x)[0]]), [["PLATE", "Dispatched"], ["P2 PART", "Dispatched"], ["CORE", "Dispatched · invoicing pending"]]);
  assert.equal(o.rows[2].un, 2); assert.ok(o.rows[2].sdc);
}
// Program ready asks the programmer (owner 2026-12-28), last name used first
assert.ok(app.includes('if(a==="prog"&&!F.cam){jwpProgAsk(F.l.desc||"",jp.cam||jwpCamLast())'));
console.log("jwplan status ok");

// data received before quotation and material (owner 2026-12-28): the RFQ's data date carries to the inward line of the same customer + part
{
  globalThis.__D = [{ no: 1200, plant: "P1", stage: "Enquiry", date: "2026-12-20", cust: "A", jwData: "2026-12-19", jwDataAt: "2026-12-19T10:30", lines: [{ desc: "SHAFT", qty: 1 }] },
    { no: 1201, plant: "P1", stage: "Enquiry", date: "2026-12-20", cust: "B", jwData: "2026-12-18", lines: [{ desc: "CORE", qty: 1 }] }];
  const J = [{ no: "Z/9", plant: "P1", date: "2026-12-21", cust: "A", lines: [{ desc: "SHAFT", qty: 1 }, { desc: "OTHER", qty: 1 }] },
    { no: "Z/10", plant: "P1", date: "2026-12-21", cust: "B", lines: [{ desc: "CORE", qty: 1, jp: { data: "2026-12-21" } }] }];
  const o = run(J, macs, [], {});
  assert.deepEqual(o.rows.map(x => [x.l.desc, x.jp.data || "", o.stage(x.jp)]), [["SHAFT", "2026-12-19", "prog"], ["OTHER", "", "data"], ["CORE", "2026-12-21", "prog"]]);
  assert.equal(J[0].lines[0].jp, undefined); // worked out, nothing saved on the inward
  delete globalThis.__D;
}
// owner 2026-12-29: a new data-received job is not hidden by (and does not mark) OLDER inwards of the same customer with a similar part name
{
  globalThis.__D = [{ no: 1022, plant: "P1", stage: "Enquiry", date: "2026-12-22", cust: "DIVINE", jwData: "2026-12-22", lines: [{ desc: "CAVITY PLATE", qty: 1 }] }];
  const J = [{ no: "Z/1979", plant: "P1", date: "2026-12-10", cust: "DIVINE", lines: [{ desc: "DT-26138 CAVITY PLATE", qty: 1 }] }];
  const o = run(J, macs, [], {});
  assert.deepEqual(o.enq().map(x => x.d.no), [1022]);
  assert.equal(o.rows[0].jp.data || "", "");
  J.push({ no: "Z/2200", plant: "P1", date: "2026-12-22", cust: "DIVINE", lines: [{ desc: "CAVITY PLATE", qty: 1 }] });
  const o2 = run(J, macs, [], {});
  assert.deepEqual(o2.enq().map(x => x.d.no), []);
  assert.deepEqual(o2.rows.map(x => [x.c.no, x.jp.data || ""]).sort(), [["Z/1979", ""], ["Z/2200", "2026-12-22"]]);
  delete globalThis.__D;
}
assert.ok(app.includes('${tb("dat","📂 Data received",eqd)}') && app.includes("function jwpDataNew(){") && app.includes('list="custnames"') && app.includes('type="datetime-local" data-jdn="at"'));
assert.ok(app.includes("L=jwpEnq().filter(x=>!!x.d.jwData===!!dat&&"));
console.log("jwplan data received ok");
// programmer pick list (owner 2026-12-28 "names to be displayed here are RAJA, snehal, abhijith, Zubair, Tushar"), changeable in M.jwpCams
{
  const a = app.indexOf("const JWP_CAMS="), b = app.indexOf("function jwpProgAsk(");
  const f = new Function("emps", "M", `const JWP_PL="P1",today=()=>"2026-12-28",key=x=>String(x||"").toUpperCase().replace(/[^A-Z0-9]+/g," ").trim(),pplW1=s=>key(String(s).split(" ")[0]),idx=(n,a,b)=>b(a),isRole=()=>false,jwpHod=()=>false;${app.slice(a, b)};return jwpCamNames()`);
  const E = [{ name: "Snehal Hirawale", plant: "P1" }, { name: "Abhijit Mundokar", plant: "P1" }, { name: "Zubair", plant: "P1" }, { name: "Tushar Methe", plant: "P1" }, { name: "Tushar Bhoyar", plant: "P1", status: "Left" }, { name: "Sanket Sakharkar", plant: "P1" }];
  assert.deepEqual(f(E, {}), ["RAJA N", "Snehal Hirawale", "Abhijit Mundokar", "Zubair", "Tushar Methe"]);
  assert.deepEqual(f(E, { jwpCams: ["Snehal", "Sanket"] }), ["Snehal Hirawale", "Sanket Sakharkar"]); // a first name alone takes the one Plant 1 employee of that name
  assert.ok(app.includes("M.jwpCams=L;saveM();"));
  console.log("jwplan programmers ok");
}
// Raja 2026-12-29: operator filled in when a machine is picked (weekly operator plan / usual operator, else the last operator on that machine)
{
  const a = app.indexOf("function jwpOpFor("), b = app.indexOf("\n", app.indexOf("return b?b.n:\"\"}", a));
  const f = (jwins, ops) => new Function("jwins", "ops", `const JWP_PL="P1",today=()=>"2026-12-29",key=x=>String(x||"").toUpperCase().trim(),jwpShifts=()=>[["Day","08:00","20:00"],["Night","20:00","08:00"]],
    jwpQueue=()=>({at:new Map()}),jwpRows=()=>[],jwpIso=t=>new Date(t).toISOString().slice(0,10),pplAdd=(d,n)=>d,pplShOps=()=>new Map([["M1",[[{n:ops[0]},{n:ops[1]}]]]]);${app.slice(a, b)};return jwpOpFor({},"M1")`)(jwins, ops);
  const J = [{ plant: "P1", lines: [{ jp: { mac: "M1", who: "Zubair", st: "2026-12-20T09:00" } }, { jp: { mac: "M1", who: "Tushar", st: "2026-12-22T09:00" } }, { jp: { mac: "M2", who: "X", st: "2026-12-28T09:00" } }] }];
  assert.equal(f(J, ["", ""]), "Tushar");              // nobody in the weekly plan: last operator on that machine
  const n = f(J, ["Day op", "Night op"]); assert.ok(n === "Day op" || n === "Night op"); // the plan's operator of the shift wins
  assert.ok(app.includes('if(f==="mac"){const w0=jp.who||"",n=val?jwpReOp(F,1):""'));
  assert.ok(app.includes('data-jwpa="${a}"') && app.includes('else if(a==="unprog"){delete jp.prog;'));
  console.log("jwplan operator ok");
}

// customer pick list shows above every pop-up (owner 2026-12-29: the list opened behind the Data received pop-up)
{ const z = app.match(/\.acbox\{position:fixed;z-index:(\d+)/), all = [...app.matchAll(/z-index:(\d+)/g)].map(m => +m[1]);
  assert.ok(z && +z[1] > Math.max(...all.filter(n => n !== +z[1])), "acbox z-index must be the highest"); }

// owner 2026-12-30 "REMOVE THIS": the count chip row above the stage tabs is gone; the tabs keep their counts
assert.ok(!app.includes("jwpkc") && !app.includes("JWP_KC") && !app.includes("RFQ, no material yet\""));
console.log("jwplan count chips removed ok");
// owner 2026-12-29: the inward line is connected to its waiting job (l.rfq / l.rfqI); a saved link wins over the part-name match
{
  globalThis.__D = [{ no: 1022, plant: "P1", stage: "Enquiry", date: "2026-12-22", cust: "DIVINE", jwData: "2026-12-21", jwDue: "2027-01-05", lines: [{ desc: "CAVITY PLATE", qty: 2 }] },
    { no: 1030, plant: "P1", stage: "Enquiry", date: "2026-12-20", cust: "DIVINE", jwData: "2026-12-20", lines: [{ desc: "CORE PLATE", qty: 1 }] }];
  const J = [{ no: "Z/1", plant: "P1", date: "2026-12-22", cust: "DIVINE", lines: [{ desc: "DT-777 CAV", qty: 1, rfq: "1022", rfqI: 0 }, { desc: "CORE PLATE", qty: 1, rfq: "-" }] }];
  const o = run(J, macs, [], {});
  assert.deepEqual(o.enq().map(x => x.d.no), [1030]);                       // linked job left Data received; "-" line does not take CORE PLATE by name
  assert.deepEqual(o.rows.map(x => [x.l.desc, x.jp.data || "", x.jp.due || "", o.stage(x.jp)]), [["DT-777 CAV", "2026-12-21", "2027-01-05", "prog"], ["CORE PLATE", "", "", "data"]]);
  delete globalThis.__D;
}
assert.ok(app.includes('<div id="jw-wait">${jwWaitHTML(c)}</div>') && app.includes("function jwLinkAdd(c,k)") && app.includes('data-jwplk="${id(r)}"') && app.includes("function jwpLinkAsk(v)"));
console.log("jwplan inward link ok");
// owner 2026-12-30 "make them look like tabs": stage strip uses the outlined .htabs look, one row (no wrap), icons hidden below 1700 px so all 9 fit
assert.ok(app.includes('const tabs=`<div class="htabs jwpht" role="tablist" aria-label="Job stage">') && app.includes('aria-selected="${jwpV===k}"') && !app.includes(".dseg.jwptabs"));
console.log("jwplan stage tabs ok");

{ /* owner 2026-12-30: work content only in the pop-up */
  const h = app.slice(app.indexOf("function jwpHTML("), app.indexOf("function jwpSentHTML("));
  const k = h.indexOf("const wk=r=>"), wk = h.slice(k, h.indexOf("\n", k));
  assert.ok(k > 0 && !/jwpHm|per piece|mm long/.test(wk), "row has no work text / estimate");
  assert.match(wk, /data-jwpw=/);
  assert.match(h, /Estimated time: <b>/);
  assert.match(app, /const wk=\(\)=>"";/);
  console.log("jwplan work content only in pop-up ok");
}
// owner 2026-12-30 "remove this": no heading line above the job work plan tabs, search box in the filter row
assert.ok(!app.includes("🔧 Job work plan · ") && app.includes('<div class="panel stack">${tabs}') && /function jwpFlHTML[\s\S]{0,1200}<input id="ppl-q"/.test(app));
console.log("jwplan no heading ok");
// owner 2026-12-30 "remove this": no By machine tab; print + settings in the ⚙ pop-up; an old "mac" view lands on Planned · running
assert.ok(!app.includes('tb("mac","By machine")') && app.includes('function jwpHTML(){if(jwpV==="mac")jwpV="pl";') && app.includes('data-jwpset="1"'));
{ const f = app.slice(app.indexOf("function jwpSetHTML("), app.indexOf("function jwpMacHTML("));
  assert.ok(!f.includes('data-jwpprint')); for (const k of ['id="jwp-h"', 'data-jwpr="', 'data-jwpmax="', 'jwpwx']) assert.ok(f.includes(k), k); }
console.log("jwplan by machine tab removed ok");
// owner 2026-12-31 "make it double line and keep in single row": name line + count line, 8 columns on PC
assert.ok(app.includes('class="jwpt2"') && app.includes(".htabs.jwpht{display:grid;grid-template-columns:repeat(8,minmax(0,1fr))"));
console.log("jwplan two-line tabs ok");
// owner 2026-12-31 "it is taking by default this text in filter, search and filter to blank"
assert.ok(app.includes('jwpOpen=b.dataset.jwpml;pplQ="";renderPpl()') && !app.includes("pplQ=jwLbl(F.c)") && app.includes('if(v==="ppl"&&curV()!=="ppl")pplFresh();') && app.includes("if(pplTab!==tb.dataset.pplt)pplFresh();"));
console.log("jwplan search blank ok");

// owner 2027-01-01: a job moved to another gun drill takes that machine's operator; hold = yellow; Undo / Ctrl+Z of plan changes
{ assert.ok(app.includes("function jwpReOp(F,mc)") && app.includes("const n=jwpOpFor(F,jp.mac)"));
  assert.ok(/function jwpMoveTo[\s\S]{0,600}jwpReOp\(F,mc\)/.test(app), "move window / drag re-picks the operator");
  assert.ok(app.includes("jwpReOp({c:A.r.c,i:A.r.i,l:A.r.l},mcA)"), "drag in order onto another machine re-picks");
  assert.ok(app.includes("on=pplGunReOp(p,s)"), "Plant 2 step moved on a Plant 1 gun drill re-picks");
  assert.ok(app.includes('${it.run&&jp.ph?" hold":""}') && app.includes('.p1bc.run.hold{background:rgb(250,204,21)'), "hold card yellow");
  assert.ok(app.includes('hold?["ON HOLD","run hold"]'), "machine heading on hold");
  for (const f of ["function jwpSet(", "function jwpMoveTo(", "function jwpOrd(", "function pplHodMove("]) { const i = app.indexOf(f); assert.ok(app.slice(i, i + 900).includes("jwuMark("), f + " keeps an undo picture") }
  assert.ok(app.includes("function jwuUndo()") && app.includes("data-jwundo"));
  console.log("jwplan operator follows machine + hold yellow + undo ok");
}
