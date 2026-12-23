// node test/plannersimple.test.mjs : planner simpler screens (owner 2026-12-23 "ALL 7", then "EXCLUDE 5")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
// 1 + 2: plan cards send / remove many
for (const s of ["function pplCardBtns(S)", "data-pcall=\"out\"", "data-pcall=\"rm\"", "data-pcsel=", "data-pcbar=\"out\"", "data-pcbar=\"rm\"", "function pplOutManyWin(W,L)", "async function pplRmMany(W,L)"])
  assert.ok(app.includes(s), s);
assert.ok(app.includes("const pplCanOut=s=>!!s&&!s.done&&!s.st&&!s.out&&!pplNoOut(s.op)"), "never programming, done, started or already outside");
assert.ok(app.includes("pplCanRm=s=>!!s&&!s.done&&!pplIsPdi(s)"), "done steps and the PDI report stay");
assert.ok(!/class="pplco/.test(app.slice(app.indexOf("function pplCardsHTML"), app.indexOf("function pplCardsHTML") + 4000)), "no Outside button on every card line any more");
assert.ok(app.includes('await zAsk(`Remove ${L.length} step'), "remove many asks first");
assert.ok(app.includes('L.forEach(s=>{pplLog(p,"Removed step "+pplStepName(s))'), "one Removed step line per step (VMC roughing removals are read back)");
// 3: machine busy / down until
for (const s of ["const pplMBusy=()=>", "function pplMBusyWin(m)", "data-pplmbusy=", 'pplMBusy().forEach(b=>pplMBusyDays(b).forEach(d=>fixed("m|"+b.mac,d,full)))', 'BZ.set("m|"+b.mac,pplWd(pplAdd(b.to,1)))', "x.mbusy=(store.get(\"plset\",null)||{}).mbusy||[];"])
  assert.ok(app.includes(s), s);
assert.ok(app.includes("function pplMBusyWin(m){if(!pplMlAll())return;"), "only planner / Admin set a machine busy");
// 4: Machine load top folded
assert.ok(app.includes('<span class="am pplmlt"><button type="button" class="btn am-tog"'), "Tools menu");
assert.ok(app.includes("const pplHow=x=>`<details class=\"pplfold\">") && app.includes('<details class="pplfold pplhcd"'), "help + project colours fold");
// 5 left out (owner "EXCLUDE 5"): the planning tabs stay as they are
assert.ok(!app.includes("data-pplmore"), "no More menu on the planning tabs");
// 6: history keeps people's lines, folds the automatic ones
{const a = app.indexOf("const pplLogAuto="), src = app.slice(a, app.indexOf("\n", app.indexOf("const pplLog=(p,what)=>")));
 const me = { name: "SARVESH" }, pplLog = new Function("me", src + ";return pplLog")(me), p = { log: [] };
 for (let i = 0; i < 150; i++) { p.log.push({ at: "2026-12-1" + (i % 10) + "T00:00:00Z", by: "X", what: "Linked steps: " + i }); }
 for (let i = 0; i < 120; i++) pplLog(p, "Done step " + i);
 const auto = p.log.filter(l => /^Linked steps/.test(l.what)).length, human = p.log.filter(l => /^Done step/.test(l.what)).length;
 assert.equal(human, 120, "every person's line kept"); assert.ok(auto <= 60, "only the newest automatic lines kept"); }
assert.ok(app.includes("function pplHistHTML(log)") && app.includes("automatic date change"), "History folds automatic lines");
// 7: planner pages hidden on screen, To approve + Purchase request kept
assert.ok(app.includes('const PLN_OFF=["rmast","rates","preg","pinv","stock","jw"];'), "pages hidden for the planner");
assert.ok(app.includes("(PLN_OFF.includes(v)&&plnOnly())") && app.includes('!pgmOnly()&&!plnOnly()&&["req","buy","po","saved","appr"]'), "can() + Home Purchase tab");
assert.ok(app.includes('P.hidden=plnOnly()||') && app.includes('if(plnOnly())$("#homeFlow").hidden=true;'), "Home pending items + purchase cycle");
assert.ok(!/PLN_OFF=\[[^\]]*"(todo|req)"/.test(app), "To approve + Purchase request stay");
console.log("ok");
