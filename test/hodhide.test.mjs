// node test/hodhide.test.mjs : pages not needed by HODs (owner 2026-12-22): Masters (left menu) for every HOD; Daily production log for the
// HODs of Tool Room, Purchase, Grinding, Projects (and anyone in Purchase); Project planning Data check + Masters tabs and Week's dispatch
// editing for the HODs of VMC, Grinding, Projects, Tool Room. Admin / Director keep everything.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const line = s => { const i = app.indexOf(s); assert.ok(i >= 0, s); return app.slice(i, app.indexOf("\n", i)); };
const block = (s, e) => { const i = app.indexOf(s); assert.ok(i >= 0, s); return app.slice(i, app.indexOf(e, i)); };
const src = [line("const mastIsHod="), line("const mastHodOff="), block("function hodDepts(){", "\nconst hodOfAny="), line("const hodOfAny="),
  line("const plogHodOff="), line("const pplChkOff=")].join("\n");
const run = (me, M, emps, rights = []) => new Function("me", "M", "emps", "rights", `
  const DGEN=1,today=()=>"2026-12-22",key=s=>String(s||"").trim().toLowerCase(),sameName=(a,b)=>!!a&&!!b&&key(a)===key(b),
  pplW1=s=>key(String(s||"").trim().split(/\\s+/)[0]),isRole=(...r)=>r.includes(me.role),has=r=>rights.includes(r),
  hodRows=()=>Array.isArray(M.hods)?M.hods.filter(h=>h&&h.hod):[];
  ${src}
  return {mast:mastHodOff(),plog:plogHodOff(),chk:pplChkOff()}`)(me, M, emps, rights);
const M = { hods: [{ hod: "SHUBHAM", users: [] }, { hod: "SUNIL", users: [] }], depts: [{ name: "Grinding", hod: "" }] };
const emps = [{ name: "Deepu krishnan GK", dept: "TOOL ROOM" }, { name: "Manish Kumar Singh", dept: "PROJECTS" }, { name: "Sunil Yadav", dept: "GRINDING" },
  { name: "Sarvesh Kumar Singh", dept: "PLANNING" }, { name: "Old Vishwas", dept: "TOOL ROOM", dol: "2026-01-01" }];
const H = (name, dept) => ({ name, role: "Department head", dept });
let r = run(H("DEEPU", "Tool Room"), M, emps, ["proj.view", "prod.view"]);
assert.deepEqual(r, { mast: true, plog: true, chk: true }, "Tool Room HOD: no Masters, no production log, no Data check/Masters tabs");
r = run(H("MANISH", "Design"), M, emps, ["proj.view"]);
assert.deepEqual(r, { mast: true, plog: true, chk: true }, "Projects HOD found through the Employee master");
r = run(H("SUNIL", ""), M, emps);
assert.deepEqual(r, { mast: true, plog: true, chk: true }, "Grinding HOD with no login department");
r = run(H("VISHWAS", "VMC"), M, emps);
assert.deepEqual(r, { mast: true, plog: false, chk: true }, "VMC HOD keeps the production log; left employee not matched");
r = run(H("SARVESH", "Design"), M, emps);
assert.deepEqual(r, { mast: true, plog: false, chk: false }, "planning manager (Design/PLANNING) keeps log and tabs, loses Masters");
r = run(H("RAJA.N", "Sales"), M, emps, ["mast.view"]);
assert.equal(r.mast, false, "a HOD ticked Masters view still gets it");
r = run({ name: "SHUBHAM", role: "Purchase", dept: "Purchase" }, M, emps, ["proj.view"]);
assert.deepEqual(r, { mast: true, plog: true, chk: false }, "Purchase HOD from the HOD list");
r = run({ name: "SOHEB", role: "Sales", dept: "Sales" }, M, emps, ["proj.view"]);
assert.deepEqual(r, { mast: false, plog: false, chk: false }, "non-HOD unchanged");
r = run({ name: "BOSS", role: "Director", dept: "Tool Room" }, M, emps);
assert.deepEqual(r, { mast: false, plog: false, chk: false }, "Director keeps everything");
assert.ok(line("const can=v=>").startsWith('const can=v=>(SAL_OFF.includes(v)&&salSimple())||hodOffV(v)||(v==="mast"&&mastHodOff())||'), "Masters page closed for HODs");
assert.ok(line("const plogCan=").startsWith("const plogCan=()=>!!me&&!plogHodOff()&&("), "production log closed");
assert.ok(app.includes('pplChkOff()?[]:[["chk","Data check"]]') && app.includes('.concat(ED&&!pplChkOff()?[["mast","Masters"]]:[])'), "planning tabs");
assert.ok(app.includes('const wkdEd=()=>!!me&&(isRole("Admin","Director")||pplEd()&&!pplChkOff()&&!p1Ppl());'), "Week's dispatch view only");
assert.ok(app.includes('{const nc=pplChkOff(),cut=a=>nc?a.filter((x,i)=>i!==1):a;'), "Home: Open jobs by due date without Customer");
console.log("hod hide ok");
