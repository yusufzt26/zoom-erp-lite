// node test/latefair.test.mjs : a late step counts against a person only once it has reached them (owner 2027-01-02
// "what if his steps never reached to him at right time start", "can we show both to them", scores "Yes" "For ranking")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const pplDiff = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5);
const pplAdd = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const m = app.match(/function pplFair\(p,s,c\)\{[\s\S]*?return o\}/);
assert.ok(m, "pplFair");
let LINKS;
const pplNb = (p) => ({ LK: { L: LINKS }, by: new Map(p.steps.map((s) => [s.id, s])) });
const pplFair = eval("(" + m[0] + ")");
const A = { id: "a", ps: "2026-12-20", pe: "2026-12-22", done: "" }, B = { id: "b", ps: "2026-12-23", pe: "2026-12-24", done: "" }, p = { steps: [A, B] };
LINKS = new Map([["b", ["a"]]]);
// earlier step still open: waiting, not the person's delay
assert.equal(pplFair(p, B, "2027-01-02").o.length, 1);
// earlier step done in time: due = planned end
A.done = "2026-12-22"; let f = pplFair(p, B, "2027-01-02");
assert.equal(f.o.length, 0); assert.equal(f.due, "2026-12-24"); assert.equal(f.cl, 0);
// earlier step done 30 Dec (7 days after B's planned start): B due 31 Dec (same 1 planned day after)
A.done = "2026-12-30"; f = pplFair(p, B, "2027-01-02");
assert.equal(f.cl, 7); assert.equal(f.due, "2026-12-31");
// looked at on a date before the earlier step was done: still waiting then
assert.equal(pplFair(p, B, "2026-12-28").o.length, 1);
// no earlier step: planned end
LINKS = new Map(); assert.equal(pplFair(p, B, "2027-01-02").due, "2026-12-24");
// every score uses it
for (const s of ['const du=s.done<=s.pe?s.pe:pplFair(p,s,s.done).due', 'const f=pplFair(p,s,t);if(f.o.length)o.wait++', 'const f=pplFair(p,s,b);if(!f.o.length&&f.due<b)lt++',
  'lt=pplSt(s,t)==="late"&&(f=>!f.o.length&&f.due<t)(pplFair(p,s,t))', 'add("insp",!!s.done&&s.done<=du', 'add("ccd",!!s.done&&s.done<=du'])
  assert.ok(app.includes(s), s);
// My tasks: own delay and waiting in separate columns, with a line of who they wait for
assert.ok(app.includes('["late","My delay"],["wait","Waiting for earlier step"]'));
assert.ok(app.includes("My delay · ${nl}") && app.includes("Waiting for earlier step · ${nw}"));
assert.ok(app.includes("repeat(5,minmax(200px,1fr))") && app.includes("repeat(5,82vw)"));
console.log("latefair ok");
