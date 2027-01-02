// node test/plandisp.test.mjs : dispatched projects leave planning (owner 2026-12-12 "how to clear checks and gaps for old project which
// have already dispatch ... because it was planned in the planner").
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
const W = body("function pplShutWhy(p,v){", "function pplShutMap(");
assert.ok(W.includes("if(p.shut)") && W.includes("if(v&&v.done)") && W.includes('v.st==="Cancelled"') && W.includes('s.g==="post"&&s.done&&/^dispatched$|deliver/i'), "closed = planner closed, project dispatched / completed, cancelled, or Dispatched step done");
// a closed plan leaves every open list
assert.ok(body("function pplOpenRows(){", "\n").includes("!pplShutMap().has(key(r.no))"), "Board, Data check, Gantt");
assert.ok(app.includes("function pplMyList(){const t=today(),ED=pplEd(),out=[],T=pplSet(),PG=new Map();pplLive().forEach("), "My tasks");
assert.ok(app.includes('const M=[];pplLive().forEach(p=>(p.steps||[]).forEach(s=>{if(!s.done&&s.ps&&s.ps<=t&&pplMine(s))'), "Plan steps to close");
assert.ok(app.includes("let n=0;pplLive().forEach(p=>(p.steps||[]).forEach(s=>{if(!s.done&&!s.hold&&pplMine(s)"), "menu badge");
assert.ok((app.match(/L=\[\](?:,OD=\[\])?;pplLive\(\)\.forEach\(p=>\(p\.steps\|\|\[\]\)\.forEach\(s=>\{if\(s\.done\|\|s\.hold\|\|!pplHodIn\(pplStepDept\(s,T\),dep\)\)return;/g) || []).length === 2, "HOD board list + priority");
assert.ok(app.includes(".filter(x=>x===over||!pplShut(x));"), "machine queue");
assert.ok(app.includes("else if(!s.done&&!sh&&pplSt(s,t)===\"late\"){const f=pplFair(p,s,t);") && app.includes("(s.done||!sh)&&(key(s.who)===k"), "never late now in People / My score");
assert.ok(app.includes("const pplOpenSet=()=>{const pl=curPlant;return new Set(pjAll().filter(r=>(!r.v.done||r.v.rw)&&!pplShutMap().has(key(r.no))&&"), "least-busy counts");
// ways to close: plan window button, Data check ticks, Board > Closed with Reopen
const S = body("async function pplShutSet(nos,on,why){", "const pplChkSel");
assert.ok(S.includes("if(!pplShutOk())return") && S.includes("await zAsk(") && S.includes("p.shut={by:me.name,at,why:") && S.includes("delete p.shut") && S.includes("pplPut(p)"), "asks first, saved on the live plan, reopen");
assert.ok(app.includes('id="ppl-shut"') && app.includes('id="ppl-reopen"') && app.includes("🔒 Plan closed: ${esc(SW)}"), "plan window");
assert.ok(app.includes("Planned dispatch has passed") && app.includes('id="ppl-shutsel"') && app.includes("data-pplck="), "Data check ticks");
assert.ok(app.includes('["shut","Closed (dispatched)",SR.length,""]') && app.includes("data-pplreopen="), "Board > Closed (dispatched)");
console.log("plandisp ok");
