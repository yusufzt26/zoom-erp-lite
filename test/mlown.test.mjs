// node test/mlown.test.mjs : Machine load shows only own machines to VMC staff, CAM programmers and the VMC / Grinding / Tool Room HODs (owner 2026-12-23)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const block = (s, e) => { const i = app.indexOf(s); assert.ok(i >= 0, s); return app.slice(i, app.indexOf(e, i)); };
const src = block("const PPL_ML_TEAM=", "\nfunction pplGrp(");
const dn = block("const pplMlDN=", "\n");
const macs = [{ name: "VMC 1", dept: "VMC" }, { name: "SG 1", dept: "SG" }, { name: "RD 1", dept: "BENCH" }, { name: "CMM 1", dept: "QA" }];
const ent = macs.map(m => [m.name, {}]);
const run = (me, rights = [], hodD = [], pgm = false) => new Function("me", "rights", "hodD", "pgm", "macs", "ent", `
  const DGEN=1,curPlant="P2",p1Ppl=()=>false,isRole=(...r)=>r.includes(me.role),pplHas=r=>rights.includes(r),hodDepts=()=>hodD,pgmOnly=()=>pgm,
  pplK=s=>String(s||"").toLowerCase().replace(/[^a-z0-9]/g,""),
  pplDeptIs=(a,b)=>{const x=pplK(a),y=pplK(b);return!!x&&!!y&&(x===y||x.startsWith(y)||y.startsWith(x)||(/tool/.test(x)&&/tool/.test(y)))},
  pplMacFind=n=>macs.filter(m=>m.name===n);
  ${dn}
  ${src}
  return pplMlSee(ent).map(e=>e[0]).join(",")`)(me, rights, hodD, pgm, macs, ent);
const ALL = "VMC 1,SG 1,RD 1,CMM 1";
assert.equal(run({ name: "A", role: "Admin" }), ALL, "Admin all");
assert.equal(run({ name: "D", role: "Director" }), ALL, "Director all");
assert.equal(run({ name: "SARVESH", role: "Department head", dept: "Design" }, ["ppl.create"], ["Design"]), ALL, "planner all");
assert.equal(run({ name: "VISHWAS", role: "Department head", dept: "VMC" }, ["ppl.edit"], ["VMC"]), "VMC 1", "VMC HOD");
assert.equal(run({ name: "OP", role: "Staff", dept: "VMC" }), "VMC 1", "VMC staff");
assert.equal(run({ name: "VMC-PC", role: "Shop PC", dept: "VMC" }), "VMC 1", "VMC shop PC");
assert.equal(run({ name: "PRAMESH", role: "Staff", dept: "CAM" }, [], [], true), "VMC 1", "programmer");
assert.equal(run({ name: "SUNIL", role: "Department head", dept: "" }, [], ["GRINDING"]), "SG 1", "Grinding HOD");
assert.equal(run({ name: "DEEPU", role: "Department head", dept: "Tool Room" }, ["ppl.edit"], ["Tool Room"]), "RD 1", "Tool Room HOD");
assert.equal(run({ name: "T", role: "Staff", dept: "Tool Room" }), ALL, "Tool Room staff unchanged (HOD only)");
assert.equal(run({ name: "N", role: "Department head", dept: "Quality" }, [], ["Quality"]), ALL, "other HODs unchanged");
assert.equal((app.match(/const ent=pplMlSee\(/g) || []).length, 4, "Week, Month, Day and the Daily machine plan use it");
console.log("mlown ok");
// Upload machine sheet only for the planner and Admin (owner 2026-12-24)
assert.ok(app.includes("const pplMSTools=mn=>pplMlAll()?") && app.includes("async function pplMSIn(f){if(!pplMlAll())return;") && app.includes("function pplMSApply(B,C,o,file){if(!pplMlAll())return") && app.includes("if(!R||!pplMlAll())return;"), "machine sheet upload: planner + Admin only");
console.log("machine sheet planner/admin ok");
