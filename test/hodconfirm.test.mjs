// node test/hodconfirm.test.mjs : "Operators say done, please confirm" on the HOD board (owner 2026-12-27, VMC HOD Vishwas got Tool Room
// bench work + assembly: ZT2444 WEAR PLATE Assembly, ZT2415, ZT2391). Each HOD sees only their department's Done presses; the shop PC
// no longer lists steps with no plan date, and warns before a step is started while an earlier step of the plate is open.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stepWait } from "../netlify/ess.mjs";
const rd = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const app = rd("../app.html"), ess = rd("../netlify/ess.mjs"), floor = rd("../public/floor.html");

// the strip is filtered by the picked department, and other departments get it too
assert.match(app, /if\(s\.opDone&&!s\.done&&pplDeptIs\(pplStepDept\(s,T\),pplHodDep\)\)OD\.push/);
assert.match(app, /if\(s\.opDone\)OD\.push\(\{p,s\}\)/);
assert.match(app, /const od=\/prog\|cam\|vmc\|machin\/i\.test\(dep\)\?"":pplHodOdHTML\(OD\)/);
assert.ok(!/if\(s\.opDone&&!s\.done\)OD\.push/.test(app), "no unfiltered strip left");
// department work keeps a step the operator said done even when its plan dates are far off or empty
assert.match(app, /if\(!s\.opDone&&!s\.gt&&!\(s\.pe&&s\.pe<t\)&&!\(s\.ps&&s\.ps<=lim\)\)return/);

// shop PC: a step with no plan date is not "due" (ZT2444 child part plate had no dates: '' <= tomorrow was true)
assert.match(ess, /OR \(coalesce\(s->>'ps',''\)<>'' AND s->>'ps'<=\$2\)/);
assert.match(ess, /job\.wait && !b\.anyway/);
assert.match(floor, /b\.anyway=1/); assert.match(floor, /Waits for/);

// stepWait
const P = (ops, done = []) => ops.map((op, i) => ({ id: "s" + i, op, plate: "WEAR PLATE", g: "op", done: done.includes(i) ? "2026-12-20" : "" }));
let S = P(["VMC roughing", "Bench work", "Feature inspection", "Assembly"]);
assert.equal(stepWait(S, S[3]), "VMC roughing", "ZT2444: assembly waits for the first open step");
assert.equal(stepWait(S, S[0]), "", "first step of the plate waits for nothing");
S = P(["VMC roughing", "Bench work", "Assembly"], [0, 1]); assert.equal(stepWait(S, S[2]), "");
S = P(["VMC finishing", "Gun drilling", "Bench work"], [0]); assert.equal(stepWait(S, S[2]), "", "bench: VMC finishing OR gun drilling");
S = P(["VMC finishing", "Gun drilling", "Bench work"], []); assert.equal(stepWait(S, S[2]), "VMC finishing");
S = P(["VMC finishing", "Gun drilling", "Final grinding"], [0]); assert.equal(stepWait(S, S[2]), "Gun drilling", "or-rule only for bench work");
S = [...P(["VMC roughing", "Assembly"]), { id: "o", op: "VMC roughing", plate: "CORE PLATE", g: "op", done: "" }];
assert.equal(stepWait(S, S[0]), ""); assert.equal(stepWait(S, S[2]), "", "other plates don't count");
assert.equal(stepWait(S, { id: "x", op: "Ready for dispatch", g: "post", plate: "" }), "", "not a plate step");
assert.equal(stepWait(null, S[1]), "");
console.log("hodconfirm ok");
