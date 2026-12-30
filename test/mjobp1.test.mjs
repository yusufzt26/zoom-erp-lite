// node test/mjobp1.test.mjs : MY ZT "My machine jobs" for the Plant 1 gun drill operators (owner 2026-12-28 "like what is shown to plant 2 vmc
// operator on my zt app for there planned jobs, can we show in plant 1"): the ERP copy for Plant 1 (opj "plan-P1") carries the Job work plan queue
// (Plant 1 job work + Plant 2 gun drilling steps), each job under the operator picked on it; Start / Done in MY ZT move the job's own status.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mjobPick, mjobState, jwSid, jwStep } from "../netlify/ess.mjs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
const ess = readFileSync(new URL("../netlify/ess.mjs", import.meta.url), "utf8");
const grab = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i + 1); assert.ok(i > 0 && j > i, a); return app.slice(i, j); };
const build = grab("function opjBuild(", "function opjRun("), fill = grab("function pplFillSlots(", "const PPL_PC=");

const G1 = "ZONJET-10-1008 (M02)", SH = [["Day", "08:00", "20:00"], ["Night", "20:00", "08:00"]];
const E = [{ id: "e1", name: "Shibaja Mustafa", plant: "P1" }, { id: "e2", name: "Akash Revanshette", plant: "P1" }, { id: "e3", name: "Zubair", plant: "P1" },
  { id: "e9", name: "Manish Kumar Singh", plant: "P2" }];
// what pplLoad(..., jw) gives for the gun drill on day 0: two job work jobs with operators, one without, one Plant 2 step named with a Plant 2 person
const J0 = [{ p: "SK ENGINEERING", plate: "PDC FH INSERT", op: "Z/2251/26-27", h: 6, sid: "jw", jw: "Z/2251/26-27|0", st: "2026-12-28T08:13:58Z", sh: "Day", who: "Shibaja Mustafa", ord: 0 },
  { p: "VEDHA TOOLING", plate: "MANIFOLD PLATE", op: "Z/2229/26-27", h: 3, sid: "jw", jw: "Z/2229/26-27|1", sh: "Day", who: "Akash Revanshette", ord: 1, prog: true },
  { p: "ICONIC MOULDS", plate: "CORE PLATE", op: "Z/2241/26-27", h: 2, sid: "jw", jw: "Z/2241/26-27|0", sh: "Day", who: "", ord: 2 },
  { p: "ZT2424", plate: "Core", op: "Gun drilling", h: 5, sid: "s1", sh: "Night", who: "Manish Kumar Singh", ord: 3 }];
const run = (pl, shiftOp) => new Function("E", "J0", "G1", "SH", "shiftOp", "pl0", `let curPlant="",loadArgs=null;const JWP_PL="P1",jwpOn=()=>curPlant==="P1",
  withPlant=(id,fn)=>{const k=curPlant;curPlant=id;try{return fn()}finally{curPlant=k}},key=x=>String(x||"").toUpperCase().replace(/[^A-Z0-9]+/g," ").trim(),
  today=()=>"2026-12-28",jwpBoardOpj=()=>[],pplAdd=(iso,n)=>{const d=new Date(iso+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)},pplWdAdd=(d,n)=>pplAdd(d,n),
  pplSet=()=>({shifts:SH}),pplOffK=()=>({w:-1,h:new Set()}),pplIsOff=()=>false,pplEmpBy=()=>({}),pplAal=()=>({}),pplAalOn=()=>false,pplMacFind=()=>[{type:"Gun drilling"}],
  pplShH=sh=>{const m=x=>{const[a,b]=String(x).split(":").map(Number);return a*60+b};let d=m(sh[2])-m(sh[1]);if(d<=0)d+=1440;return d/60},
  pplWho=(n,pl)=>{const e=E.find(x=>key(x.name)===key(n));return e?{k:"ok",e}:{k:"none"}},pplLinks=()=>({L:new Map()}),plans=[];
  const pplLoad=(d0,n,dn,jw)=>{loadArgs=[d0,n,dn,jw];const by=new Map();by.set(G1,{h:[16,0,0,0,0,0],j:[J0.map(j=>({...j})),[],[],[],[],[]]});return{days:[...Array(n)].map((_,i)=>pplAdd(d0,i)),by}},
  pplShOps=(days,ml)=>new Map(ml.map(m=>[m,days.map(()=>SH.map((s,k)=>({n:shiftOp[k]||""})))]));
  ${fill};${build};const o=opjBuild(pl0);return{o,loadArgs}`)(E, J0, G1, SH, shiftOp || [], pl);

// Plant 1: the load is asked with the job work queue, every job goes to its picked operator, the shift operator keeps the rest
let { o, loadArgs } = run("P1", ["Zubair", ""]);
assert.equal(loadArgs[3], 1, "Plant 1 copy is built from the Job work plan queue");
assert.equal(o.id, "plan-P1");
const D = o.d["2026-12-27"]; // yesterday is day 0 of the load
const by = n => D.filter(L => L.n === n);
assert.deepEqual(by("Shibaja Mustafa").map(L => [L.mac, L.k, L.eid, L.J.map(j => j.sid)]), [[G1, 0, "e1", ["jw|Z/2251/26-27|0"]]]);
assert.deepEqual(by("Akash Revanshette")[0].J.map(j => [j.sid, j.jw, j.al, j.prog]), [["jw|Z/2229/26-27|1", 1, 1, 1]], "job work: allotted by the machine pick, flagged jw");
// the job with no operator picked and the Plant 2 step named with a Plant 2 person go to the machine's shift operator
const z = by("Zubair");
assert.equal(z.length, 1); assert.equal(z[0].k, 0); assert.deepEqual(z[0].J.map(j => j.sid), ["jw|Z/2241/26-27|0"]);
assert.ok(!D.some(L => L.n === "Manish Kumar Singh"), "a Plant 2 person never gets a Plant 1 machine slot");
// the Plant 2 step runs into the night shift where nobody is on the machine: it shows to nobody (said in the hand-over)
assert.ok(!D.some(L => L.k === 1));
assert.equal(D.length, 3, "one slot per operator on the machine in the shift");

// Plant 2 copy: the old way (no job work queue, shift operator per machine only)
({ o, loadArgs } = run("P2", ["Zubair", "Zubair"]));
assert.ok(!loadArgs[3], "Plant 2 copy is not built from the job work queue");
assert.ok(o.d["2026-12-27"].every(L => L.n === "Zubair"));
assert.ok(o.d["2026-12-27"].flatMap(L => L.J).every(j => !j.al), "nothing is auto-allotted on Plant 2");

// MY ZT pick on the server: a gun drill is not a VMC, so the job opens from the shift start (or a punch-in), only to its own operator
const rec = run("P1", ["Zubair", ""]).o, me = { id: "e2", name: "Akash Revanshette" };
let r = mjobPick(rec, me, "2026-12-27", 9 * 60, () => "", () => null);
assert.equal(r.vis.length, 1); assert.equal(r.vis[0].J[0].sid, "jw|Z/2229/26-27|1"); assert.deepEqual(r.lock, []);
r = mjobPick(rec, me, "2026-12-27", 7 * 60, () => "", () => null); assert.equal(r.vis.length, 0); assert.equal(r.next.s, "08:00");

// state from the job work line: Start = Running, Done = done; an operator's Done that the HOD took back no longer counts
assert.deepEqual(jwSid("jw|Z/2229/26-27|1"), { no: "Z/2229/26-27", i: 1 }); assert.equal(jwSid("s1"), null);
assert.equal(mjobState(jwStep({}), null), "");
assert.equal(mjobState(jwStep({ st: "2026-12-28T08:13:58Z" }), null), "run");
assert.equal(mjobState(jwStep({ st: "x", done: "2026-12-28T10:00:00Z" }), null), "done");
assert.equal(mjobState(jwStep({ st: "x" }), { dn: { at: "T1" } }), "said", "operator's Done not copied yet");
assert.equal(mjobState(jwStep({ st: "x", opDn: "T1" }), { st: { at: "x" }, dn: { at: "T1" } }), "run", "HOD ↺ took the Done back");
assert.ok(/coll='jwins'/.test(ess) && /SM\.set\(`jw\|\$\{c\.no\}\|\$\{i\}`, jwStep\(jp\)\)/.test(ess), "mjobFor reads the job work lines for jw jobs");
assert.ok(!/act === "hold" && jwSid\(sid\)/.test(ess), "hold works for job work jobs too (owner 2026-12-28)");
assert.deepEqual(jwStep({ st: "x", ph: { at: "H1", why: "drill broke" } }).ph, { at: "H1", why: "drill broke" });
assert.equal(mjobState(jwStep({ st: "x", ph: { at: "H1" } }), null), "run", "on hold is still a started job");

// the ERP copies Start / Done onto the job work line (opjApplyJw), once
const apply = grab("function opjApplyJw(", "function opjApply(");
const jw = [{ no: "Z/2229/26-27", lines: [{ desc: "A", jp: {} }, { desc: "B", jp: {} }] }], phEnd = grab("const jwpPhEnd=", "const jwpLog=");
const A = new Function("jwins", "ok", `const today=()=>"2026-12-28";${phEnd};const jwpFind=v=>{const[no,i]=String(v).split("|");const c=jwins.find(x=>x.no===no),l=c&&c.lines[+i];return l?{c,l,i:+i}:null},jwpEd=()=>ok;${apply};return opjApplyJw`);
let cj = { v: 0 }; A(jw, true)({ sid: "jw|Z/2229/26-27|1", n: "Akash Revanshette", st: { at: "2026-12-28T10:00:00Z" } }, cj);
assert.equal(jw[0].lines[1].jp.st, "2026-12-28T10:00:00Z"); assert.equal(cj.v, 1); assert.ok(!jw[0].lines[0].jp.st);
cj = { v: 0 }; A(jw, true)({ sid: "jw|Z/2229/26-27|1", n: "Akash Revanshette", st: { at: "2026-12-28T10:00:00Z" }, dn: { at: "2026-12-28T12:00:00Z", act: "2" } }, cj);
const jp = jw[0].lines[1].jp; assert.equal(jp.done, "2026-12-28T12:00:00Z"); assert.equal(jp.doneBy, "Akash Revanshette (MY ZT)"); assert.equal(jp.act, 2); assert.equal(jp.log.length, 2);
delete jp.done; cj = { v: 0 }; A(jw, true)({ sid: "jw|Z/2229/26-27|1", n: "Akash Revanshette", st: { at: "x" }, dn: { at: "2026-12-28T12:00:00Z" } }, cj);
assert.ok(!jp.done && cj.v === 0, "a Done taken back in the ERP is not put back");
cj = { v: 0 }; A([{ no: "Z/1", lines: [{ jp: {} }] }], false)({ sid: "jw|Z/1|0", st: { at: "y" } }, cj); assert.equal(cj.v, 0, "only people who may change the Job work plan copy it");

// who keeps the Plant 1 copy: the planner/HODs as before, plus the Plant 1 gun drill people; a job work change starts a new copy
assert.ok(/const opjPls=\(\)=>\{if\(!me\)return\[\];if\(pplHodOk\(\)\)return okPlants\(me\);try\{return pplGunP1\(\)&&okPlants\(me\)\.includes\(JWP_PL\)\?\[JWP_PL\]:\[\]/.test(app));
assert.ok(/OPJ_K=new Set\(\[[^\]]*"jwins"/.test(app));
// MY ZT: Hold as for Plant 2, "Done · sent" for job work jobs
assert.ok(!my.includes(':j.jw?"":`<button class="btn grow" type="button" data-mjho=') && my.includes('j.jw&&j.st==="said"?["✓ Done · sent"'));

// operator's Hold / Start again from MY ZT onto the job work line
const jh = [{ no: "Z/9", lines: [{ desc: "H", jp: { st: "2026-12-28T04:00:00Z" } }] }], AH = A(jh, true), hp = jh[0].lines[0].jp;
cj = { v: 0 }; AH({ sid: "jw|Z/9|0", n: "Akash", st: { at: "S" }, ph: { at: "2026-12-28T06:00:00Z", d: "2026-12-28", why: "drill broke" } }, cj);
assert.equal(hp.ph.why, "drill broke"); assert.equal(hp.ph.by, "Akash (MY ZT)"); assert.equal(cj.v, 1);
cj = { v: 0 }; AH({ sid: "jw|Z/9|0", n: "Akash", st: { at: "S" }, ph: { at: "2026-12-28T06:00:00Z", why: "drill broke" }, re: { at: "2026-12-28T07:00:00Z" } }, cj);
assert.ok(!hp.ph); assert.equal(hp.phl.length, 1); assert.equal(hp.phl[0].why, "drill broke");
cj = { v: 0 }; AH({ sid: "jw|Z/9|0", n: "Akash", st: { at: "S" }, ph: { at: "2026-12-28T06:00:00Z", why: "drill broke" }, re: { at: "2026-12-28T07:00:00Z" } }, cj);
assert.ok(!hp.ph && cj.v === 0, "an ended hold is not put back");
// Job work plan: ⏸ Hold / ▶ Start again buttons and the On hold status
assert.ok(app.includes('b("re","▶ Start again")') && app.includes('b("hold","⏸ Hold")') && app.includes('return["On hold · "+(jp.ph.why||"")+pd'));

// HALF-DONE JOB TO THE NEXT SHIFT: a running job spilling into the night goes to the night operator of the machine
const JX = [{ p: "C1", plate: "CAVITY", op: "Z/7", h: 11, sid: "jw", jw: "Z/7|0", st: "2026-12-27T05:00:00Z", sh: "Day", who: "Akash Revanshette", ord: 0 },
  { p: "C1", plate: "CAVITY", op: "Z/7", h: 3, sid: "jw", jw: "Z/7|0", st: "2026-12-27T05:00:00Z", sh: "Night", who: "Akash Revanshette", ord: 0 },
  { p: "C2", plate: "CORE", op: "Z/8", h: 5, sid: "jw", jw: "Z/8|0", sh: "Night", who: "Zubair", ord: 1 }];
const runX = (J, ops) => new Function("E", "J0", "G1", "SH", "shiftOp", "pl0", `let curPlant="";const JWP_PL="P1",jwpOn=()=>curPlant==="P1",
  withPlant=(id,fn)=>{const k=curPlant;curPlant=id;try{return fn()}finally{curPlant=k}},key=x=>String(x||"").toUpperCase().replace(/[^A-Z0-9]+/g," ").trim(),
  today=()=>"2026-12-28",jwpBoardOpj=()=>[],pplAdd=(iso,n)=>{const d=new Date(iso+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)},pplWdAdd=(d,n)=>pplAdd(d,n),
  pplSet=()=>({shifts:SH}),pplOffK=()=>({w:-1,h:new Set()}),pplIsOff=()=>false,pplEmpBy=()=>({}),pplAal=()=>({}),pplAalOn=()=>false,pplMacFind=()=>[{type:"Gun drilling"}],
  pplShH=sh=>{const m=x=>{const[a,b]=String(x).split(":").map(Number);return a*60+b};let d=m(sh[2])-m(sh[1]);if(d<=0)d+=1440;return d/60},
  pplWho=(n,pl)=>{const e=E.find(x=>key(x.name)===key(n));return e?{k:"ok",e}:{k:"none"}},pplLinks=()=>({L:new Map()}),plans=[];
  const pplLoad=(d0,n)=>{const by=new Map();by.set(G1,{j:[J0.map(j=>({...j})),[],[],[],[],[]]});return{days:[...Array(n)].map((_,i)=>pplAdd(d0,i)),by}},
  pplShOps=(days,ml)=>new Map(ml.map(m=>[m,days.map(()=>SH.map((s,k)=>({n:shiftOp[k]||""})))]));
  ${fill};${build};return opjBuild(pl0)`)(E, J, G1, SH, ops || [], "P1").d["2026-12-27"];
let X = runX(JX);
assert.deepEqual(X.filter(L => L.k === 0).map(L => [L.n, L.J.map(j => j.sid)]), [["Akash Revanshette", ["jw|Z/7|0"]]], "day: its own operator");
const nt = X.filter(L => L.k === 1);
assert.deepEqual(nt.map(L => [L.n, L.J.map(j => [j.sid, j.kept || 0, j.by || ""])]), [["Zubair", [["jw|Z/7|0", 1, "Akash Revanshette"], ["jw|Z/8|0", 0, ""]]]], "night: the half-done job passes to the night operator, started earlier by Akash");
// the weekly operator plan's night operator wins
X = runX(JX, ["", "Shibaja Mustafa"]); assert.deepEqual(X.filter(L => L.k === 1 && L.J.length).map(L => [L.n, L.J.map(j => j.sid)]), [["Shibaja Mustafa", ["jw|Z/7|0"]], ["Zubair", ["jw|Z/8|0"]]]);
// nobody named for the night: the job keeps running, nobody gets it (the Job work plan shows ⚠ no operator named)
X = runX(JX.slice(0, 2)); assert.ok(!X.some(L => L.k === 1));
assert.ok(app.includes("no operator named</div>`};"));
// Plant 1 Running now shows On hold and who has the job in MY ZT now
assert.ok(app.includes("x.ph?`<span class=\"chip ${late?\"pl-r\":\"pl-a\"}\"") && app.includes("📲 now ${esc(n.sh)}: ${esc(n.n)}"));
console.log("mjobp1 ok");
