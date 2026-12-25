// node test/planning.test.mjs : Project planning (owner 2026-12-08): Stage 1 who does what, Stage 2 steps x plates, My tasks, Machine load, Data check, Masters
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const api = readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8");
assert.ok(app.includes('views.push("ppl")') && app.includes('<section id="view-ppl"') && app.includes('<button id="tab-ppl" data-view="ppl">'), "page registered");
assert.ok(app.includes('(v==="pj"?pjSee():v==="pjd"?pjSee()&&has("dbpj.view"):false)||(v==="ppl"?!!me:false)'), "everyone signed in can open it (My tasks)");
assert.ok(app.includes('["Production","ppl","Project planning (planner)","vce"]'), "planner right in Users & rights");
assert.ok(app.includes('plans:{id:x=>String(x.id)},plset:{doc:1}') && api.includes('"plans", "plset"'), "plans and masters sync through the server");
assert.ok(app.includes('["grns","rgps","slips","bins","jwins","jobs","capa","plans","plset"'), "plans can be restored like jobs");
assert.ok(app.includes('const PPL_S1=[["pre","Pre BOM"],["mord","Material order"],["mpur","Material purchase"],["mrec","Material receival"],["plan","Planning"],["tre","Tool room engineer"],["prog","Programming"],["oth","Any other"]]'), "Stage 1 dark-green columns from the sheet");
assert.ok(app.includes('const PPL_OPS0=[["Roughing programming","Programmer","prog",""],["VMC roughing","VMC","","VMC","BFW Sooraj BMV 65+ (VMC/01)') && app.includes('["Side setting / Angular","VMC","","VMC",""]'), "plate operations from the filled masters");
assert.ok(app.includes("function pplFit(p,v)") && app.includes("0.6*N/Math.max(1,cols.length)") && app.includes("const LK=pplLinks(p,T)"), "dates forward from final data");
assert.ok(app.includes("function pplDoneOk(s){return pplEd()||pplMine(s)||pplHod(s)||pplMacHod(s)}"), "Done by the person named, their HOD (or the HOD of the machine's department, 2026-12-14) or the planner");
assert.ok(app.includes("noCmm&&/^cmm$/i") && app.includes("a[3]&&noChild"), "scope leaves out CMM / child-part steps");
assert.ok(app.includes("function pplIssues(p,o)") && app.includes("not in the Employee master") && app.includes("not in Maintenance > machines") && app.includes("no such department in the ERP") && app.includes("function pplProcOk(op,P)"), "data check: people, machines, departments, processes");
assert.ok(app.includes('${W.tab!=="h"&&W.tab!=="g"&&!SW&&!W.hv?pplIssueBox(pplIssues(p,{v})):""}') && app.includes("do not match the ERP:") && app.includes("Save anyway?"), "check point in the plan window and on Save");
assert.ok(app.includes('["chk","Data check"]'), "Data check tab");
console.log("planning ok");
// Stage 1 suggestion (owner 2026-12-08 chose "least busy in the role team"; names stay editable for the planner)
assert.ok(app.includes("const PPL_TEAM0={pre:"), "default Stage 1 teams from the sheet");
assert.ok(app.includes("function pplSug(k,s1,no,pl,C)") && app.includes("L.sort((a,b)=>a.c-b.c||a.i-b.i)"), "least busy first, team order breaks ties");
assert.ok(app.includes('k==="pchk"&&pplSame(o.n,s1&&s1.prog)'), "program checker is never the programmer");
assert.ok(app.includes('if(pplEd()&&!String(p.s1[k]||"").trim()){p.s1[k]=g.n;g.put=1}'), "suggestion fills only empty boxes, never overwrites");
assert.ok(app.includes('pplMTbl("team"') && app.includes("data-pplsug"), "teams editable in Masters; suggested name clickable");
console.log("planning suggestion ok");
// Linked steps (owner 2026-12-08 chose "Link, show expected dates")
assert.ok(app.includes("function pplFore(p,t,hpd)"), "expected dates from linked steps");
assert.ok(app.includes('id="ppl-move"') && app.includes("Plan moved to expected dates"), "planner can move the plan to expected dates, logged");
assert.ok(app.includes('<th title="From the linked steps">Expected dispatch</th>'), "board shows expected dispatch");
console.log("planning linked ok");
// Projects dashboard planning panels (owner 2026-12-08 "make a dash board for projects")
assert.ok(app.includes("function pjdPlan(open,t,G)") && app.includes("box(\"Planned vs expected\"") && app.includes("Late steps by department") && app.includes("Machine hours this week"), "planning figures on the Projects dashboard");
console.log("planning dashboard ok");
// People efficiency (owner 2026-12-08): planner/Admin/Director only, score formula shown on screen
assert.ok(app.includes("const pplEffSee=()=>!!me&&(pplEd()||isRole(\"Director\"))") && app.includes("function pplEff(from,t)") && app.includes("0.6*(on??sp)+0.4*(sp??on))))") && app.includes("o.withPe+o.now?Math.round(o.onT*100/(o.withPe+o.now))"), "people efficiency tab and score");
console.log("planning people ok");
// My score (owner 2026-12-08): personal motivating dashboard with focus tips and badges, every signed-in user
assert.ok(app.includes("function pplMeHTML()") && app.includes("Where to focus") && app.includes('["me","My score"]'), "My score tab for everyone");
console.log("planning my score ok");
// HOD view (owner 2026-12-08 "whether user and HOD dashboard is same?"): HOD sees People + My score for own team only
assert.ok(app.includes("const pplIsHod=()") && app.includes("const pplMyTeam=o=>") && app.includes(':(pplIsHod()?[["hod","HOD board"],["run","▶ Running now"]]:[]).concat([["my","My tasks"],["me","My score"]],pplIsHod()?[["eff","People"]]:[])') && app.includes('[["board","Board"],["gantt","📊 Gantt"],["load","Machine load"],["run","▶ Running now"],["hod","HOD board"],["my","My tasks"],["me","My score"]]'), "HOD team view + tab order (owner 2026-12-09: daily work first)");
console.log("planning hod ok");
// Planner score (owner 2026-12-08 chose the 5-part planner score)
assert.ok(app.includes('const PPL_PW0=[["d","Dispatch on time"],["m","Plans made on time"],["s","Low slip"],["c","Complete plans"],["b","Machines balanced"],["i","Machines not idle"],["a","Plan accuracy"],["f","Plan vs shop floor"]]') && app.includes('["pln","📅","Planner",[["d","Dispatch on time",25],["m","Plans made on time (Stage 1 from allotment, Stage 2 + child parts from final data)",10],["s","Low slip (few date moves)",15],["c","Complete plans (no Data-check gaps)",5],["b","Machines not over-loaded",10],["i","Machines not idle",10],["a","Accuracy of plan (done within {d} of planned end)",15,{d:["dn",1]}],["f","Plan vs shop floor (hours within {p}, not moved, right machine, program ready on time)",10,{p:["pc",20]}]]]') && app.includes("function pplFloorLine(F)") && app.includes('if(u==="pc"||u==="pct")return`${v}%`;') && app.includes("function pplPlanners(from,t)") && app.includes('data-mc="s1d"'), "planner score");
console.log("planning planner ok");
// Urgent job (owner 2026-12-08: "select only machine, and only that machine plan should get rescheduled")
assert.ok(app.includes("function pplUrgCalc(mac,hrs,from)") && app.includes('id="ppl-urg"') && app.includes("store.set(\"plset\",Object.assign({urg:pplUrg(),opw:pplOpw()},x,"), "urgent job reschedules one machine, kept through masters save");
console.log("planning urgent ok");
// Machine auto-allot by plate size + operation (owner 2026-12-08)
assert.ok(app.includes("function pplMacPick(p,s,v,busy,free)") && app.includes('id="ppl-amac"') && app.includes("data-plsz"), "machine auto-allot");
console.log("planning machines ok");
// Stage 2 from final data + Time to close per person (owner 2026-12-08)
assert.ok(app.includes("function pplTT(op,who,T,cls)") && app.includes('pplMTbl("tt"') && app.includes("Waiting for final data") && app.includes("const pb=(v&&v.pb)||{},a=pb.final;if(!a)return -1"), "time to close + stage 2 waits for final data");
console.log("planning time to close ok");
assert.ok(app.includes('A(on,"Plan steps to close","ppl",M,s=>s.ps)') && app.includes('if(g.dataset.dgo==="ppl")pplTab="my"'), "plan steps on every user's My dashboard");
console.log("planning dashboard tasks ok");
assert.ok(app.includes("function pplCopyApply(p,src,v)") && !app.includes('id="ppl-copy"') && !app.includes('id="ppl-fit"') && !app.includes('id="ppl-bomout"'), "copy plan code kept, Copy / Dates from final data / BOM sheet buttons removed (owner 2026-12-13)");
console.log("planning copy ok");
assert.ok(app.includes("function pplShLoad(C,doneOld)") && app.includes('fetch("/ppl-sheet.json"') && app.includes('id="ppl-shl"'), "Project Plan sheet load for open projects");
assert.ok(JSON.parse(readFileSync(new URL("../public/ppl-sheet.json", import.meta.url), "utf8")).s2.ZT2398.steps.length > 50, "sheet data shipped");
console.log("planning sheet load ok");
// Owner's filled planning masters (2026-12-08)
assert.ok(app.includes("const PPL_TT0=") && app.includes("const PPL_AFTER0=") && app.includes("const PPL_OPTEAM0=") && app.includes("const PPL_PLNO0=") && app.includes("const PPL_ONLY0=") && app.includes("const PPL_MSZ0="), "masters defaults from the filled Excel");
assert.ok(app.includes("off:pplOff0(s),") && app.includes("hpd:+s.hpd||22"), "weekly off from pplOff0 (none by default since 2026-12-11), 22 h a day");
assert.ok(app.includes("function pplUrgApply(u)") && app.includes("data-urgok") && app.includes("const pplUrgOk="), "urgent job approval");
assert.ok(app.includes("function pplReWin(kind)") && app.includes('data-pplre="p"'), "reassign person / machine across projects");
console.log("planning filled masters ok");
for(const s of ["function pplMacRefs(","function pplMacChkHTML(","function pplMacFix(","Machine names in the planning masters","function pplMacFind(","const pplMacOk=(n,pl)=>pplMacFind(n,pl).length===1","name differs: machine master says"])assert.ok(app.includes(s),s);
console.log("planning machine names ok");
for(const s of ["function pplQf(","data-qfv=\"1\"","data-qfa=\"done\"","data-qfd=","data-qcol=","data-qpl=","function pplMFill(","id=\"ppl-mfill\"","Usual hours / plate",'hrs:g==="op"&&a[5]?String(a[5]):""'])assert.ok(app.includes(s),s);
console.log("planning quick fill ok");
for(const s of ["function pplMFrom(","function pplMTo(","function pplMTbl(","function pplMXOut(","function pplMXIn(",'id="pplm-xout"','id="pplm-xin"',"const PPL_MTABS=","function pplMBad("])assert.ok(app.includes(s),s);
console.log("planning simple masters ok");
for(const s of ["const PPL_SHIFTS0=","const pplShH=","pplMTbl(\"shifts\"","class=\"pplcj\"","pplfree","function pplLoadHTML("])assert.ok(app.includes(s),s);
console.log("planning machine calendar ok");
// tentative shift operators (owner 2026-12-09, chose "Masters default + weekly plan")
assert.ok(app.includes("function pplShOps(days,mlist,SH,T)") && app.includes("H.hasPlan(C.hs,o.e)") && app.includes("function pplOpAway(e,d,C)"), "operator per shift from usual operators + HR rotation, leave, weekly off");
assert.ok(app.includes('pplMTbl("mop"') && app.includes('["Usual operators","mop"') && app.includes("mop:s.mop&&typeof s.mop"), "usual operators per machine in Masters + Excel");
assert.ok(app.includes('id="ppl-opv"') && app.includes("function pplOpPlanHTML(") && app.includes("function pplOpCopy()") && app.includes('data-pplopw="'), "weekly operator plan with copy last week");
assert.ok(app.includes("const pplHrShifts=()=>"), "machine shifts default to HR day/night shifts");
console.log("planning shift operators ok");
// hours by Excel (owner 2026-12-09 "it can have excel upload option also")
assert.ok(app.includes("async function pplHXOut(L,name)") && app.includes("function pplHXApply(rows,plan)") && app.includes('id="ppl-hxout"') && app.includes('data-qfx="in"') && app.includes("async function pplHXInPlan(f)"), "plate hours sheet out and back in, Machine load + Quick fill");
assert.ok(app.includes("plate operations have a machine but no hours"), "Machine load counts steps with no hours");
console.log("planning hours excel ok");
// BOM upload (owner 2026-12-09 "description, size, qty, operation and its hours")
assert.ok(app.includes("async function pplBomOut(p)") && app.includes("async function pplBomRead(f)") && app.includes("function pplBomApply(p,B,v)") && app.includes('id="ppl-bomin"') && app.includes("const pplBomMaster="), "BOM sheet out, upload fills plates, sizes, qty, operations, hours");
console.log("planning bom ok");
// VMC + Programming HOD board (owner 2026-12-09, approved mockup)
assert.ok(app.includes("function pplHodHTML()") && app.includes('["hod","HOD board"]') && app.includes("data-hodpr=") && app.includes("function pplFillSlots(J0,SH)"), "HOD board: programs to hand over + machines this shift");
assert.ok(app.includes("function pplHodDone(p,s,o)") && app.includes('src:"board",sid:s.id') && app.includes("s.jc={op:jo.op,h:o.act}") && app.includes("function pplHodUndo(p,s)"), "Done writes plan, job card and production log, undo takes it back");
assert.ok(app.includes("function pplHodMove(p,s,o)") && app.includes("(p.moves||(p.moves=[])).push(") && app.includes("pplMovesHTML()+") && app.includes("function pplHodOrd("), "HOD reschedules with reason, planner sees moves, order on machine");
console.log("planning hod board ok");
// every HOD: person, machine, priority of own department (owner 2026-12-09)
assert.ok(app.includes("function pplHodDeptHTML(no)") && app.includes("function pplHodEdit(pid,sid,f,v)") && app.includes("function pplHodPri(pid,sid,dir,to)") && app.includes("data-hoded=") && app.includes("return out.sort((a,b)=>(a.s.pri??999)-(b.s.pri??999))"), "every HOD changes person, machine, priority; My tasks follows priority");
console.log("planning hod dept ok");
// owner rule: priority / urgent never change the machine
{const body=n=>{const i=app.indexOf("function "+n+"(");const j=app.indexOf("\nfunction ",i+10);return app.slice(i,j)};
 ["pplHodPri","pplHodOrd","pplUrgCalc"].forEach(n=>assert.ok(!/\.mac\s*=[^=]/.test(body(n)),n+" must not change the machine"));}
console.log("planning priority same machine ok");
