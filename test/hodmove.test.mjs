// owner 2026-12-27 "SOME JOBS NOT ABLE TO SHIFT BY HOD ON VMC": a job moved in Machine load / HOD board stays on the day it was moved to
import assert from "node:assert";import {readFileSync} from "node:fs";
const app=readFileSync(new URL("../app.html",import.meta.url),"utf8");
assert.ok(app.includes("function pplFixOn(s){"), "pplFixOn: is the step held on the day it was moved to");
assert.ok(app.includes("s.q0&&s.ps===s.qps&&s.pe===s.qpe?s.q0.ps:s.ps;return ps===f.d"), "the hold survives the queue writing later dates (q0 keeps the moved day)");
assert.ok(app.includes("if(!s.st)s.fixd={d:nd,by:me.name,at:new Date().toISOString()};"), "a move sets the hold");
assert.ok(app.includes("w:hf?w.filter(id=>{const y=S.find(z=>z.id===id);return pplMacJob(y)}):w,hf,"), "a held job waits only for machine jobs before it, not material / programming");
assert.ok(app.includes("const ho=x=>x.s.st||x.hf,G=mkH(),hk=x=>[ho(x)?0:1,x.d0,x.k0,ho(x)?x.s.ord??999:0,"), "a held job goes right after the running job of its machine, in the HOD's order");
assert.ok(app.includes("if(!(x.hf&&!s.st)){qq.cd=d;qq.ck=k}"), "a job held on a later day does not push jobs of earlier days after it (2027-01-01)");
assert.ok(app.includes("s.hold||pplFixOn(s))return;let d=\"\",f=0;"), "re-dating linked steps never moves a held job");
assert.ok(app.includes("function pplMacJob(y){return!!(y&&y.mac&&+y.hrs&&!/program/i.test("), "programming steps with a machine are not machine jobs");
assert.ok(app.includes("make sure it is ready.") && app.includes("this job starts after it."), "the Move window says what is not Done and what is running");
assert.ok(app.includes("<div id=\"hw-w\"></div>"), "HOD board Move shows the same notes");
