// node test/plannerdelay.test.mjs : planner's delay in making plans (owner 2026-12-13 "planners delay of stage 1 and stage 2, and child parts
// planning, from project allotment date and final data receival, should be highlighted to planner, sales, HOD and admin"; chose Home banner + board chips)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
const D = body("function pplDelay(){", "/* who sees it");
// rules: Stage 1 from allotment (project made), Stage 2 + VMC child parts from final data, allowed working days from Masters
assert.ok(app.includes('const pplAllot=r=>{const j=r&&r.j;return!j?"":j.src==="sheet"?String(j.start||"").slice(0,10):effDay(j.createdAt)'), "allotment = project made in the ERP (sheet imports: start date)");
assert.ok(D.includes('add("s1","Stage 1","Allotted",allot,T.s1d,p&&p.s1At)') && D.includes('add("s2","Stage 2","Final data",fin,T.s2d,pplS2At(p))') && D.includes('add("cp","VMC child parts","Final data",fin,T.cpd,pplCpAt(p))'), "three plans, three clocks");
assert.ok(D.includes("yes(pb.child)"), "child parts only when the plan has them or scope says Child parts = Yes");
assert.ok(D.includes("(fromD&&from<fromD)") && app.includes('dlFrom:/^\\d{4}-\\d\\d-\\d\\d$/.test(s.dlFrom||"")?s.dlFrom:"2026-12-08"'), "old projects before planning start are not counted");
assert.ok(app.includes('s1d:s.dlV&&s.s1d!=null&&s.s1d!==""?+s.s1d:1,s2d:s.dlV&&s.s2d!=null&&s.s2d!==""?+s.s2d:2,cpd:s.dlV&&s.cpd!=null&&s.cpd!==""?+s.cpd:2'), "owner's days: Stage 1 next day max, Stage 2 + child parts 2 working days (old saved 2/5 ignored)");
assert.ok(app.includes('dlV:1,s1d:Math.max(0,+W.cal.s1d||0)'), "a Masters save marks the days as the owner's own");
assert.ok(app.includes('cpd:Math.max(0,+W.cal.cpd||0)') && app.includes('data-mc="cpd"') && app.includes('data-mc="dlFrom"'), "child parts days + start date in Masters > Calendar");
// speed: worked out once per data change + day + plant
assert.ok(D.includes('ck=DGEN+"|"+t+"|"+pl;if(PDL_C&&PDL_C.k===ck)return PDL_C.v'), "cached");
// where it shows (owner picked A + B)
assert.ok(app.includes('<div id="homePdl" hidden></div>') && app.includes("W.innerHTML=h;W.hidden=!h}}requestAnimationFrame(()=>setTimeout(pdlHomeDraw,30));"), "Home banner on every Home tab");
assert.ok(app.includes('const pdlSee=()=>!!me&&(pplEd()||isBoss()||has("so.create")||isRole("Sales")||isRole("Department head","HOD")||pplHodL().length>0'), "planner, sales, HODs, Admin / Director");
assert.ok(body("function pplBoard(){", "/* My tasks").includes('["dl","⏱ Planner late",cnt.dl,"pdl-r"]') && app.includes('<th title="VMC child parts plan: due a set number of working days after final data">Child parts</th>'), "Board filter + Child parts column");
assert.ok(body("function renderPj(){", "/* what still points").includes("${dlc(r.no)}"), "Sales > Projects chip under the project number");
// planner score Stage 1 now from allotment, child parts counted
const P = body("function pplPlanners(from,t){", "dm.forEach(");
assert.ok(P.includes("const al=pplAllot(r);if(al&&al>=from&&al<=t)") && P.includes("pplWdAdd(st,T.cpd)"), "planner score uses the same clocks");
// child parts plan date: stamped once, never 'now' for an old plan
assert.ok(app.includes("pplCpStamp(p,pplRec(p.id))") && body("function pplCpStamp(", "\n").includes('if(was==="old")return'), "cpAt stamp");
console.log("plannerdelay ok");
