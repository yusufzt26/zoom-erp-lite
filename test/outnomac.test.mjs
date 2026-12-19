// node test/outnomac.test.mjs : an outside (outsourced) step asks for no machine (owner 2026-12-19: "outsource activity is done at vendor end,
// and is handled by projects or planner directly, we cannot allot machine to outsource job").
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
const W = body("function pplStepWin(no,sid,inPlan,opt){", "\ndocument.addEventListener(");
// step window: machine + hours boxes hidden while Send outside is ticked; person = planner / projects
assert.ok(W.includes('id="pps-macf"${s.out?" hidden":""}') && W.includes('id="pps-hrsf"${s.out?" hidden":""}'), "machine and hours hidden for an outside step");
assert.ok(W.includes('["#pps-macf","#pps-hrsf","#pps-hrsg"].forEach(x=>{const e=q(x);if(e)e.hidden=o})'), "ticking Send outside hides them at once");
assert.ok(W.includes('"Handled by (planner / projects)"') && W.includes("pr=(p.s1||{}).plan"), "person box becomes the planner / projects person");
assert.ok(W.includes("if(!nOut)s.who=bw") && W.includes("if(nOut&&s.out&&bw)s.who=bw"), "shop person kept to bring it back in, box name saved after");
// plan check, Quick fill, next-step line
assert.ok(app.includes('if(mt&&L.some(s=>!s.mac&&!s.out))add("g",`${c}: no machine picked`)'), "plan check does not ask a machine for outside steps");
assert.ok(app.includes('${s.out?`<td colspan="2"><span class="chip"') && app.includes('if(s.out&&(x==="mac"||x==="hrs"))return;s[x]=F[x]') && app.includes('if(s.out&&(f==="mac"||f==="hrs"))return;'), "Quick fill shows the vendor, Set / copy-down skip machine and hours");
assert.ok(app.includes('${k.out?` · 🚚 outside'), "next step says outside, not 'machine not set yet'");
assert.ok(app.includes('!s.st&&!s.out&&!(+s.hrs)&&H.has(s.op)'), "Fill machines + hours leaves outside steps alone");
console.log("outnomac ok");
