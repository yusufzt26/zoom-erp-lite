// node test/pplprio.test.mjs : priority of a whole project (owner 2026-12-13 "how can change complete project priority? not activity")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
const Q = body("function pplQueue0(over){", "function pplQueueApply(p)");
assert.ok(app.includes('const PPL_PRI=[[1,"1 Top"],[2,"2 High"],[3,"3 Normal"],[4,"4 Low"],[5,"5 Lowest"]]'), "five levels, Normal by default");
assert.ok(app.includes("pplPriOk=()=>pplEd()||isBoss()"), "planner, Admin, Director set it");
assert.ok(app.includes("pplLog(p,`Project priority ${pplPriL(o)} → ${pplPriL(n)}`)"), "change logged on the plan");
// every queued step carries its project's priority; waiting jobs on the same machine / person go by it
assert.ok(Q.includes("hf,pr:r[0]===\"m\"?pplPri(p):3});"), "machine steps carry project priority, person queues do not (owner: only machines)");
assert.ok(Q.includes("wk=x=>[x.s.st||x.hf?0:1,x.pr||3,x.d0,x.k0,x.o0||0,x.rank]"), "a busy machine's waiting list goes by project priority first");
assert.ok(Q.includes("if(c0.cd&&after(c0.cd,c0.ck,x.d0,x.k0)){x.k=wk(x);(c0.W||(c0.W=mkH())).push(x);tok(c0);continue}"), "a step ready while its machine is busy waits in that machine's list");
assert.ok(Q.includes("x=qq.W.pop()") && Q.includes("fin(x);tok(qq)}"), "when the machine frees, the first waiting job goes");
assert.ok(!/s\.mac=|s\.who=/.test(Q), "priority never moves a job to another machine or person");
// shown on the board, in the plan and on Machine load
assert.ok(app.includes('data-pplpri="${esc(x.r.no)}"') && app.includes('id="ppl-prio"') && app.includes("${pplPrB(j)}<b>${esc(j.p)}</b>"), "board, plan window, machine load");
console.log("pplprio ok");
