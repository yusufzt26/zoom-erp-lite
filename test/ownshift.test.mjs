// node test/ownshift.test.mjs : planning hours (owner 2026-12-19 "for store, Projects, Outsource, tool room, grinding, and All hod work, QC,
// clock hours not required, and for all other activities planning to be considered clock hours"; "design and cam programming clock hours,
// vmc counts 22 hours as set in the master"): Store / Projects / Tool room / Grinding / QC / HOD steps count hours on
// the person's own HR shift (owner picked "Each person's own shift").
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
const line = n => { const i = app.indexOf(n); assert.ok(i > 0, n); return app.slice(i, app.indexOf("\n", i)); };
// which steps: by department, plus HOD work (no machine, person is an HOD); waiting steel / vendor steps keep calendar days
const M = { hods: [{ hod: "Ravi Patil" }] }, key = x => String(x || "").trim().toLowerCase();
const pplWaitStep = s => !!s && s.g === "pre" && !s.out && /receiv|pre-?machining|\(vendor\)/i.test(String(s.op || ""));
const pplShH = sh => { const m = x => { const [a, b] = String(x || "0:0").split(":").map(Number); return (a || 0) * 60 + (b || 0) }; let d = m(sh[2]) - m(sh[1]); if (d <= 0) d += 1440; return d / 60 };
const src = [line("const pplDayMac="), line("const PPL_DAYH_RX="), line("const pplHodNames="), line("const pplDayStep="), line("const pplDayH=")].join("\n");
const SHIFT = { "ravi patil": { k: 1, h: 12 } }, pplWhoSh = (w, d) => SHIFT[key(w)] || null, today = () => "2026-12-19";
const { pplDayStep, pplDayH } = new Function("M", "key", "pplWaitStep", "pplShH", "pplWhoSh", "today", src + "\nreturn{pplDayStep,pplDayH}")(M, key, pplWaitStep, pplShH, pplWhoSh, today);
const day = [["Stores", "Delivered to customer"], ["Projects", "Gun drilling"], ["Tool Room", "Bench work"], ["Tool Room", "Core assembly"], ["Grinding", "Final grinding"],
  ["QC", "Feature inspection"], ["Outsource", "Wire cut"]];
day.forEach(([dept, op, mac]) => assert.equal(pplDayStep({ g: "op", dept, op, mac }), true, dept + " " + op + " = day shift"));
const clock = [["Grinding", "Final grinding", "SG/04"], ["QC", "CMM", "CMM/01"], ["Tool Room", "Bench work", "RD/01"], ["Projects", "Gun drilling", "GD/01"], ["VMC", "VMC finishing", "VMC/06"], ["VMC", "VMC roughing", "VMC/01"], ["Design", "BOM"], ["Programmer", "Finishing programming"], ["Programmer", "Program cross checking"], ["Purchase", "BOP order"]];
clock.forEach(([dept, op, mac]) => assert.equal(pplDayStep({ g: "op", dept, op, mac }), false, dept + " " + op + " = clock hours / all machine shifts"));
assert.equal(pplDayStep({ g: "pre", dept: "Purchase", op: "Raw steel received", hrs: 72 }), false, "steel receival keeps 72 h = 3 days");
assert.equal(pplDayStep({ g: "op", dept: "Design", op: "Colour coding data", who: "Ravi Patil" }), true, "HOD's own work = day shift");
assert.equal(pplDayStep({ g: "op", dept: "VMC", op: "VMC roughing", who: "Ravi Patil", mac: "VMC/01" }), false, "VMC job given to the HOD stays on the machine's 22 h");
const T = { shifts: [["Day", "08:00", "19:00"], ["Night", "19:00", "06:00"]] };
assert.equal(pplDayH(T, { who: "Ravi Patil" }, "2026-12-20"), 12, "hours a day = the person's HR shift");
assert.equal(pplDayH(T, { who: "Nobody Known" }), 11, "name not in HR = the masters' first shift");
assert.equal(pplDayH(T, {}), 11, "no person = the masters' first shift");
const WS = body("function pplWhoSh(who,d){", "const pplDayH=");
assert.ok(WS.includes("c.g!==DGEN") && WS.includes("H.shiftPlan(e,S,f,t)") && WS.includes("k:x.night?1:0"), "HR shift plan once per person, day or night");
// used everywhere a step's hours become dates
assert.ok(body("function pplEndOf(s,ps,hrs){", "const pplAutoEnd").includes("cap=pplDayStep(s)?pplDayH(T,s,ps):s&&s.mac?"), "end date");
assert.ok(body("function pplFlow(p,ids){", "/* ⏩ flag").includes("cap=s=>pplDayStep(s)?pplDayH(T,s,s.ps):s.mac?"), "live re-flow");
assert.ok(body("function pplFit(p,v){", "/* STEEL").includes("+s.hrs/(pplDayStep(s)?pplDayH(T,s,a):hpd)"), "dates from final data");
const Q = body("function pplQueue0(over){", "function pplQueueApply(");
assert.ok(Q.includes("dy=pplDayStep(s)") && Q.includes("lim=!dy?C[k]:r[0]===\"m\"?(k===kk?Math.min(C[k],ws?ws.h:C[k]):0):(ws?ws.h:DH)") && Q.includes("room=lim-at0"), "machine: only the person's shift; person: that shift's hours");
// saved plans re-dated once
const DF = body("function pplDayFill(){", "setTimeout(()=>{try{pplClockFill()}");
assert.ok(DF.includes("if(p.dyh)return") && DF.includes("p.dyh=1") && DF.includes("o.pe===old(s,o.ps,h)") && DF.includes("mv=pplFlow(p,ids)") && DF.includes("pplRequeue()"), "once per plan, typed ends kept");
console.log("own shift hours ok");
// Ready for dispatch + Dispatched are immediate (owner 2026-12-19 "dispatch 10 mould base in same day after ready to dispatch")
assert.ok(app.includes('const pplNowStep=s=>!!s&&s.g==="post"&&/^(ready for dispatch|dispatched)\\b/i.test('), "immediate steps by name");
assert.ok(app.includes('if(pplNowStep(s))return ps;if(pplWaitStep(s))'), "hours typed never push them to another day");
assert.ok(Q.includes("const res=s=>s.out||pplWaitStep(s)||pplNowStep(s)?\"\":") && Q.includes("else if(pplNowStep(s)){ps=w0.d>ps?pplWd(w0.d):ps;pe=ps;"), "no person queue, one day");
assert.ok(body("function pplFlow(p,ids){", "/* ⏩ flag").includes("else if(pplNowStep(s)){pe=ps}"), "live re-flow: same day");
assert.ok(body("function pplFit(p,v){", "/* STEEL").includes("const dur=(s,share)=>{if(pplNowStep(s))return 0;"), "dates from final data: same day as the step before");
assert.ok(app.includes('dsp:Math.max(0,Math.min(10,+W.cal.dsp||0)),dspV:1,'), "a day set in Masters after this is kept");
console.log("immediate dispatch ok");
