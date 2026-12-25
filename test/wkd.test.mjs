// node test/wkd.test.mjs : Week's dispatch (owner 2026-12-12): list fixed in the Friday 9:30 meeting, week Friday to Thursday,
// met = mould base ready (Ready for dispatch step done, or dispatched) on or before the committed day, extras count only when met, taken off = missed unless the Director's customer hold
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
const ess = readFileSync(new URL("../netlify/ess.mjs", import.meta.url), "utf8");
const api = readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8");
const cut = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i > 0 && j > i, "missing " + a); return app.slice(i, j) };
const code = cut('let wkds=store.get("wkd"', "function wkdLog(").replace("function wkdPj(no){", "function wkdPj0(no){");
const pplAdd = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const pplDiff = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5);
const PJ = {};
const mk = (list) => new Function("store", "wkdPj", "pplAdd", "pplDiff", "dmy", "today", "curPlant", code + "return{wkdA,wkdSt,wkdScore,wkdPeriod,wkdExempt,get wkds(){return wkds}}")(
  { get: () => list, set: () => {} }, (no) => PJ[no] || { no, act: "", plant: "" }, pplAdd, pplDiff, (d) => d, () => "2026-12-12", "");
const F = mk([]);
// week = Friday to Thursday
assert.equal(F.wkdA("2026-12-11"), "2026-12-11"); // Friday
assert.equal(F.wkdA("2026-12-12"), "2026-12-11"); // Saturday
assert.equal(F.wkdA("2026-12-17"), "2026-12-11"); // Thursday
assert.equal(F.wkdA("2026-12-18"), "2026-12-18"); // next Friday
// states on Saturday 12 Dec
const t = "2026-12-12";
PJ.ZT1 = { no: "ZT1", act: "2026-12-11" }; PJ.ZT2 = { no: "ZT2", act: "2026-12-14" }; PJ.ZT3 = { no: "ZT3", act: "" }; PJ.ZT4 = { no: "ZT4", act: "" }; PJ.ZT5 = { no: "ZT5", act: "" }; PJ.ZT6 = { no: "ZT6", act: "" }; PJ.ZT7 = { no: "ZT7", act: "2026-12-12" };
assert.equal(F.wkdSt({ no: "ZT1", day: "2026-12-11" }, t), "ok");
assert.equal(F.wkdSt({ no: "ZT2", day: "2026-12-12" }, t), "late"); // out after its day
assert.equal(F.wkdSt({ no: "ZT3", day: "2026-12-11" }, t), "late"); // day passed, not out
assert.equal(F.wkdSt({ no: "ZT3", day: "2026-12-12" }, t), "due"); // today, not decided yet
assert.equal(F.wkdSt({ no: "ZT4", day: "2026-12-17" }, t), "plan");
assert.equal(F.wkdSt({ no: "ZT5", day: "2026-12-14", rm: { kind: "Other" } }, t), "rm");
assert.equal(F.wkdSt({ no: "ZT6", day: "2026-12-14", rm: { kind: "Customer hold", boss: true } }, t), "ex");
assert.equal(F.wkdSt({ no: "ZT6", day: "2026-12-14", rm: { kind: "Customer hold", boss: false } }, t), "rm", "only the Director's customer hold is not counted");
// score: 2 on time (1 committed + 1 extra), 1 late, 1 taken off; still due, later, extra not out and exempt are left out
const rec = { id: "2026-12-11", a: "2026-12-11", b: "2026-12-17", lock: { by: "D", at: "2026-12-11T05:00:00Z" }, items: [
  { no: "ZT1", day: "2026-12-11" }, { no: "ZT3", day: "2026-12-11" }, { no: "ZT4", day: "2026-12-17" }, { no: "ZT5", day: "2026-12-14", rm: { kind: "Other", why: "x" } },
  { no: "ZT6", day: "2026-12-14", rm: { kind: "Customer hold", boss: true } }, { no: "ZT7", day: "2026-12-12", add: { by: "D" } }, { no: "ZT2", day: "2026-12-13", add: { by: "D" } }] };
const s = F.wkdScore(rec, t, false);
assert.equal(s.n, 4); assert.equal(s.ok, 2); assert.equal(s.v, 50); assert.equal(s.all, 5, "listed and counted: committed (not exempt) + extras out on time"); assert.equal(s.out, 2);
// efficiency period: only locked lists, by committed day
const G = mk([rec, { id: "2026-12-04", a: "2026-12-04", b: "2026-12-10", items: [{ no: "ZT3", day: "2026-12-05" }] }]);
const p = G.wkdPeriod("2026-12-07", "2026-12-13", t); assert.equal(p.n, 3); assert.equal(p.ok, 2, "ZT1 + extra ZT7 on time, ZT3 late; late extra ZT2 and the unlocked week before are not counted");
assert.equal(G.wkdPeriod("2026-12-14", "2026-12-20", t).n, 1, "taken off ZT5 counts as missed on its day");
// wiring
assert.ok(app.includes("wkd:{id:x=>String(x.id)}") && api.includes('"wkd"'), "synced and stored on the server");
assert.ok(app.includes('<div id="homeWkd"></div>') && app.includes('W.innerHTML=h'), "strip at the top of Home for every user");
assert.ok(app.includes('const T=[["wkd","🚚 Week\'s dispatch"]]'), "Planning tab for everyone");
assert.ok(ess.includes("async function wkdFor(e)") && ess.includes("wkd, //") && my.includes("P.hero+wkdCard()"), "MY ZT card");
// never customer names or values on the strip, the page or the MY ZT card
const mod = cut('let wkds=store.get("wkd"', "/* Owner's Project Plan sheet");
assert.ok(!/\bcust\b|\.pa\b|pa\.value|budSum|fmt0|₹/.test(mod), "no customer or money in the week's dispatch code");
assert.ok(!/cust|value/.test(ess.slice(ess.indexOf("async function wkdFor"), ess.indexOf("async function me("))), "MY ZT gets project numbers only");
console.log("wkd ok");
// owner 2026-12-12 "only for planner (sarvesh) it is 40% of weightage"
{ const W = JSON.parse(app.match(/const EFF_WD0=(\{[^}]+\})/)[1].replace(/(\w+):/g, '"$1":')); assert.deepEqual(W, { pln: 40 }, "only the planner is scored on it, 40%") }
// owner 2026-12-12: "or auto hide after scrolling down", then "minimise is not required": folds by itself when scrolled down, opens at the top, no button
assert.ok(app.includes("if(one)return") && app.includes("one=wkdAuto||um") && /addEventListener\("scroll",[^]*?window\.scrollY<=4[^]*?wkdAuto=true[^]*?\{passive:true\}/.test(app), "folds when scrolled past, opens back at the top");
// owner 2026-12-16 "make this minimisable in mobile and pc": – folds to one line, ▾ opens, kept per user on this device; scrolling to the top does not re-open a minimised strip
assert.ok(app.includes('data-wkdmin="1"') && app.includes('data-wkdmin="0"') && app.includes('"zt.wkdMin."+') && app.includes("if(!wkdMinU())W.innerHTML"), "minimise button, remembered");
{ const f = app.slice(app.indexOf("function wkdStripHTML("), app.indexOf("/* Planning > 🚚 Week's dispatch */")); assert.equal((f.match(/\$\{WKD_MINB\}/g) || []).length, 2, "– on both full strips"); assert.equal((f.match(/\$\{WKD_MAXB\}/g) || []).length, 2, "▾ on both one-line strips") }
// why missed = the ERP's finding (owner 2026-12-12 option A); a Director/Admin correction shows the same way, with no name
{
  const cc = app.slice(app.indexOf("const WKD_CK="), app.indexOf("function wkdLog("));
  const plans = {}, pj = {}, st = {};
  const F2 = new Function("wkdSt", "wkdPj", "pplRec", "pplDiff", "dmy", "pplStepName", "DGEN", "key", "wkdInPl", "wkdRec", "esc", "pplFore", "pplIssues", "today",
    cc + "return{wkdCause0,wkdSteps,wkdCkL,wkdCkChip,wkdCauseV}")((it) => st[it.no] || "late", (no) => pj[no] || { no, act: "" }, (no) => plans[no] || null, pplDiff, (d) => d,
    (s) => s.plate ? s.op + " · " + s.plate : s.op, 1, (x) => String(x).toLowerCase(), () => true, () => null, (x) => String(x), () => ({}), () => [], () => t);
  const r = { id: "2026-12-04", a: "2026-12-04", lock: { at: "2026-12-04T05:00:00Z" } };
  plans.A = { steps: [{ id: "s1", op: "Raw steel received", dept: "Purchase", pe: "2026-11-20", done: "2026-11-20" }, { id: "s2", op: "Final grinding", plate: "Core", dept: "Grinding", who: "Vijay", pe: "2026-12-05", done: "2026-12-08" }, { id: "s3", op: "Bench work", dept: "Tool Room", pe: "2026-12-06", done: "2026-12-09" }] };
  let c = F2.wkdCause0({ no: "A", day: "2026-12-07" }, r, t);
  assert.equal(c.k, "dep"); assert.equal(c.dept, "Grinding", "first step over its plan decides"); assert.equal(c.over, 3);
  c = F2.wkdCause0({ no: "A", day: "2026-12-07", lk: { sd: { s2: "2026-12-08" }, fd: "2026-12-07", gaps: [] } }, r, t);
  assert.equal(c.dept, "Tool Room", "dates saved at the lock are used");
  assert.equal(F2.wkdCause0({ no: "A", day: "2026-12-07", lk: { fd: "2026-12-09", gaps: [] } }, r, t).k, "pl", "plan at lock already after the day = planning mistake");
  assert.equal(F2.wkdCause0({ no: "A", day: "2026-12-07", lk: { gaps: ["Stage 1: no one for Planning"] } }, r, t).k, "pl");
  plans.B = { steps: [{ id: "b1", op: "BOP receival", dept: "Purchase", pe: "2026-12-03", done: "2026-12-09" }] };
  assert.equal(F2.wkdCause0({ no: "B", day: "2026-12-07" }, r, t).k, "pv");
  pj.C = { no: "C", act: "", fin: "2026-12-06" }; assert.equal(F2.wkdCause0({ no: "C", day: "2026-12-08" }, r, t).k, "cu", "final data after the lock = customer");
  pj.D = { no: "D", act: "", oh: "2026-12-05" }; assert.equal(F2.wkdCause0({ no: "D", day: "2026-12-08" }, r, t).k, "cu");
  assert.equal(F2.wkdCause0({ no: "Z", day: "2026-12-08" }, r, t).k, "pl", "no plan at all = planning");
  const fx = F2.wkdCause0({ no: "A", day: "2026-12-07", cfix: { k: "dep", dept: "VMC", by: "Boss", why: "" } }, r, t);
  assert.equal(fx.k, "dep"); assert.equal(fx.dept, "VMC"); assert.ok(!F2.wkdCkChip(fx).includes("Boss"), "a correction shows like an ERP finding, no name");
  st.E = "ok"; assert.equal(F2.wkdCause0({ no: "E", day: "2026-12-07" }, r, t), null, "only missed projects get a cause");
  // owner 2026-12-25 "make it editable by Admin, but it should be seen as ERP finding": cause written on any row (Due too), shown like the ERP's, no name
  st.G = "due"; assert.equal(F2.wkdCauseV({ no: "G", day: "2026-12-07" }, r, t, false), null, "a Due row has no cause until one is written");
  const gw = F2.wkdCauseV({ no: "G", day: "2026-12-07", cfix: { k: "ot", why: "customer asked to hold", at: "x" } }, r, t, false);
  assert.equal(gw.why, "customer asked to hold"); assert.ok(F2.wkdCkChip(gw).includes("Other") && !F2.wkdCkChip(gw).includes("Boss"));
  assert.equal(F2.wkdCauseV({ no: "A", day: "2026-12-07", cfix: { k: "pl", why: "typed", at: "y" } }, r, t, true).why, "typed", "on a late row the written cause wins");
  assert.ok(!app.includes("data-wkdfix=") && app.includes('const wkdBoss=()=>isRole("Admin","Director")') && /wkdBoss\(\)\?`<button type="button" class="btn wkdib" data-wkdcz=/.test(app), "✎ on every row, Admin/Director only");
  assert.ok(/function wkdCzOpen\(no\)\{if\(!wkdBoss\(\)\)return;/.test(app) && app.includes("wkdCarryIn(a)"), "carried rows are written before saving a cause");
  assert.ok(!/it\.cfix\.by|cfix\.by/.test(app.slice(app.indexOf("function wkdHTML"), app.indexOf("function wkdXl("))), "who corrected is never shown");
}
console.log("wkd cause ok");
// owner 2026-12-12 ("every mould base will be decided a particular day to make the mould base ready"): met = READY by the day
{
  const re = /const WKD_RDY=(\/[^\n]+\/i);/.exec(app); assert.ok(re, "WKD_RDY");
  const R = eval(re[1]);
  assert.ok(R.test("Ready for dispatch") && !R.test("Dispatched") && !R.test("Delivered to customer") && !R.test("Pre assembly") && !R.test("Core assembly"), "only Ready for dispatch counts (owner 2026-12-13)");
  assert.match(app, /WKD_RDY\.test\(s\.op\|\|""\)/, "ERP reads the Ready for dispatch step");
  assert.doesNotMatch(app, /if\(out&&\(!rdy\|\|out<rdy\)\)rdy=out/, "Part B actual dispatch alone is not ready (owner 2026-12-13)"); assert.match(app, /if\(!rdy&&!hold\)hold="Ready for dispatch not ticked"/);
  assert.match(app, /<th>Ready on<\/th>/); assert.doesNotMatch(app, /<th>Actual dispatch<\/th><th>Result/);
  assert.match(ess, /\/\^ready for dispatch\/i\.test\(s\.op/, "MY ZT reads the Ready for dispatch step"); assert.match(ess, /let act = "";/);
  assert.match(my, /"Ready "\+dd\(it\.act\)/);
}
console.log("wkd ready ok");
// owner 2026-12-13: pick the day (Fri to Thu, day + date) for each project while adding
assert.match(app, /data-wkdaddd="\$\{esc\(x\.no\)\}"/, "day picker beside each project in Add projects");
assert.match(app, /day:\(sd&&sd\.value\)\|\|a/, "Add ticked uses the picked day");
assert.match(app, /x\.dataset\.wkdaddd\)\{const c=x\.closest\("\.wkda"\)\.querySelector\("\[data-wkdadd\]"\);if\(c\)c\.checked=true/, "picking a day ticks the project");
console.log("wkd add day ok");
// owner 2026-12-13: Home strip opens full even with no list yet; one line only after scrolling away
{ const f = app.slice(app.indexOf("function wkdStripHTML"), app.indexOf("/* Planning > 🚚 Week's dispatch */"));
  assert.match(f, /if\(!one\)return`<div class="wkdban"><div class="wkdt"><b class="wkdbig">🚚 This week's dispatch/, "empty week opens full");
  assert.match(f, /No list made for this week yet[\s\S]*return`<div class="wkdban wkd0 wkdmin">/, "one line only when folded");
  assert.match(app, /if\(window\.scrollY<=4\)wkdAuto=false;try\{h=wkdStripHTML\(\)\}/, "back at top on opening Home = open"); }
console.log("wkd open strip ok");
// owner 2026-12-13: add any project by hand: passed dates, all open, earlier (dispatched) ones; search looks at every project
assert.match(app, /data-wkdaddf="\$\{k\}"/); assert.match(app, /\["open","All open projects"\],\["all","All projects \(incl\. dispatched\)"\]/);
assert.match(app, /const F=q\?"all":wkdAddF,src=F==="all"\?wkdAllRows\(\):pplOpenRows\(\)/, "search covers every project");
assert.match(app, /function wkdAllRows\(\)\{const g=DGEN\+"\|"\+curPlant;/, "all projects cached per data change");
console.log("wkd add any ok");
// owner 2026-12-13 (live strip: passed dates shown on time, wrong steps): sheet-import ticks are not "ready"; dated open steps only; day + date on chips
assert.match(app, /s\.done&&s\.doneBy!=="Sheet import"&&WKD_RDY\.test/, "sheet import tick is not ready");
assert.match(ess, /s\.done && s\.doneBy !== "Sheet import" &&/, "MY ZT: sheet import tick is not ready");
assert.match(app, /if\(s\.done\|\|s\.hold\|\|!s\.pe\)return;/, "steps with no date are not the holding step");
assert.match(app, /const wkdDD=d=>wkdDay\(d\)\+" "\+dmy\(d\)\.slice\(0,5\)/); assert.match(app, /"was "\+wkdDD\(it\.day\)/);
assert.match(my, /dd=d=>dw\(d\)\+" "\+d\.slice\(8,10\)/);
console.log("wkd live fix ok");
// owner 2026-12-13: "after the lock" in the Cause column read as a wrong result: finding shown before the lock too (marked not counted), Correct for Admin/Director
assert.doesNotMatch(app, /<span class="note">after the lock<\/span>/);
assert.match(app, /const c=wkdCauseV\(it,r,t,miss\)/); assert.match(app, /\(list not locked yet: not counted\)/);
console.log("wkd cause before lock ok");
assert.match(app, /if\(!L\.length&&hasP&&!P\.act\)\{const rs=\(pplRec\(it\.no\)\.steps\|\|\[\]\)\.find\(x=>WKD_RDY\.test/, "Ready not ticked -> that step's department");
console.log("wkd ready cause ok");
// owner 2026-12-13: Admin corrects Ready / Dispatched / Delivered dates, first 5 days only (13-17 Dec 2026)
assert.match(app, /const WKD_DT_TILL="",WKD_DT_OPS=\["Ready for dispatch","Dispatched","Delivered to customer"\]/);
assert.match(app, /function wkdDtOk\(\)\{return wkdBoss\(\)&&\(!WKD_DT_TILL\|\|today\(\)<=WKD_DT_TILL\)\}/); // owner 2026-12-18 "Yes bring back": no end date
assert.match(app, /if\(v\)\{y\.done=v;y\.doneBy=me\.name;/, "a date saved by Admin counts as a person's tick");
console.log("wkd admin dates ok");
// owner 2026-12-13: Ready for dispatch -> Dispatched same day or max next day (setting dsp); owner 2026-12-19 "immediate activity": default 0
// (same day), values saved before (no dspV) read as 0; dispatch steps not on the person queue
assert.match(app, /dsp:s\.dspV&&s\.dsp!=null&&s\.dsp!==""\?Math\.max\(0,\+s\.dsp\):0,/);
assert.match(app, /if\(r&&\+s\.hrs&&!pplDspStep\(s\)\)E\.push/, "Dispatched / Delivered never queue behind the stores person's hours");
assert.match(app, /if\(pplIsDsp\(s\)\)\{ps=pplWdAdd\(d,T\.dsp\);pe=ps\}/, "linked re-dating uses the gap");
assert.match(app, /data-mc="dsp"/, "editable in Masters > Calendar & rules");
console.log("ready->dispatched gap ok");
// owner 2026-12-13: "reduce max possible verticle scrolling": one-line rows
assert.match(app, /\.wkdtb th,\.wkdtb td\{white-space:nowrap;/); assert.match(app, /data-wkddt="\$\{esc\(it\.no\)\}"[^>]*>📅<\/button>/);
console.log("wkd compact ok");
// owner 2026-12-18 "remaining projects of last week should automatically continue for present week, showing carry forward from last week"
{
  const cc = cut("function wkdCarry(", "const wkdCfT=");
  const recs = [{ id: "2026-12-11", a: "2026-12-11", items: [{ no: "A", day: "2026-12-14" }, { no: "B", day: "2026-12-15" }, { no: "C", day: "2026-12-15", rm: { kind: "Other" } }, { no: "D", day: "2026-12-16", cf: "2026-12-04", was: "2026-12-08" }] }];
  const pj = { B: { act: "2026-12-15" } }, saved = [];
  const G = new Function("wkdRec", "wkdPj", "pplAdd", "wkdA", "today", "me", "wkdEd", "key", "wkdGet", "wkdLog", "saveWkd", "wkdRedraw", "setTimeout", cc + "return{wkdCarry,wkdView,wkdCarryIn}")(
    (a) => recs.find((x) => x.id === a) || null, (no) => pj[no] || { no, act: "" }, pplAdd, () => "2026-12-18", () => "2026-12-18", { name: "Planner" }, () => G.ed, (x) => String(x).toLowerCase(),
    (a) => { let r = recs.find((x) => x.id === a); if (!r) { r = { id: a, a, items: [], log: [] }; recs.push(r) } return r }, () => {}, () => saved.push(1), () => {}, () => {});
  G.ed = false;
  assert.deepEqual(G.wkdCarry("2026-12-18").map((x) => [x.no, x.day, x.cf, x.was]), [["A", "2026-12-18", "2026-12-11", "2026-12-14"], ["D", "2026-12-18", "2026-12-11", "2026-12-08"]], "not ready, not taken off; first committed day kept");
  const v = G.wkdView("2026-12-18"); assert.equal(v.items.length, 2, "everyone sees them before the planner's ERP writes them"); assert.equal(recs.length, 1, "not written by a non-planner");
  assert.equal(G.wkdView("2026-12-11"), recs[0], "older weeks are not changed");
  G.ed = true; G.wkdCarryIn("2026-12-18"); const r = recs.find((x) => x.id === "2026-12-18");
  assert.equal(r.items.length, 2); assert.equal(r.cf.n, 2); assert.equal(saved.length, 1);
  G.wkdCarryIn("2026-12-18"); assert.equal(r.items.length, 2, "once a week: a removed carried project stays removed");
  // a carried one ticked ready before this week = "pv", not counted
  const F3 = mk([]); PJ.Q = { no: "Q", act: "2026-12-17" }; PJ.R = { no: "R", act: "2026-12-19" };
  assert.equal(F3.wkdSt({ no: "Q", day: "2026-12-18", cf: "2026-12-11" }, "2026-12-19"), "pv");
  assert.equal(F3.wkdSt({ no: "R", day: "2026-12-18", cf: "2026-12-11" }, "2026-12-19"), "late");
  // owner 2026-12-18: any project (carried or not) with Ready on before this Friday goes to last week's list only; a date in this week keeps it here
  PJ.S = { no: "S", act: "2026-12-15" }; PJ.T = { no: "T", act: "2026-12-18" };
  assert.equal(F3.wkdSt({ no: "S", day: "2026-12-18" }, "2026-12-19"), "pv");
  assert.equal(F3.wkdSt({ no: "S", day: "2026-12-16" }, "2026-12-19"), "ok", "on last week's own list it counts");
  assert.equal(F3.wkdSt({ no: "T", day: "2026-12-18" }, "2026-12-19"), "ok");
  assert.ok(app.includes('if(rdv&&rdv<r.a){const o=wkdRec(wkdA(rdv))') && ess.includes("if (act && (it.vc || act < a)) return;"), "✎ Dates moves it to that week; MY ZT hides it");
  assert.deepEqual([F3.wkdScore({ items: [{ no: "Q", day: "2026-12-18", cf: "2026-12-11" }] }, "2026-12-19").n], [0]);
  assert.ok(ess.includes("if (!w || !w.cf) {") && my.includes("it.cf?'<span"), "MY ZT shows the carried ones too");
}
console.log("wkd carry ok");
// owner 2026-12-25: Sales / Admin set a priority rank on the week's list, shown to all (strip, list, print, Excel, MY ZT)
{
  const ps = new Function(cut("const wkdPriSort=", "\n") + "return wkdPriSort")();
  const o = ps([{ no: "A" }, { no: "B", pri: 2 }, { no: "C" }, { no: "D", pri: 1 }]).map((x) => x.it.no + x.i);
  assert.deepEqual(o, ["D3", "B1", "A0", "C2"]); // ranked first, the rest as added, original index kept for the row buttons
  assert.match(cut("const wkdPriOk=", "\n"), /isRole\("Admin","Director","Sales"\)/);
  assert.match(cut("function wkdSetPri(", "\nfunction"), /R\.forEach\(\(x,i\)=>\{x\.pri=i\+1\}\)/); // ranks stay 1..N with no gaps
  assert.match(app, /data-wkdpri=/); assert.match(app, /wkdPriB\(it\)\}\$\{ic\}/); // list box + strip chip mark
  assert.match(ess, /pri: it\.vc \? 0 : \+it\.pri \|\| 0/); assert.match(my, /★\$\{\+it\.pri\}/); // MY ZT card
}
