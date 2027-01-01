// node test/pgmhide.test.mjs : screens cut down for CAM programmers (owner 2026-12-23 "FOR PROGRAMMER WE HAVE REDUCE VISIBLE THINGS LIKE WE DID FOR HODS").
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const block = (s, e) => { const i = app.indexOf(s); assert.ok(i >= 0, s); return app.slice(i, app.indexOf(e, i)); };
const src = block("function pgmOnly(){", "\nconst hodOfAny=");
const run = (me, rights = [], hod = false) => new Function("me", "rights", "hod", `
  const DGEN=1,curPlant="P2",isRole=(...r)=>r.includes(me.role),has=r=>rights.includes(r),mastIsHod=()=>hod;
  ${src}
  return pgmOnly()`)(me, rights, hod);
assert.equal(run({ name: "PRAMESH", role: "Staff", dept: "CAM" }, ["ppl.view", "plcam.view"]), true, "CAM staff = programmer");
assert.equal(run({ name: "BINAY BALA", role: "Staff", dept: " cam " }), true, "department case and spaces");
assert.equal(run({ name: "X", role: "Staff", dept: "VMC" }), false, "VMC staff unchanged");
assert.equal(run({ name: "X", role: "Department head", dept: "CAM" }, [], true), false, "a CAM HOD keeps everything");
assert.equal(run({ name: "X", role: "Staff", dept: "CAM" }, ["ppl.create"]), false, "a planner keeps everything");
assert.equal(run({ name: "X", role: "Admin", dept: "CAM" }), false, "Admin keeps everything");
assert.equal(run({ name: "X", role: "Staff", dept: "CAM" }, ["users.edit"]), false, "user admin keeps everything");
// where the rule is used
assert.ok(app.includes('const PGM_OFF=["mast","pjd","prod"]'), "Masters, Projects dashboard, Production pages closed");
assert.ok(app.includes('(PGM_OFF.includes(v)&&pgmOnly())'), "can() uses it");
assert.ok(app.includes('["pur","🛒","Purchase",!pgmOnly()&&'), "Home Purchase tab off");
assert.ok(app.includes('if(homeSee("prod")&&!pgmOnly()&&!salSimple()&&!hodSh())'), "Production this week tile off");
assert.ok(app.includes('if(has("page.prod")&&!pgmOnly()&&!salSimple())'), "Jobs in progress card off");
assert.ok(app.includes('P.hidden=pgmOnly()||'), "Weekly backup box off");
assert.ok(app.includes('if(pgmOnly())for(let i=T.length-1;i>=0;i--)if(PGM_PPL_OFF.includes(T[i][0]))T.splice(i,1)'), "planning tabs cut");
assert.ok(app.includes('&&!(pgmOnly()&&k!=="cam")'), "production log: CAM programming only");
assert.ok(app.includes('const np=pgmOnly()||p1PgOff();T.hidden=np;'), "QC: CAPA only, no PDI tab");
console.log("pgmhide ok");
// Machine load view only except planner / Admin / the machine's own department HOD (owner 2026-12-23)
{
  const src2 = block("const pplMlAll=", "\nlet pplDgOk=");
  const ml = (me, rights, hodD, macs, steps = {}) => new Function("me", "rights", "hodD", "macs", "steps", `
    const isRole=(...r)=>r.includes(me.role),pplHas=r=>rights.includes(r),hodDepts=()=>hodD,pplK=s=>String(s||"").toLowerCase().replace(/[^a-z0-9]/g,""),
    pplDeptIs=(a,b)=>{const x=pplK(a),y=pplK(b);return!!x&&!!y&&(x===y||x.startsWith(y)||y.startsWith(x)||(/tool/.test(x)&&/tool/.test(y)))},
    pplMacFind=n=>macs.filter(m=>m.name===n),pplStep=(p,sid)=>({s:steps[sid]}),pplStepDept=s=>s.dept,pplGunOp=()=>false,pplXG=()=>false,pplGunP1=()=>false,pplGunMac=()=>false;
    ${src2}
    return {all:pplMlAll(),on:pplMlOn(),vmc:pplMlMacOk("VMC 1"),sg:pplMlMacOk("SG 1"),bench:pplMlMacOk("RD 1"),
      job:pplMlJobOk({p:"Z",sid:"a",mac:"VMC 1"}),gjob:pplMlJobOk({p:"Z",sid:"b",mac:"SG 1"})}`)(me, rights, hodD, macs, steps);
  const macs = [{ name: "VMC 1", dept: "VMC" }, { name: "SG 1", dept: "SG" }, { name: "RD 1", dept: "BENCH" }];
  const st = { a: { dept: "VMC" }, b: { dept: "Grinding" } };
  let r = ml({ name: "SARVESH", role: "Department head" }, ["ppl.create"], ["Design"], macs, st);
  assert.ok(r.all && r.on && r.vmc && r.sg && r.job, "planner edits all");
  r = ml({ name: "YUSUF", role: "Admin" }, [], [], macs, st); assert.ok(r.all && r.vmc, "Admin edits all");
  r = ml({ name: "D", role: "Director" }, ["ppl.view"], [], macs, st); assert.ok(!r.on && !r.vmc && !r.job, "Director view only");
  r = ml({ name: "PRAMESH", role: "Staff" }, ["ppl.view"], [], macs, st); assert.ok(!r.on && !r.job, "programmer view only");
  r = ml({ name: "VISHWAS", role: "Department head" }, ["ppl.edit"], ["VMC"], macs, st);
  assert.ok(!r.all && r.on && r.vmc && !r.sg && r.job && !r.gjob, "VMC HOD: VMC machines and jobs only");
  r = ml({ name: "SUNIL", role: "Department head" }, [], ["GRINDING"], macs, st); assert.ok(r.sg && !r.vmc && r.gjob && !r.job, "SG = Grinding");
  r = ml({ name: "DEEPU", role: "Department head" }, ["ppl.edit"], ["Tool Room"], macs, st); assert.ok(r.bench && !r.vmc && !r.all, "BENCH = Tool Room, ppl.edit is not planner");
  assert.ok(app.includes("const pplLoadTools0=()=>pmuBtn()+(!pplMlAll()&&pplVmcHodMe()?`<button class=\"btn primary\" type=\"button\" id=\"ppl-urg\">⚡ Urgent job</button>`:\"\")+(pplMlAll()?"), "Fill machines only planner/Admin; Urgent job also the VMC HOD (owner 2026-12-25)");
  assert.ok(app.includes(".filter(m=>!VH||pplMlMacOk(m)&&(!pl||pplMacFind(m,pl).length>0))"), "VMC HOD Urgent job: own machines only");
  assert.ok(app.includes("pplDgOk=pplMlOn()&&!pplOpV;") && app.includes("function pplDayHTML(){pplDgOk=pplMlOn();"), "drag gate");
  console.log("machine load view only ok");
}
