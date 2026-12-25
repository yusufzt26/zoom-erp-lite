// node test/hodowndept.test.mjs : every HOD sees only their own department on the HOD board, Running now and People (owner 2026-12-22
// "HOD board is getting confused, every department HOD should get only their machine and people details, it is mixed now";
// "keep HOD board editable to HOD of that department, modify person or machine").
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
const OWN = body("function pplHodOwn(){", "\nconst pplHodOnly=");
assert.ok(OWN.includes("add(me.dept)") && OWN.includes("sameName(d.hod,me.name)") && OWN.includes("sameName(e.rep,me.name)") && OWN.includes('add("CAM")'), "own depts: login dept, Masters HOD, reporting people, VMC brings CAM");
assert.ok(!OWN.includes("backup") && !OWN.includes(".users"), "backup approver / purchase HOD list no longer add departments");
assert.ok(app.includes('const pplHodOnly=()=>!!me&&!isRole("Admin","Director")&&!pplHas("ppl.create")&&pplHodOwn().length>0;'), "an HOD with only Plan edit is still limited");
const DEP = body("function pplHodDepts(){", "\nfunction pplHodDeptHTML(");
assert.ok(DEP.startsWith('function pplHodDepts(){if(pplHodOnly()||') && DEP.includes("pplHodDepts.g===g"), "HOD: own only; planner/Admin/Director: all, cached");
const H = body("function pplHodHTML(){", "\n/* programmer on");
assert.ok(H.includes("{const mh=pplHodMacHTML(pplHodDep,d,k);return top+mh+pplHodDeptHTML(mh?2:1)}") && H.includes("return top+sec1+sec2+pplHodDeptHTML(3)}"), "VMC sections only when VMC/CAM is picked; other depts get their own machines");
assert.ok(body("function pplHodMacHTML(dep,d,k){", "\nfunction ").includes("pplDeptIs(pplMlDN(x.dept),pplMlDN(dep))"), "machines by machine master department (short names BENCH / SG / QA too)");
assert.ok(body("function pplHodOwn(){", "\n/* who sees only").includes("add(PPL_DRILL)"), "Tool Room HOD also sees bench work (Drilling)");
assert.ok(app.includes("pplHodPickSel") || app.includes('data-hoded="${id}|who"') && app.includes('data-hoded="${id}|mac"'), "HOD still changes person and machine");
assert.ok(body("function jbRunHTML(){", "\nconst pbFold").includes("R=R.filter(inO);D=D.filter(inO)"), "Running now: own department");
assert.ok(app.includes("const pplMyTeam=o=>pplInOwn(o.dept);") && app.includes("function pplEffHTML(){const HOD=pplIsHod()||pplHodOnly();"), "People tab: own team");
console.log("hod own dept ok");
