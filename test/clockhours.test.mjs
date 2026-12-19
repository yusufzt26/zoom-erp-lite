// node test/clockhours.test.mjs : hours on planning steps are clock hours (owner 2026-12-16 "raw steel receival is only 72 hours, where as it
// is showing 6 days"; "if hours are entered it should take clock hours for all the activities")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
// waiting steps (steel / vendor / receival before the plates) are not the person's work: day and night, no person queue, next step the day after
assert.ok(app.includes('const pplWaitStep=s=>!!s&&s.g==="pre"&&!s.out&&/receiv|pre-?machining|\\(vendor\\)/i.test('), "waiting steps found by name");
assert.ok(app.includes("const pplClockEnd=(ps,h)=>pplAdd(ps,Math.max(1,Math.ceil(+h/24-1e-9))-1)"), "72 h = 3 calendar days");
const Q = body("function pplQueue0(over){", "function pplQueueApply(");
assert.ok(Q.includes('const res=s=>s.out||pplWaitStep(s)||pplNowStep(s)?"":'), "waiting steps not queued behind the person's other steps");
assert.ok(Q.includes("wt&&!s.done?[pe,99,0]:[pe,0,0]") && Q.includes("!C&&pk2>=99"), "step after a waiting step starts the next day");
assert.ok(Q.includes("PCAP=[24]"), "person steps: 24 clock hours a day");
// end date from hours: person steps 24 h a day, waiting steps calendar days; same rule in the live re-flow and saved plans
const EO = body("function pplEndOf(s,ps,hrs){", "const pplAutoEnd");
assert.ok(EO.includes("if(pplWaitStep(s))return pplClockEnd(ps,h)") && EO.includes("||T.hpd||22:24;"), "end date from clock hours");
const F = body("function pplFlow(p,ids){", "/* ⏩ flag");
assert.ok(F.includes("||T.hpd||22:24,E=new Map()") && F.includes("else if(h>0&&pplWaitStep(s)){pe=pplClockEnd(ps,h)"), "live re-flow uses clock hours");
assert.ok(body("function pplRequeue(){", "function pplLoad(").includes("o.pe=pplClockEnd(o.ps,s.hrs)"), "old longer end dates of waiting steps corrected on the next save");
assert.ok(body("function pplFit(p,v){", "/* STEEL").includes("if(pplWaitStep(s)&&+s.hrs>0)return Math.ceil(+s.hrs/24-1e-9)"), "dates from final data take the typed hours of a waiting step");
console.log("clock hours ok");
// saved plans re-dated once after deploy (owner 2026-12-16 "whether our existing projects will get update or we have manually change it")
const CF = body("function pplClockFill(){", "setTimeout(()=>{try{pplClockFill()}");
assert.ok(CF.includes("if(p.clk)return") && CF.includes("p.clk=1") && CF.includes("o.pe===old(o.ps,h)"), "once per plan, only ends still worked out by the old rule");
assert.ok(CF.includes("mv=pplFlow(p,ids)") && CF.includes("pplRequeue()") && CF.includes("Clock hours: "), "linked steps follow, queue runs again, logged");
assert.ok(app.includes("setTimeout(()=>{try{pplClockFill()}catch(e){console.error(e)}try{pplDayFill()}catch(e){console.error(e)}},3500);"), "runs a few seconds after the app opens");
console.log("clock hours saved plans ok");
