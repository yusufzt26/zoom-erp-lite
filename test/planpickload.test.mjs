// node test/planpickload.test.mjs : planning picks (owner 2026-12-11): a picked person's open projects shown under the pick,
// and each step's person kept inside the step's department (Purchase steps get a Purchase person)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
// 1. open load of a picked person
assert.ok(app.includes("function pplLoadOf(n,k,skip,open){") && app.includes("function pplPersonLoadHTML(n,k,skip){"), "load helpers");
assert.ok(app.includes("${!same&&v?pplPersonLoadHTML(v,k,p.id):\"\"}"), "Stage 1: a name other than the suggested one shows its open projects");
assert.ok(app.includes('<span id="pps-load">') && app.includes('if(e.target.id==="pps-who")'), "step window: person's open projects, live while typing");
assert.ok(app.includes("if(skip&&key(p.id)===key(skip))return;if(!open.has(key(p.id)))return;"), "only other open projects counted");
// 2. department rule
assert.ok(app.includes("function pplDeptPeople(d,pl){") && app.includes("function pplInDeptOk(n,d,pl,EB,strict){"), "department helpers");
assert.ok(app.includes("who:pplS1For(s1,a[2],a[1],a[0],p.plant)"), "template: Stage 1 name only when in the step's department");
assert.ok(app.includes("L=(L||[]).filter(n=>pplInDeptOk(n,s.dept,pl,EB,1));if(!L.length)L=DP"), "least busy of the step's department");
assert.ok(app.includes("team=team.filter(n=>pplInDeptOk(n,rd,pl,EB,1));if(!team.length)team=DP"), "Stage 1 purchase jobs suggest Purchase people");
assert.ok(app.includes('add("p",`${n}: not in ${d} (${where})`)'), "Data check flags a step given to another department");
assert.ok(/const pplDeptKeys=d=>\{[^}]*\/program\/i/.test(app), "Programmer department left to the CAM rule");
console.log("planpickload ok");
