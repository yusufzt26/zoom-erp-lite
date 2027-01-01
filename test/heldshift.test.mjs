// node test/heldshift.test.mjs : a started machine job (running or on hold) goes on to the shift running now (owner 2027-01-01 "if one operator holds
// job running on machine, and start doing next job and his shift is finished, the hold job is it transfered to next shift opertaor and machine shift?")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const grab = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i + 1); assert.ok(i > 0 && j > i, a); return app.slice(i, j); };
const q0 = grab("function pplQueue0(", "function pplQueueApply(");
// the queue keeps 1 h of a started, not done job in the shift now when its planned hours end before it; its dates and the machine's free-from stay
assert.match(q0, /NS=pplNowSlot\(SH\),NW=pplAdd\(today\(\),-7\)/);
assert.match(q0, /if\(s\.st&&!s\.opDone&&r\[0\]==="m"&&String\(s\.st\)\.slice\(0,10\)>=NW&&seg\.length&&after\(NS\.d,NS\.k,seg\[seg\.length-1\]\[0\],seg\[seg\.length-1\]\[1\]\)\)/);
const carry = q0.slice(q0.indexOf("STARTED JOB GOES ON"), q0.indexOf("fin(x);tok(qq)}"));
assert.ok(!/qq\.cd=|end\.set\(|R\.set\(/.test(carry), "carry must not move the machine's free-from, the step's end or its dates");
// the cached queue is worked out again when the shift changes
assert.match(app, /function pplQueue\(over\)\{if\(over\)return pplQueue0\(over\);const k=DGEN\+"\|"\+today\(\)\+"\|"\+pplNowKey\(\);/);
// the ERP copy for MY ZT / shop PC: a Plant 2 job started before the shift is "started earlier by …" and shows without a new Allot
const build = grab("function opjBuild(", "function opjRun(");
assert.match(build, /else if\(!JWM&&!j\.urg&&j\.st&&j\.sid\)\{[^\n]*x\.kept=1;x\.al=1;/);
// pplNowSlot: the shift running now (a night shift that started yesterday counts for yesterday), else the next to start
const fn = grab("function pplNowSlot(", "const pplNowKey=");
const run = (SH, now) => new Function("SH", "NOW", "RD", `const Date=class extends RD{constructor(...a){super(...(a.length?a:[NOW]))}};
  const today=()=>"2027-01-01",pplAdd=(iso,n)=>{const d=new RD(iso+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};${fn};return pplNowSlot(SH)`)(SH, now, Date);
const SH = [["Day", "08:00", "19:00"], ["Night", "19:00", "06:00"]], at = (h, m) => new Date(2027, 0, 1, h, m).getTime();
assert.deepEqual(run(SH, at(10, 0)), { d: "2027-01-01", k: 0 });
assert.deepEqual(run(SH, at(19, 30)), { d: "2027-01-01", k: 1 });
assert.deepEqual(run(SH, at(2, 0)), { d: "2026-12-31", k: 1 });
assert.deepEqual(run(SH, at(7, 0)), { d: "2027-01-01", k: 0 }, "between shifts: the next one");
console.log("heldshift ok");
