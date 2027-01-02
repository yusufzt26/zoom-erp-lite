// HOD view of a project plan (owner 2026-12-22, picked option B): HODs who are not the planner get "Our steps" only, no planner buttons;
// Close plan, Undo and History only for the planner (Plan create), Admin and Director.
import assert from "node:assert";import fs from "node:fs";
const app=fs.readFileSync(new URL("../app.html",import.meta.url),"utf8");
assert.ok(app.includes('hv=ro||pplHodOnly();pplW={p,o:p0?JSON.parse(JSON.stringify(p0)):null,v:r.v,tab:ro?"g":hv?"our":'), "HOD (not planner) opens a plan on Our steps");
assert.ok(app.includes('function pplEd(){return!!me&&!pplHVon()&&'), "no planner edit rights while the HOD view is open");
assert.ok(app.includes('const pplOurSteps=p=>(p&&p.steps||[]).filter(pplHodStep);'), "only the HOD's department steps");
assert.ok(app.includes('pplHodEdit(p.id,s.id,f,el.value)') && app.includes('pplMark(p.id,r.dataset.hvr,m.dataset.hvm)'), "person / machine / Start / Hold / Done saved at once like the HOD board");
assert.ok(app.includes('if(!s||s.done||!pplHodStep(s)){toast("Only your department\'s open steps can be changed here")'), "only own open steps can be changed");
assert.ok(app.includes('["s2","📋 Whole plan (view only)"]'), "whole plan view only");
assert.ok(app.includes('!SW&&!W.hv?pplIssueBox(') && app.includes('${W.hv?"":pplSideBtn()}'), "no Data check or Beside Machine load in the HOD view");
assert.ok(app.includes('const pplTopOk=()=>!!me&&(isRole("Admin","Director")||pplHas("ppl.create"));'), "planner / Admin / Director");
assert.ok(app.includes('!SW&&pplShutOk()&&pplTopOk()&&') && app.includes('${ED&&pplTopOk()&&(p.vers||[]).length?') && app.includes('.concat(pplTopOk()?[["h","History"]]:[])'), "Close plan, Undo, History only for planner / Admin / Director");
console.log("hodplanview ok");
