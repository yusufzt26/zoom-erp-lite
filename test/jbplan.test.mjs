// node test/jbplan.test.mjs : Job board column follows the plan, Running now = started plan steps (owner 2026-12-13 "yes let it follow directly plan", "day plan")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const src = app.slice(app.indexOf("const JB_SYS="), app.indexOf("function jbRunHTML("));
assert.ok(src.length > 500);

const JOB_ST = ["Planned", "Handed over to planning and project", "In progress", "Trial", "On hold", "Completed", "Cancelled"];
const run = (jobs, plans) => new Function("jobs", "plans", "JOB_ST", `let DGEN=1,curPlant="";const today=()=>"2026-12-13",key=x=>String(x||"").toUpperCase().trim(),
  dmy=d=>d?d.slice(8,10)+"/"+d.slice(5,7)+"/"+d.slice(0,4):"",pplStepName=s=>s.plate?s.op+" · "+s.plate:s.op,pplStepDept=s=>s.dept||"",pplLive=()=>plans.filter(p=>!p.shut);
  ${src};return{A:jbAuto(),st:j=>jbSt(j),R:jbRun()}`)(jobs, plans, JOB_ST);

const S = (op, o) => Object.assign({ op, g: "op", ps: "", pe: "", st: "", done: "", doneBy: "" }, o);
const jobs = [
  { no: "ZT1", status: "Planned" },                                 // no plan -> Planned
  { no: "ZT2", status: "Planned" },                                 // plan, nothing due yet -> Handed over
  { no: "ZT3", status: "Planned" },                                 // step started -> In progress
  { no: "ZT4", status: "Planned" },                                 // step planned start passed, not started -> In progress (late)
  { no: "ZT5", status: "In progress" },                             // Ready for dispatch ticked by sheet import only -> not Completed
  { no: "ZT6", status: "Planned" },                                 // Ready for dispatch ticked by a person -> Completed
  { no: "ZT7", status: "On hold" },                                 // manual On hold wins
  { no: "ZT8", status: "Planned", pb: { actual: "2026-12-10" } },   // Part B actual dispatch -> Completed
  { no: "ZT9", status: "Planned" },                                 // trial step started -> Trial
  { no: "ZT10", status: "Cancelled" },                              // manual Cancelled wins over started steps
];
const plans = [
  { id: "ZT2", steps: [S("Design", { ps: "2026-12-20", pe: "2026-12-22" })] },
  { id: "ZT3", plant: "P1", steps: [S("VMC roughing", { plate: "CORE", mac: "VMC 1", st: "2026-12-12", ps: "2026-12-12", pe: "2026-12-14" })] },
  { id: "ZT4", steps: [S("Design", { ps: "2026-12-10", pe: "2026-12-11" })] },
  { id: "ZT5", steps: [S("Design", { done: "2026-11-01", doneBy: "Sheet import" }), S("Ready for dispatch", { g: "post", done: "2026-11-30", doneBy: "Sheet import" })] },
  { id: "ZT6", steps: [S("Ready for dispatch", { g: "post", done: "2026-12-12", doneBy: "Deepu" })] },
  { id: "ZT7", steps: [S("Design", { st: "2026-12-01" })] },
  { id: "ZT9", steps: [S("Trial T0", { st: "2026-12-13", ps: "2026-12-13" })] },
  { id: "ZT10", steps: [S("Design", { st: "2026-12-01" })] },
  { id: "ZT11", steps: [S("EDM", { ps: "2026-12-13", pe: "2026-12-13", dept: "EDM" })] }, // on today's day plan, not started
];
const r = run(jobs, plans);
const want = { ZT1: "Planned", ZT2: JOB_ST[1], ZT3: "In progress", ZT4: "In progress", ZT5: "In progress", ZT6: "Completed", ZT7: "On hold", ZT8: "Completed", ZT9: "Trial", ZT10: "Cancelled" };
for (const j of jobs) assert.equal(r.st(j), want[j.no], j.no);
assert.equal(r.A.get("ZT4").late, 1, "planned start passed, not started");
assert.match(r.A.get("ZT3").now, /VMC roughing · CORE/);
assert.equal(r.A.get("ZT6").at, "2026-12-12");
// nothing written back to Part B status
assert.equal(jobs[1].status, "Planned");
// Running now: started, not done steps (closed plans out) + today's plan not started
assert.ok(r.R.R.some(x => x.p.id === "ZT3" && r.R.by(x) === "VMC 1"));
assert.ok(r.R.D.some(x => x.p.id === "ZT11"));
assert.ok(!r.R.R.some(x => x.s.done));

// speed: worked out once per data change + day, board groups through it (no per-row plan scans)
assert.match(src, /function jbAuto\(\)\{const t=today\(\),g=DGEN\+"\|"\+t;if\(jbAuto\.g===g&&jbAuto\.m\)return jbAuto\.m/);
assert.match(src, /function jbRun\(\)\{const t=today\(\),pl=curPlant,g=DGEN\+"\|"\+t\+"\|"\+pl;/);
const fn = app.slice(app.indexOf("function renderProd(){"), app.indexOf("function prodTab("));
assert.match(fn, /const AU=jbAuto\(\);J\.forEach/);
assert.match(fn, /jbRunHTML\(\)/);
// Running now shows no customer name
const rh = app.slice(app.indexOf("function jbRunHTML("), app.indexOf("const pbFold="));
assert.ok(!/\.cust\b|\.desc\b/.test(rh));
console.log("jbplan ok");
