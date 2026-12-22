// node test/planoutside.test.mjs : outside (outsourced) plate steps in project planning (owner 2026-12-09 "if we want outsource in planning for
// some operation how to consider in the planning", picked: outside tick with vendor + lead days, off machine load with Outside rows, link to the
// returnable challan / service PO, "send outside" on the HOD board; "selection of vendor can be decided later by project or design person").
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
// lead days + transport both ways; vendor may be blank
assert.ok(app.includes("const pplOutDays=o=>Math.max(1,Math.round((+o.d||0)+2*pplOutT(o)))"), "days at vendor + transport each way");
const SET = body("function pplOutSet(p,s,o,opt){", "/* cost from the rate list");
assert.ok(SET.includes('v:String(o.v||"").trim()') && !/Choose the vendor/.test(SET), "vendor can stay blank when planned outside");
assert.ok(SET.includes("n.mac0=s.mac||\"\"") && SET.includes('s.mac=""') && SET.includes("if(was.mac0)s.mac=was.mac0"), "machine taken off and given back");
assert.ok(SET.includes("receive it back first"), "cannot bring back in while it is on a challan");
assert.ok(app.includes("const pplOutVOk=(p,s)=>") && body("const pplOutVOk=(p,s)=>", "\n").includes("/proj|design/i"), "project / design person may choose the vendor");
// off the machine / person queue; next step waits until due back; dates use the outside days
const Q = body("function pplQueue(over){", "function pplRequeue(){");
assert.ok(Q.includes('const res=s=>s.out||pplWaitStep(s)||pplNowStep(s)?"":s.mac?"m|"+s.mac:s.who'), "outside steps are on no queue");
assert.ok(Q.includes("else N.push({p,s,b0,w})") && Q.includes("end.set(s.id,lf?[lf[0],lf[1],0]:wt&&!s.done?[pe,99,0]:[pe,0,0])"), "the step after waits until it is due back (outside work is a step on no queue)");
assert.ok(body("function pplFit(p,v){", "/* LINKS").includes("if(s.out)return pplOutDays(s.out)"), "dates from final data use the outside days");
assert.ok(body("function pplFore(", "const pplForeChip").includes("s.out?pplOutDays(s.out)"), "expected dates use the outside days");
assert.ok(body("function pplAutoMac(", "\n  return").includes("!s.out"), "auto machines leaves outside steps alone");
// Machine load: Outside rows per vendor
assert.ok(body("function pplLoadHTML(){", "/* BOM upload").includes("${rows}${OUTR}"), "Outside rows on the Machine load calendar");
assert.ok(body("function pplOutRows(days){", "function pplLoadHTML(){").includes("Vendor not chosen yet"), "jobs with no vendor yet have their own row");
// returnable challan link: save starts the step, Receive back of the whole qty marks it done
assert.ok(app.includes("rgps.unshift(c);saveRgps();if(c.lines.some(l=>l.ppl))pplOutSent(c);"), "new challan starts the plan steps");
assert.ok(app.includes("if(c.lines.some(l=>l.ppl))pplOutBack(c,c.returns[c.returns.length-1].date);"), "Receive back marks them done");
assert.ok(body("function pplOutBack(c,date){", "/* the send-outside window").includes("(+l.ret||0)+0.0001>=(+l.qty||0)"), "only the whole qty back marks done");
assert.ok(body("function pplOutChallan(pid,sid){", "/* challan saved").includes("ppl:{p:p.id,sid:x.id}"), "challan lines carry the plan step");
assert.ok(app.includes('A(on,"Plan jobs to send outside","grn"') && app.includes('A(on,"Outside jobs: choose the vendor","ppl"'), "store and project / design person get it in To clear");
// HOD board: send outside (highlighted when the machine queue pushed it), planner sees it
const HOD = body("function pplHodDeptHTML(no){", "function pplHodEdit(");
assert.ok(HOD.includes("data-hodout") && HOD.includes("Machine full +") && HOD.includes("data-hodin"), "HOD board send outside / bring back in");
assert.ok(app.includes('if(hod&&!why){toast("Say why it goes outside");return}'), "HOD says why");
assert.ok(body("function pplMovesHTML(){", "function pplMovesSeen(").includes('m.kind==="out"'), "planner sees jobs sent outside");
// Masters + Excel sheet
assert.ok(app.includes('["out","Outside work"]') && app.includes('["Outside work","out",["Plate operation","Usual vendor"'), "Masters > Outside work tab and Excel sheet");
console.log("planoutside ok");
