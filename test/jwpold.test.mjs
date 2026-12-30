// node test/jwpold.test.mjs : clear old Plant 1 RFQs and jobs (owner 2026-12-28 "for old RFQ and jobs give option to start and done, to close")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const src = app.slice(app.indexOf("const JWP_PL="), app.indexOf("let jwpV="));
// Start with no machine = running (Planned · running tab), status says so
const stage = new Function(src.match(/const jwpStage=[^\n]*/)[0].replace(/^const jwpStage=/, "return "))();
assert.equal(stage({ st: "2026-12-28T08:00:00Z" }), "pl");
assert.equal(stage({ st: "x", done: "y" }), "done");
assert.equal(stage({}), "data");
assert.ok(src.includes('if(jp.st)return["Running · no machine"'), "status of an old job started without a machine");
// old rows (received over JWP_OLD days) with no machine get ▶ Start / ✓ Done; Undo with no machine takes back Start too
assert.ok(app.includes("const JWP_OLD=7;") && app.includes("const jwpOld=r=>jwAge(r.c)>JWP_OLD;"));
assert.ok(/const od=!jp\.mac&&\(ED\|\|ok\)&&jwpOld\(r\)/.test(app), "Start / Done shown on old jobs with no machine");
assert.ok(app.includes('else if(a==="undo"){delete jp.done;delete jp.doneBy;if(!jp.mac)delete jp.st}'));
// Hold / Start again on old jobs with no machine too (Hold came in PR #704)
assert.ok(/const od=!jp\.mac[^\n]*b\("hold","⏸ Hold"\)[^\n]*b\("re","▶ Start again"\)|const od=!jp\.mac[^\n]*b\("re","▶ Start again"\)[^\n]*b\("hold","⏸ Hold"\)/.test(app), "old job with no machine can be held");
assert.ok(src.includes('if(jp.st&&jp.ph)return["On hold · "'), "hold status with no machine");
// Close of a completed old job: Admin / Director only, asks with a reason and the money dropped, keeps what it changed for Reopen
const cj = app.slice(app.indexOf("async function jwpCloseJob("), app.indexOf("async function jwpReopenJob("));
assert.ok(cj.includes("if(!jwpClOk())") && cj.includes("await jwpAskX(") && cj.includes("Still to invoice") && cj.includes("C.jwpCl={") && cj.indexOf("C.jwpCl={") < cj.indexOf("jwClose(C,"));
assert.ok(app.includes('const jwpClOk=()=>!!me&&isRole("Admin","Director");'));
// Reopen undoes jwClose: outs cut back, oldBilled restored, closed marks removed
const rj = app.slice(app.indexOf("async function jwpReopenJob("), app.indexOf("function jwpClosedRows("));
const c = { no: "Z/9", cust: "A", outs: [{ qty: [1, 0] }], lines: [{ desc: "A", qty: 2 }, { desc: "B", qty: 1, oldBilled: 1 }] };
{ const jwOutPend = c => c.lines.map((l, i) => Math.max(0, (+l.qty || 0) - c.outs.reduce((a, o) => a + (+o.qty[i] || 0) + (+((o.rej || [])[i]) || 0), 0)));
  const before = JSON.stringify(c);
  c.jwpCl = { n: c.outs.length, ob: c.lines.map(l => l.oldBilled ?? null) };
  const P = jwOutPend(c); c.outs.push({ qty: [0, 0], rej: P, closed: true }); c.lines[0].oldBilled = 1; c.lines[1].oldBilled = 2; c.closedAt = "d"; c.closedBy = "x"; c.closedNote = "n";
  const fn = new Function("c", "jwLbl", "zAsk", "jwpClOk", "saveJw", "renderPpl", "toast", "jwins", `return (${rj.replace("async function jwpReopenJob(no)", "async function(no)")})("Z/9")`);
  await fn(c, x => x.no, async () => true, () => true, () => {}, () => {}, () => {}, [c]);
  assert.equal(JSON.stringify(c), before, "Reopen puts the inward back as it was"); }
// old RFQ: ✕ Close as Lost with a reason, stage kept for ↺ Reopen; whole list no close-all button (owner removed "Close N shown")
const cr = app.slice(app.indexOf("async function jwpCloseRfq("), app.indexOf("async function jwpReopenRfq("));
assert.ok(cr.includes("await jwpAskX(") && cr.includes("LOST_WHY") && cr.includes('D.jwpCl={') && cr.includes('D.stage="Lost"'));
assert.ok(app.includes("jwpRfqOld(x.d)?`<button"), "Close only on old RFQs");
assert.ok(!/Close (all|\$\{[^}]+\} shown)/.test(app.slice(app.indexOf("function jwpEnqHTML("), app.indexOf("let jwpV="))));
console.log("ok");
// ★ marks (owner 2026-12-28 "yes"): only marked rows close, one confirm, same rights, no mark-all / close-all
{const s = app.slice(app.indexOf("const JWP_STAR=new Set();"), app.indexOf("async function jwpCloseRfq("));
 assert.ok(s.includes("const jwpStarJ=r=>jwpClOk()&&jwpOld(r)&&!r.c.closedAt") && s.includes("const jwpStarQ=d=>jwpRfqOk()&&jwpRfqOld(d)"));
 const cj = s.slice(s.indexOf("async function jwpStarCloseJobs("), s.indexOf("async function jwpStarCloseRfqs("));
 assert.ok(cj.includes("if(!jwpClOk())") && cj.includes("await jwpAskX(") && cj.includes("c.jwpCl={") && cj.indexOf("c.jwpCl={") < cj.indexOf("jwClose(c,"), "marked jobs keep Reopen data");
 const cq = s.slice(s.indexOf("async function jwpStarCloseRfqs("));
 assert.ok(cq.includes("if(!jwpRfqOk())") && cq.includes("await jwpAskX(") && cq.includes("d.jwpCl={"));
 assert.ok(!/mark all|select all|Mark all/i.test(s), "no mark-all button");
 assert.ok(app.includes("${jwpStarBar()}${jwpFlHTML(R,EQ,MS)}${jwpSetHTML(MS)}${body}") && app.includes("<td>${i+1}${jwpStarJ(r)}</td>") && app.includes("<td>${i+1}${jwpStarQ(x.d)}</td>"));}
console.log("jwpold stars ok");
