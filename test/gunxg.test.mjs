// node test/gunxg.test.mjs : gun drilling of a Plant 2 plan is only given to Plant 1; Plant 1 people pick the gun drill and the time
// (owner 2026-12-28 "let planner only allocate job to plant 1, let machine and time be selected by plant1 people, do not allot machine by planer
// of plant 2 to plant 1"; "let raja, snehal and abhijith allot machines, drag and drop for changing machine, without reason")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => { const i = app.indexOf(a); assert.ok(i > 0, a); return app.slice(i, app.indexOf(b, i)) };
const src = cut('const PPL_GUN_PL="P1"', "\n/* CLEAN START FOR PLANT 1");
const run = (me, ed = false) => new Function("me", "ed", `let DGEN=1,curPlant="";const key=s=>String(s||"").toUpperCase().replace(/[^A-Z0-9]+/g," ").trim(),idx=(n,a,b)=>b(a),macs=[{name:"ZONJET (M01)",type:"Gun drilling",plant:"P1"},{name:"VMC 1",type:"VMC",plant:"P2"}],
  isRole=(...r)=>!!me&&r.includes(me.role),userPlant=()=>me&&me.plant||"",pplEd=()=>ed,pplK=s=>String(s||"").toLowerCase().replace(/[^a-z0-9]/g,""),
  pplDeptIs=(a,b)=>{const x=pplK(a),y=pplK(b);return!!x&&!!y&&(x===y||x.startsWith(y)||y.startsWith(x))},pplMacFind=n=>macs.filter(m=>m.name===n);
  ${src};return{xg:pplXG,p1:pplGunP1(),ok:pplXGok,gm:pplGunMac}`)(me, ed);

// live logins (2026-12-28): RAJA.N Department head / Sales / P1, SNEHAL Sales / Sales / P1, ABHIJIT Production / Sales / P1
for (const u of [{ role: "Department head", dept: "Sales", plant: "P1" }, { role: "Sales", dept: "Sales", plant: "P1" }, { role: "Production", dept: "Sales", plant: "P1" },
  { role: "Staff", dept: "GUN DRILLING", plant: "P1" }, { role: "Admin" }, { role: "Director" }]) assert.equal(run(u).p1, true, JSON.stringify(u));
// Plant 2 planner, Plant 2 HOD, Plant 2 Sales: no
for (const [u, ed] of [[{ role: "Planner", dept: "PPC", plant: "P2" }, true], [{ role: "Department head", dept: "VMC", plant: "P2" }, false], [{ role: "Sales", dept: "Sales", plant: "P2" }, false]])
  assert.equal(run(u, ed).p1, false, JSON.stringify(u));
const P2 = { plant: "P2" }, P1 = { plant: "P1" }, gd = { g: "op", op: "Gun drilling" }, vmc = { g: "op", op: "VMC roughing" };
const x = run({ role: "Planner", dept: "PPC", plant: "P2" }, true);
assert.equal(x.xg(P2, gd), true);
assert.equal(x.xg(P1, gd), false); // Plant 1's own plans as before
assert.equal(x.xg(P2, vmc), false);
assert.equal(x.xg(P2, { g: "pre", op: "Gun drilling" }), false);
assert.equal(x.ok(P2, gd), false); // Plant 2 planner may not pick the gun drill
assert.equal(x.ok(P2, vmc), true);
assert.equal(run({ role: "Sales", dept: "Sales", plant: "P1" }).ok(P2, gd), true);
assert.equal(x.gm("ZONJET (M01)"), true);
assert.equal(x.gm("VMC 1"), false);

// wiring
assert.ok(app.includes("if(pplBenchOp(s.op)||pplXG(p,s))return null;"), "auto machine never picks a gun drill for another plant's plan");
assert.ok(app.includes("${pplXGok(p,s)?`<span data-nocb><select data-sf=\"mac\""), "plan grid: Plant 1 picks");
assert.ok(app.includes('<select id="pps-mac"${ED&&pplXGok(p,s)?"":" disabled"}>'), "step window: Plant 1 picks");
assert.ok(app.includes("&&!s.out&&pplXGok(p,s)){s.mac=el.value;delete s.mA}"), "column machine box skips them");
assert.ok(app.includes('if(f==="mac"&&!pplXGok(p,s))'), "HOD machine edit");
assert.ok(app.includes("function pplHodMove(p,s,o){if(!pplXGok(p,s)"), "move / drag");
assert.ok(app.includes("const p2Pick=(s,p)=>pplXG(p,s)?pplGunP1():"), "From Plant 2 list: Plant 1 people only");
assert.ok(app.includes("if(s&&pplXG(p,s))return pplGunP1()}if(pplMlAll()||(pplGunP1()&&pplGunMac(j.mac)))return true;"), "Machine load drag rights");
assert.ok(app.includes("const pplMlOn=()=>pplMlAll()||pplMlDeps().length>0||pplGunP1();"));
assert.ok(app.includes("const pplMlMacOk=mac=>{if(pplMlAll()||(pplGunP1()&&pplGunMac(mac)))return true;"));
assert.ok(app.includes('<label class="f">Why (optional)<input id="dg-why"'), "no reason asked on drag");
assert.ok(app.includes("if(r.mac&&r.mac!==s.mac&&pplXGok(p,s))"), "hours Excel upload");

// From Plant 2 list: a gun drilling step with no machine is listed for Plant 1 to pick
{
  const s2 = cut("function p2Rows(){", "\n/* the tab:");
  const r = new Function("plans", `let DGEN=1,curPlant="P1";const PPL_GUN_PL="P1",today=()=>"2026-12-28",key=x=>String(x||"").toUpperCase().trim(),
    macs=[{name:"ZONJET (M01)",type:"Gun drilling",plant:"P1",dept:"GUN DRILLING"}],pplXG=(p,s)=>p.plant!=="P1"&&/GUN/i.test(s.op),
    pplSet=()=>({ops:[["VMC roughing"],["Gun drilling"]]}),pplLive=()=>plans,pplDspStep=()=>false,pplMacFind=n=>macs.filter(m=>m.name===n),p2Pri=()=>3;
    ${s2};return p2Rows()`)([{ id: "ZT1", plant: "P2", steps: [{ id: "a", g: "op", op: "VMC roughing", plate: "CORE", mac: "VMC 1" }, { id: "b", g: "op", op: "Gun drilling", plate: "CORE", mac: "" },
    { id: "c", g: "op", op: "Gun drilling", plate: "CAV", mac: "ZONJET (M01)" }, { id: "d", g: "op", op: "Gun drilling", plate: "TOP", done: "2026-12-01" }] }]);
  assert.deepEqual(r.map(x => [x.s.id, !!x.np, x.tp, x.md]), [["b", true, "P1", "GUN DRILLING"], ["c", false, "P1", "GUN DRILLING"]]);
  assert.equal(r[0].prev.id, "a");
}
assert.ok(app.includes('if(x.np)return s.gpr?["Plant 1 to pick machine","pl-a"]:["Program pending","pl-n"];'));
// clean start (owner 2026-12-28 "remove all preplanned machine ... keep machine board blank"): once per plan, waiting steps only, old machine kept
{
  const g = cut("const PPL_GCLR_D=", "\nsetTimeout(()=>{try{pplGunClear()}");
  const at = "2026-12-29T10:00:00Z";
  const run2 = (plans, who = "Admin") => new Function("plans", `const me={name:"A",role:"${who}"},PPL_GUN_PL="P1",isRole=(...r)=>r.includes(me.role),pplEd=()=>false,plantName=()=>"Talawade",
    pplXG=(p,s)=>p.plant!=="P1"&&s.g==="op"&&/GUN/i.test(s.op),pplLive=()=>plans.filter(p=>!p.shut),pplLog=(p,w)=>(p.log=p.log||[]).push(w);let saved=0,rq=0;const savePlans=()=>saved++,pplRequeue=()=>rq++;
    ${g};return{n:pplGunClear(),saved,rq}`)(plans);
  const st = () => [{ id: "a", g: "op", op: "Gun drilling", mac: "M01", mA: 1 }, { id: "b", g: "op", op: "Gun drilling", mac: "M02" }, { id: "c", g: "op", op: "Gun drilling", mac: "M03", st: "2026-12-20" },
    { id: "d", g: "op", op: "Gun drilling", mac: "M04", done: "2026-12-20" }, { id: "e", g: "op", op: "Gun drilling", mac: "M05", fixd: { d: "2026-12-30" } }, { id: "f", g: "op", op: "VMC roughing", mac: "VMC 1" },
    { id: "h", g: "op", op: "Gun drilling", mac: "M02" }];
  const P = [{ id: "Z1", plant: "P2", steps: st(), moves: [{ sid: "h", kind: "mac", at: "2026-12-29T09:00:00Z" }, { sid: "b", kind: "who", at: "2026-12-29T09:00:00Z" }] }, { id: "Z2", plant: "P1", steps: st() }, { id: "Z3", plant: "P2", shut: "Dispatched", steps: st() }];
  const r = run2(P);
  assert.equal(r.n, 1); assert.equal(r.saved, 1); assert.equal(r.rq, 1);
  assert.deepEqual(P[0].steps.map(s => s.mac), ["", "", "M03", "M04", "M05", "VMC 1", "M02"]); // waiting only; started, done, placed by Plant 1, other machines kept
  assert.deepEqual([P[0].steps[0].gc0.mac, P[0].steps[0].gc0.mA, P[0].steps[1].gc0.mac, P[0].steps[1].gc0.mA, "mA" in P[0].steps[0]], ["M01", 1, "M02", 0, false]);
  assert.ok(P[0].gclr && P[0].log.length === 1);
  assert.equal(P[1].steps[0].mac, "M01"); assert.equal(P[2].steps[0].mac, "M01"); // Plant 1 plans, closed plans untouched
  assert.equal(run2(P).n, 0); // once per plan
  assert.equal(run2([{ id: "Z4", plant: "P2", steps: st() }], "Sales").n, 0); // only planner / Admin / Director runs it
}
assert.ok(app.includes("setTimeout(()=>{try{pplGunClear()}catch(e){console.error(e)}try{jwpGunClear()}catch(e){console.error(e)}},3800);"));
// Plant 1's own job work lines: waiting ones lose the machine once (kept in jp.gc0), running / done keep it
{
  const g = cut("function jwpGunClear(){", "\nsetTimeout(()=>{try{pplGunClear()}");
  const jw = [{ no: "Z/1", plant: "P1", lines: [{ jp: { mac: "M01" } }, { jp: { mac: "M02", st: "2026-12-27T10:00:00Z" } }, { jp: { mac: "M03", done: "2026-12-27" } }, { jp: {} }, {}] }, { no: "Z/2", plant: "P2", lines: [{ jp: { mac: "M01" } }] }];
  const r = new Function("jwins", `const me={name:"RAJA.N",role:"Department head"},JWP_PL="P1",isRole=()=>false,pplEd=()=>false,jwpEd=()=>true;let s=0;const saveJw=()=>s++;${g};return[jwpGunClear(),s,jwpGunClear()]`)(jw);
  assert.deepEqual(r, [1, 1, 0]);
  assert.deepEqual(jw[0].lines.map(l => l.jp && l.jp.mac), ["", "M02", "M03", undefined, undefined]);
  assert.equal(jw[0].lines[0].jp.gc0.mac, "M01"); assert.equal(jw[1].lines[0].jp.mac, "M01");
}
assert.ok(app.includes("${pplGunBackBox()}") && app.includes('if(t.id==="ppl-gunback"){pplGunBack();return}') && app.includes("s.mac=s.gc0.mac;if(s.gc0.mA)s.mA=1;delete s.gc0;"));
console.log("gunxg ok");
// Job work plan > By machine: the jobs after the first 15 open with a button and fold again (owner 2026-12-28 "NO OPTION TO SEE THIS 7 MORE")
assert.ok(app.includes('${L.slice(0,JWP_MALL.has(n)?L.length:15).map(li).join("")}</tbody></table></div>${L.length>15?`<button type="button" class="linkbtn note" data-jwpmall="${esc(n)}"'));
assert.ok(app.includes('JWP_MALL.has(n)?JWP_MALL.delete(n):JWP_MALL.add(n);renderPpl()'));
console.log("gunxg by machine ok");
assert.ok(app.includes('<table class="mt jwpmq"><thead><tr>${PH?"<th>Start</th><th>Job</th><th>H</th><th></th>":"<th>#</th><th>Start → end</th>'), "By machine jobs in a grid table");
