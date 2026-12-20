// node test/efficiency.test.mjs : Dashboard > Efficiency (owner 2026-12-08): role scores from the owner's weightage sheet, periods, working hours
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i > 0 && j > i, "missing " + a); return app.slice(i, j) };
const code = cut("const EFF_R=[", "const effPoJw=");
const pplAdd = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const pplDays = (a, b) => { const L = []; let d = a; for (let i = 0; i < 400 && d <= b; i++) { if (new Date(d + "T00:00:00Z").getUTCDay() !== 0) L.push(d); d = pplAdd(d, 1) } return L };
const dayOf = v => String(v).slice(0, 10);
const pplOffK = () => ({ w: 0, h: new Set(["2026-01-26"]) }), DGEN = 0;
const mk = M => new Function("M", "pplDays", "pplAdd", "dayOf", "pplOffK", "DGEN", code + "return{EFF_R,effW,effL,effLbl,effBand,effPeriod,effWd,effHrs,effWh,effCfg}")(M, pplDays, pplAdd, dayOf, pplOffK, DGEN);
const F = mk({});
// owner's sheet: every role adds to 100
F.EFF_R.forEach(R => assert.equal(R[3].filter((m) => m[0] !== "wd" && m[0] !== "pdi").reduce((a, m) => a + m[2], 0), 100, R[2] + " weights add to 100"));
F.EFF_R.forEach(R => assert.equal(R[3].some((m) => m[0] === "wd"), R[0] === "pln", R[2] + ": week's dispatch only for the planner (owner 2026-12-12)"));
assert.deepEqual(F.EFF_R.map(r => r[2]), ["Purchaser", "Store", "HR", "Project person", "Planner", "Sales", "HOD", "QC"]);
const lbl = (r, k, M) => { const f = M ? mk(M) : F, R = f.EFF_R.find(x => x[0] === r); return f.effLbl(r, R[3].find(m => m[0] === k)) };
assert.equal(lbl("pur", "rq"), "Request to PO sent the same day");
assert.equal(lbl("pur", "rqw"), "No request waiting over 3 working days for a PO");
assert.equal(lbl("hr", "lv"), "Leave and gate pass in 4 hours, advance the same day, kaizen in 24 hours");
assert.equal(lbl("hod", "req"), "Purchase requests approved within 2 working hours");
assert.equal(lbl("qc", "rca"), "RCA approved within 3 working days");
assert.equal(lbl("pur", "rq", { eff: { l: { "pur.rq.d": 2 } } }), "Request to PO sent within 2 working days", "limits from settings change the wording");
{ const G = mk({ eff: { w: { "sal.win": 35, "sal.lost": 0 } } }), R = G.EFF_R.find(x => x[0] === "sal"); assert.equal(G.effW("sal", R[3].find(m => m[0] === "win")), 35); assert.equal(G.effW("sal", R[3].find(m => m[0] === "lost")), 0) }
// periods
assert.deepEqual([F.effPeriod("w", 0, "2026-12-08").a, F.effPeriod("w", 0, "2026-12-08").b], ["2026-12-07", "2026-12-13"], "week Monday to Sunday");
assert.deepEqual([F.effPeriod("m", -1, "2026-12-08").a, F.effPeriod("m", -1, "2026-12-08").b], ["2026-11-01", "2026-11-30"]);
assert.deepEqual([F.effPeriod("q", 0, "2026-12-08").a, F.effPeriod("q", 0, "2026-12-08").b], ["2026-10-01", "2026-12-31"]);
assert.deepEqual([F.effPeriod("q", 1, "2026-12-08").a, F.effPeriod("q", -3, "2026-12-08").a], ["2027-01-01", "2026-01-01"]);
assert.deepEqual([F.effPeriod("y", 0, "2026-12-08").a, F.effPeriod("y", 0, "2026-03-08").a], ["2026-04-01", "2025-04-01"], "year April to March");
// working days: Sunday off, same day = 0
assert.equal(F.effWd("2026-12-05", "2026-12-07"), 1, "Saturday to Monday is 1 working day");
assert.equal(F.effWd("2026-12-07", "2026-12-07"), 0);
// working hours 9-18 India time, Sunday off
assert.equal(F.effWh("2026-12-07T04:30:00Z", "2026-12-07T06:30:00Z"), 2, "10:00 to 12:00 IST");
assert.equal(F.effWh("2026-12-05T11:30:00Z", "2026-12-07T04:30:00Z"), 2, "Sat 17:00 to Mon 10:00 = 1 h + 0 (Sunday) + 1 h");
assert.equal(F.effBand(85)[0], "Excellent"); assert.equal(F.effBand(69)[0], "Needs a push");
// wiring
assert.ok(app.includes('<button type="button" data-dtab="eff" aria-pressed="false">Efficiency</button>'), "Efficiency tab on the Dashboard");
assert.ok(app.includes('if(dashTab==="eff"){') && app.includes("P.innerHTML=effHTML();effWire(P);return}"), "tab renders for every user");
assert.ok(app.includes("j.pb.finAt=new Date().toISOString()"), "Final data date entry time kept");
assert.ok(app.includes("const pplPW=()=>") && !app.includes("PPL_PW."), "planner weights come from Efficiency settings");
console.log("efficiency ok");
// rights (owner 2026-12-08 "personal dashboard and efficiency should be an option admin to define user and rights")
assert.ok(app.includes('["Dashboard","mydash","My dashboard (own work and what to clear)","v"],["Dashboard","eff","Efficiency score (View = own score; Edit = change weights and limits)","ve"]'), "Dashboard rows in Users & rights");
assert.ok(app.includes('["eff.team","Efficiency: see their team\'s scores"') && app.includes('["eff.all","Efficiency: see everyone\'s scores"'), "team / everyone levels");
{ const dd = new Function(cut("const dashDef=", "Object.keys(ROLE_RIGHTS)") + "return{dashDef,dashAdd}")();
  assert.deepEqual(dd.dashDef("Staff"), ["mydash.view", "eff.view"]);
  assert.deepEqual(dd.dashDef("HOD"), ["mydash.view", "eff.view", "eff.team"]);
  assert.deepEqual(dd.dashDef("Director"), ["mydash.view", "eff.view", "eff.team", "eff.all", "eff.edit"]) }
assert.ok(app.includes('u.rights.includes("v3")?u.rights.filter(k=>ALL_KEYS.includes(k)):dashAdd(') && app.includes('u.rights=[...arr,"v2","v3",'), "rights saved before keep the job defaults; saving marks v3");
assert.ok(app.includes('(v==="dash"&&(isBoss()||has("mydash.view")||has("eff.view")||has("dbco.view")||has("dbemp.view")||otdSee()||toolSee()))'), "Dashboard page needs one of the rights");
assert.ok(app.includes('const effSeeAll=()=>!!me&&has("eff.all")') && app.includes('const effCanEd=()=>!!me&&has("eff.edit")'), "levels come from rights");
console.log("efficiency rights ok");
// speed 2026-12-13: effWd counts from a running total of working days; same answer as walking day by day (Sunday off, holiday, 400-day cap)
{ const H = new Set(["2026-01-26"]), walk = (a, b) => { const L = []; let d = pplAdd(a, 1); for (let i = 0; i < 400 && d <= b; i++) { const w = new Date(d + "T00:00:00Z").getUTCDay(); if (w !== 0 && !H.has(d)) L.push(d); d = pplAdd(d, 1) } return L.length };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, day = () => new Date(Date.UTC(2016, 0, 1) + Math.floor(rnd() * 4300) * 864e5).toISOString().slice(0, 10);
  for (let i = 0; i < 3000; i++) { const a = day(), b = rnd() < .5 ? day() : pplAdd(a, Math.floor(rnd() * 900)); assert.equal(F.effWd(a, b), b <= a ? 0 : walk(a, b), a + " to " + b) }
  assert.equal(F.effWd("2026-01-24", "2026-01-27"), 1, "Sunday and the 26 Jan holiday left out") }
