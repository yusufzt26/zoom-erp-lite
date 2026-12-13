// node test/planpurorder.test.mjs : planning order steps (owner 2026-12-13 "purchase department and activity auto selection is not selecting correct",
// chose "Material order box = Purchase only"): Steel order / VMC child part order / BOP order follow Stage 1 Material order, which takes Purchase people only;
// Data check gives wrong-department Stage 1 boxes and open steps to the right department in one click (older plans had a Design person there)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
for (const op of ["Steel order", "VMC child part order", "BOP order"]) assert.ok(app.includes(`["${op}","Purchase","mord"`), op + " follows Material order");
assert.ok(app.includes('mord:["Shubham"]'), "Material order team default = Purchase");
assert.ok(app.includes("team=team.filter(n=>pplInDeptOk(n,rd,pl,EB,1));if(!team.length)team=DP"), "Stage 1 purchase jobs suggest Purchase people");
assert.ok(app.includes("function pplDeptFix(p,T,EB){") && app.includes("r.s1=S1;return r}"), "fix covers Stage 1 boxes and steps");
assert.ok(app.includes('id="ppl-deptfix"') && app.includes('if(t.id==="ppl-deptfix"){pplDeptFixAll();return}'), "Data check one-click fix");
assert.ok(app.includes('const C=idx("emps:pplDP",emps,()=>new Map())'), "department people kept per click");
console.log("planpurorder ok");
