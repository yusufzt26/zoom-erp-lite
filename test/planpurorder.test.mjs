// node test/planpurorder.test.mjs : planning order steps (owner 2026-12-13 "purchase department and activity auto selection is not selecting correct"):
// Steel order / VMC child part order / BOP order are Purchase steps and take the Stage 1 "Material purchase" person, not "Material order"
// (a Design person in the owner's Project Plan sheet); masters saved before are moved too; Data check gives wrong-department steps back in one click
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
for (const op of ["Steel order", "VMC child part order", "BOP order"]) {
  assert.ok(app.includes(`["${op}","Purchase","mpur"`), op + " follows Material purchase");
  assert.ok(!app.includes(`["${op}","Purchase","mord"`), op + " no longer on Material order");
}
const m = app.match(/const pplMordFix=(L=>[^\n]*);\n/);
assert.ok(m, "pplMordFix");
const fix = eval(m[1]);
const L = [["Steel order", "Purchase", "mord"], ["BOM", "Design", "pre"], ["Odd", "Design", "mord"], ["VMC child part order", "Purchase", "mord", 1]];
assert.deepEqual(fix(L), [["Steel order", "Purchase", "mpur"], ["BOM", "Design", "pre"], ["Odd", "Design", "mord"], ["VMC child part order", "Purchase", "mpur", 1]]);
const ok = [["BOM", "Design", "pre"]];
assert.equal(fix(ok), ok, "unchanged list kept as is");
assert.ok(app.includes("function pplRenSet(T){T.pre=pplMordFix(T.pre);"), "saved masters moved on read");
assert.ok(app.includes("function pplDeptFix(p,T,EB){") && app.includes('id="ppl-deptfix"') && app.includes('if(t.id==="ppl-deptfix"){pplDeptFixAll();return}'), "Data check one-click fix");
assert.ok(app.includes('const C=idx("emps:pplDP",emps,()=>new Map())'), "department people kept per click");
console.log("planpurorder ok");
