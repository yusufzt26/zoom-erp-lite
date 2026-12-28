// HOD board (owner 2026-12-19): programmer on "Programs to hand over" and person on department work are pick lists; both lists have search + person filter
import assert from "node:assert";import fs from "node:fs";
const app=fs.readFileSync(new URL("../app.html",import.meta.url),"utf8");
assert.ok(app.includes("<td>${pplHodPgmCell(p,s,PG)}</td>"), "programmer cell is a pick list");
assert.ok(app.includes("const tg=ps?`${p.id}|${ps.id}|who`:`${p.id}|${s.id}|pgm`;"), "change goes on the plate's programming step, else the VMC step");
assert.ok(app.includes('if(kind){const a=L.find(([,x])=>kind.test(x.op||""));if(a)return a[1]}'), "roughing -> roughing programming, finishing -> finishing programming");
assert.ok(/pplPickSel\([^`]*PL,s\.who,`data-hoded="\$\{id\}\|who"/.test(app), "department work person is a pick list");
assert.ok(!app.includes('list="pplhd-pe"'), "old typed person box gone");
assert.ok(app.includes('pplHodFilt("Programmer","ppl-hod1-q"') && app.includes('pplHodFilt("Person","ppl-hod3-q"'), "search + filter on both lists");
assert.ok(app.includes('<input id="ppl-hod2-q" type="search"'), "search on Machines this shift");
assert.ok(app.includes('m.kind==="pgm"?"programmer"'), "planner sees programmer changes on the Board");
assert.ok(app.includes("function pplPickFill(el)"), "options filled only when the list is touched (speed)");
// search: every typed word must be in the row
const hit=new Function("return "+app.match(/const pplHodHit=(\(q,\.\.\.a\)=>\{[^\n]*?\});/)[1])();
assert.ok(hit("fin","ZT2391","Top Plate","VMC finishing","Pramesh") && hit("zt23 pra","ZT2391","Top","VMC","Pramesh") && !hit("bin","ZT2391","Top","VMC","Pramesh") && hit("","x"));
