// node test/planqueue.test.mjs : planning work queues one job after another (owner 2026-12-09: "planned job 20 hours and 6 hours next
// on the machine, 26 hours showing in 1 day only instead of next day or shift"; "same thing for all the process in planning") and steps
// chain by the Masters "Starts after" links ("1 activity connect to other is not taking correctly").
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
const Q = body("function pplQueue(over){", "function pplRequeue(){"), RQ = body("function pplRequeue(){", "function pplLoad("), LD = body("function pplLoad(", "function pplFillSlots(");
// one queue per machine, else per person; jobs fill what is left of the shift, then the next shift, then the next working day
assert.ok(Q.includes('s.mac?"m|"+s.mac:s.who') , "machine queue, else person queue");
assert.ok(Q.includes("const u0=qq.u.get(d+\"|\"+k)||0,at0=Math.max(u0,o),room=lim-at0") && Q.includes("lim=!dy?C[k]:") && Q.includes("k++;o=0;if(k>=C.length){k=0;d=pplAdd(d,1)}"), "spills into the next shift / day");
assert.ok(Q.includes("if(pplIsOff(d,O)||(pOff&&pOff(d))){d=pplAdd(d,1);k=0;o=0;continue}"), "weekly off, holidays and the person's own days off skipped");
assert.ok(Q.includes("qq.cd=d;qq.ck=k"), "next job starts where the last one ended");
assert.ok(Q.includes("w.forEach(id=>{if(!end.has(id))return;"), "waits for the steps it is linked to");
// priority only reorders on the same machine: the queue never changes a machine or person
assert.ok(!/s\.mac=|s\.who=/.test(Q + RQ), "queue never moves a job to another machine or person");
// the calendar shows the queue; planned dates follow it and the planner's own date is kept to go back to
assert.ok(LD.includes("QU=doneOnly?new Map():pplQueue()") && LD.includes("qx.seg[gi][2]"), "Machine load uses the queue, not hours spread over the days");
assert.ok(RQ.includes("s.q0=o") && RQ.includes("delete s.q0"), "original planned dates kept in s.q0");
assert.ok(app.includes("queueMicrotask(()=>{pplPut.q=0;try{pplRequeue()}"), "dates re-queued after every plan save");
// links: one shared rule for dates from final data, expected dates and the queue
const LK = body("function pplLinks(p,T){", "/* \"starts after\" link");
assert.ok(LK.includes("x=aft(x)"), "a missing linked step is skipped to the one it starts after");
assert.ok(LK.includes("pv.set(key(c),prev?[prev.id]:first.slice());if(x)prev=x") && LK.includes("L.set(x.id,r||pv.get(key(c)))"), "each plate operation waits for the previous operation of the same plate");
assert.ok(LK.includes("post.forEach((s,i)=>{const dflt=i?[post[i-1].id]:allOp.concat(allPre),af=aft(s.op)"), "steps after plates use their own Starts after");
assert.ok(LK.includes("(a loop), link not used"), "loops are cut and reported");
assert.ok(body("function pplFit(p,v){", "/* LINKS").includes("const LK=pplLinks(p,T)") && body("function pplFore(", "const pplForeChip").includes("const LK=pplLinks(p)"), "dates and expected dates use the links");
assert.ok(app.includes('pplLinks(p).bad.forEach(([s,why])=>add("g",`Link: '), "unusable links show in the plan's data check");
console.log("planqueue ok");
// owner 2026-12-10: "material receival date is put as 11th, and ERP planning for VMC on 8th" - steps on no queue (Steel receival, no hours) still hold back what waits for them
assert.ok(Q.includes("if(r&&+s.hrs&&!pplDspStep(s))E.push(") && Q.includes("else N.push({p,s,b0,w})"), "steps on no queue are part of the chain");
assert.ok(Q.includes("const fin=x=>{x.f=1;(kids.get(x.s.id)||[]).forEach(y=>{if(--y.n===0)ready(y)})}"), "a step is laid only after every step it waits for");
assert.ok(Q.includes("ps=pplWd(w0.d);pe=pplWdAdd(ps,len-1)"), "a step on no queue moves later, keeping its working days");
assert.ok(RQ.includes("s.qw=qw") && RQ.includes("Linked steps: "), "moved steps are flagged and logged");
assert.ok(app.includes("const pplQwHTML=s=>") && app.includes("Started before what it waits for: "), "flag on the step + data check");
assert.ok(LK.includes("const mat=pre.filter(pplMatIn)") && LK.includes('if(/program|cross check/i.test(x.op)||rnd.has(x.plate))return'), "every plate operation except programming (and round parts) waits for Steel receival");
// hourly jobs share a day (CMM, bench work, feature inspection): end kept to the hour, hours win over a day count in dates from final data
assert.ok(Q.includes("end.set(s.id,[pe,seg[seg.length-1][1],eo])"), "end kept to the hour of the shift");
assert.ok(body("function pplFit(p,v){", "/* STEEL").includes('if(s.g==="op"&&+s.hrs>0)return +s.hrs/(pplDayStep(s)?pplDayH(T,s,a):hpd);const t=pplTT('), "plate operation hours before time to close days");
// end date from start + hours, same day included
assert.ok(app.includes("function pplEndOf(s,ps,hrs)") && app.includes("const pplAutoEnd=s=>") && app.includes('/^pps-(ps|hrs)$/'), "end date filled from start + hours");
console.log("planqueue links ok");
// Quick fill grouped by operation (owner 2026-12-10 "this grouping required based on operation, not based on part"), By plate switch
assert.ok(app.includes('const qByPl=W.qg==="pl"') && app.includes('data-qg="op"') && app.includes('class="pplqgh"'), "Quick fill grouped by operation by default");
console.log("quick fill grouping ok");
// × on each Quick fill row removes a step not needed (owner 2026-12-10), asks first (ZDEL guard on data-pwdel), logged
assert.ok(app.includes('data-pwdel="1" title="Remove this step (not needed on this plate)"') && app.includes('pplLog(p,"Removed step "+pplStepName(s))') && app.includes("[data-pwdel]"), "remove step × in Quick fill");
console.log("quick fill remove ok");
// live re-flow while planning (owner 2026-12-10) and copy from project gets free machine slots
assert.ok(app.includes("function pplFlow(p,ids)") && app.includes("pplFlowShow(d,pplFlow(p,[s.id]))"), "linked steps move at once after a date / hours change");
assert.ok(app.includes("function pplQueueApply(p)") && app.includes("pplAutoMac(p,v,true);pplQueueApply(p)"), "copy from project: machines picked again, dates from the queue");
assert.ok(Q.includes("const ready=x=>{if(x.rd)return;x.rd=1;"), "a step is made ready once");
console.log("live flow ok");
assert.ok(app.includes("const r=pplAutoMac(p,W.v,true);try{pplQueueApply(p)}"), "Auto machines also sets dates at the free slots");
assert.ok(app.includes('class="pplqflt"') && app.includes("function pplQfMatch(s,QF)") && app.includes("pplQfFilterDom(d,p)"), "Quick fill type-to-filter boxes");
// re-flow on the saved plan during operations (owner 2026-12-10 "if we modify during planning and further during operations")
assert.ok(app.includes("function pplFlowSaved(p)") && app.includes("try{pplFlowSaved(p)}") && app.includes("pplSigTake(p);") && app.includes("function pplSigInit()"), "saved plans re-flow linked steps after Done / Start / HOD changes");
console.log("saved flow ok");
// production log (2026-12-12): a past date reads only done steps, so it skips the whole-plant queue; today and later use the queue
assert.ok(app.includes("pplLoad(d,1,d<today())"), "production log asks the queue only for today and later");
