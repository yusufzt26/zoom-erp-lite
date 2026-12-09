// node test/planqueue.test.mjs : planning work queues one job after another (owner 2026-12-09: "planned job 20 hours and 6 hours next
// on the machine, 26 hours showing in 1 day only instead of next day or shift"; "same thing for all the process in planning") and steps
// chain by the Masters "Starts after" links ("1 activity connect to other is not taking correctly").
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
const Q = body("function pplQueue(){", "function pplRequeue(){"), RQ = body("function pplRequeue(){", "function pplLoad("), LD = body("function pplLoad(", "function pplFillSlots(");
// one queue per machine, else per person; jobs fill what is left of the shift, then the next shift, then the next working day
assert.ok(Q.includes('s.mac?"m|"+s.mac:s.who') , "machine queue, else person queue");
assert.ok(Q.includes("const room=C[k]-(x.u.get(d+\"|\"+k)||0)") && Q.includes("k++;if(k>=C.length){k=0;d=pplAdd(d,1)}"), "spills into the next shift / day");
assert.ok(Q.includes("if(pplIsOff(d,O)){d=pplAdd(d,1);k=0;continue}"), "weekly off and holidays skipped");
assert.ok(Q.includes("x.cd=d;x.ck=k"), "next job starts where the last one ended");
assert.ok(Q.includes("w.forEach(id=>{if(!end.has(id))return;"), "waits for the steps it is linked to");
// priority only reorders on the same machine: the queue never changes a machine or person
assert.ok(!/s\.mac=|s\.who=/.test(Q + RQ), "queue never moves a job to another machine or person");
// the calendar shows the queue; planned dates follow it and the planner's own date is kept to go back to
assert.ok(LD.includes("QU=pplQueue()") && LD.includes("qx.seg[gi][2]"), "Machine load uses the queue, not hours spread over the days");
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
