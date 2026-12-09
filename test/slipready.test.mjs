// node test/slipready.test.mjs: the full payslip from ERP data alone (owner 2026-12-05): payroll workbook overtime rule,
// PT / ESIC without ticks and no PF / ESIC / PT for trainees from Dec 2026, "missing" marks on the slip, Slip readiness on HR > Salary
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../public/hr-calc.js";
const H = globalThis.HRC;
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
const ess = readFileSync(new URL("../netlify/ess.mjs", import.meta.url), "utf8");

// ---------- overtime: salary / 26 / shift hours; up to 30,000 weekly off x1.5, holiday single (owner 2026-12-05); above it single ----------
const ot = (from, mins) => ({ kind: "ot", from, tFrom: "18:00", tTo: "20:00", status: "Approved", fin: { mins } });
const L = [ot("2026-12-02", 120), ot("2026-12-06", 120), ot("2026-12-25", 60)]; // Wednesday, Sunday (weekly off), Christmas (holiday)
const mon = (rate, emp, set, m) => H.month(m || "2026-12", { emp: { code: "E1", plant: "P2", ...emp }, rec: { d: {} }, leaves: L.map((a) => m ? { ...a, from: m + a.from.slice(7) } : a), hols: ["2026-12-25"], sal: { type: "Monthly", rate }, set: set || {}, upto: "2026-12-31" });
let R = mon(25000);
assert.equal(R.ot.wb, true); assert.deepEqual([R.ot.split.n, R.ot.split.wo, R.ot.split.hol], [120, 120, 60]);
// hour 113: 2 h + 2 h x1.5 + 1 h on a holiday (single) = 6 h worth
assert.equal(R.ot.amt, Math.round(25000 / 26 / 8.5) * 6);
R = mon(35000); assert.equal(R.ot.split.single, true); assert.equal(R.ot.amt, Math.round(35000 / 26 / 8.5) * 5, "Plant 2 above 30,000: single rate for all 5 hours");
R = mon(35000, { plant: "P1" }); assert.equal(R.ot.split.single, false); assert.equal(R.ot.amt, Math.round(35000 / 26 / 8.5) * 6, "Plant 1 sheet: weekly off 1.5x at every salary");
R = mon(25000, { otm: "2" }); assert.equal(R.ot.wb, false); assert.equal(R.ot.amt, Math.round(25000 / 26 / 8.5) * 5 * 2, "own rate on the Employee master still wins (hour as the workbook, owner 2026-12-09)");
R = mon(25000, {}, { otPay: 1.5 }); assert.equal(R.ot.wb, false, "a company rate HR picked still wins");
R = mon(25000, {}, { otPay: "wb" }); assert.equal(R.ot.wb, true);
R = mon(25000, {}, {}, "2026-11"); assert.equal(R.ot.wb, false, "before Dec 2026 the old single rate");
assert.equal(H.otRateOf({ otPay: "wb" }, {}), 1);
// a day wage counts as 26 days a month
R = H.month("2026-12", { emp: { code: "E1" }, rec: { d: {} }, leaves: [ot("2026-12-02", 60)], hols: [], sal: { type: "Daily", rate: 800 }, set: {}, upto: "2026-12-31" });
assert.equal(R.ot.amt, Math.round(800 * 26 / 26 / 8.5));

// ---------- PF / ESIC / PT from Dec 2026 ----------
const R0 = H.month("2026-12", { emp: { code: "E1" }, rec: { d: {} }, leaves: [], hols: [], sal: { type: "Monthly", rate: 18000 }, set: {}, upto: "2026-12-31" });
const lab = (S) => S.ded.map((d) => d[0].replace(/ \(.*/, ""));
let S = H.slip(R0, { pf: true, esic: false, pt: false, gender: "Male" });
assert.deepEqual(lab(S), ["PF", "ESIC", "Professional tax"], "PT and ESIC without ticks; PF follows its tick");
S = H.slip(R0, { pf: true, esic: true, pt: true, trainee: true }); assert.deepEqual(S.ded, [], "trainee: no PF, ESIC or PT");
S = H.slip(R0, { pf: false, gender: "Female" }); assert.deepEqual(lab(S), ["ESIC"], "women up to 25,000 pay no PT");
const Rn = H.month("2026-11", { emp: { code: "E1" }, rec: { d: {} }, leaves: [], hols: [], sal: { type: "Monthly", rate: 18000 }, set: {}, upto: "2026-11-30" });
assert.deepEqual(lab(H.slip(Rn, { pf: true })), ["PF"], "November: ticks only, PT off");

// ---------- missing marks ----------
const emp = { code: "E1", name: "Sample Worker", uan: "", pan: "NA", esic: "", doj: "2025-01-01" };
S = H.slip(R0, { pf: true, emp, pstate: "wait", canYes: true });
assert.deepEqual(S.miss.map((x) => x[0]), ["uan", "pan", "esi", "days", "payout", "can"]);
let doc = H.slipDoc([{ sl: S, emp }], { co: "Zoom Technologies" });
assert.match(doc, /⚠ Missing<\/td>/); assert.match(doc, /Missing or not final yet/); assert.match(doc, /Payout ⚠/); assert.match(doc, /\(running\)/);
S = H.slip(R0, { pf: true, emp, pstate: "off" }); assert.ok(S.miss.some((x) => x[0] === "payout" && /switch is off/.test(x[1])));
S = H.slip(R0, { pf: true, emp, pstate: "wait", final: true }); assert.deepEqual(S.miss, [], "paid date entered: final, no marks");
doc = H.slipDoc([{ sl: S, emp, payDt: "2027-01-07" }], {}); assert.match(doc, /07-Jan-2027/); assert.doesNotMatch(doc, /Missing or not final/);
assert.deepEqual(H.slip(R0, { pf: true }).miss.map((x) => x[0]), ["days"], "no employee given: no detail marks (old callers)");

// ---------- helpers + Slip readiness ----------
assert.equal(H.isTrainee({ etype: "Trainee / apprentice" }), true); assert.equal(H.isTrainee({ etype: "Probation" }), false);
assert.equal(H.canYes({ can: "Yes" }), true); assert.equal(H.canYes({ can: "No" }), false);
assert.equal(H.poutState(null, null, "2026-12"), "off"); assert.equal(H.poutState({ live: true, from: "2027-01" }, null, "2026-12"), "off");
assert.equal(H.poutState({ live: true }, { ok: { per: {} } }, "2026-12"), "ok"); assert.equal(H.poutState({ live: true }, {}, "2026-12"), "wait");
assert.equal(H.payDtOf({ payDt: { "P2|2026-12": "2027-01-07" } }, "P2", "2026-12"), "2027-01-07"); assert.equal(H.payDtOf({}, "P1", "2026-12"), "");
const k = H.slipReady({ emp: { ...emp, can: "Yes", mobile: "" }, sal: null, R: R0, sl: null, pstate: "wait", pf: false });
assert.deepEqual(k, ["nosal", "nomark", "nocan", "pout", "uan", "pan", "bank", "mob", "nopf"]);
assert.deepEqual(H.slipReady({ emp: { etype: "Trainee", uan: "", pan: "ABCDE1234F", bank: "1", ifsc: "X", mobile: "9" }, sal: {}, pf: false }), [], "trainee: UAN and PF not asked");

// ---------- screens ----------
assert.ok(app.includes('id="salReady"') && app.includes("function renderSalReady") && app.includes("data-paydt") && app.includes("data-rel=") && app.includes("data-unrel="), "Slip readiness box on HR > Salary");
assert.ok(app.includes('["can","Canteen cut from salary","yesno"]') && app.includes('"canteenyesno"'), "Canteen Yes/No on the Employee master and its import");
assert.ok(app.includes('id="ot-add"') && app.includes('["wb","Payroll workbook rule"]'), "HR adds overtime; workbook rule in the company list");
assert.ok(app.includes("...slipCtx(e,m)") && app.includes("payDt:H.payDtOf("), "HR slip gets the context and the paid date");
assert.ok(ess.includes("slipx: payOn ?") && my.includes("D.slipx"), "MY ZT slip gets the same");
console.log("slipready ok");
assert.ok(my.includes("const slipHeld=") && my.includes("once HR releases it") && my.includes("if(!s||slipHeld(s))return"), "MY ZT: final slip only after HR releases the month");
console.log("release ok");
// the workbook cuts a weekly off between two absent days: sandwich on from Dec 2026 unless the employee has their own rule
{ const d = { "05": { st: "A" }, "07": { st: "A" } }; for (let i = 1; i <= 31; i++) { const k = String(i).padStart(2, "0"); if (!d[k] && k !== "06") d[k] = { st: "P" }; }
  const run = (m, emp) => H.month(m, { emp: { code: "E1", ...emp }, rec: { d: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v])) }, leaves: [], hols: [], sal: { type: "Monthly", rate: 31000 }, set: { wo: [0] }, upto: m + "-31" });
  assert.equal(run("2026-12").sum.sandwich, 1, "Sun 6 Dec between absent Sat 5 and Mon 7 is cut");
  assert.equal(run("2026-12", { rules: { sandwich: 0 } }).sum.sandwich, 0, "own rule wins"); }
console.log("sandwich ok");
// HR's "Pay double (emergency)" on one overtime: that entry at 2x, the rest as usual (owner 2026-12-05)
{ const L2 = [ot("2026-12-02", 120), { ...ot("2026-12-25", 60), fin: { mins: 60, x2: 1 } }];
  const m = (rate, set) => H.month("2026-12", { emp: { code: "E1", plant: "P2" }, rec: { d: {} }, leaves: L2, hols: ["2026-12-25"], sal: { type: "Monthly", rate }, set: set || {}, upto: "2026-12-31" }).ot;
  assert.equal(m(25000).amt, Math.round(25000 / 26 / 8.5) * (2 + 2), "2 h normal + 1 h holiday paid double");
  assert.equal(m(35000).amt, Math.round(35000 / 26 / 8.5) * (2 + 2), "double even above 30,000");
  assert.equal(m(25000, { otPay: 1, wbFrom: "off" }).amt, Math.round(25000 / 31 / 8.5 * 2 + 25000 / 31 / 8.5 * 2), "company single rate: that hour still double"); }
assert.ok(app.includes("data-otx2=") && app.includes("x2:1") && app.includes("paid double: emergency"), "Overtime check: Pay double (emergency) tick, reason needed");
console.log("double ok");

// ---------- owner 2026-12-09: PF / ESIC opt-out, comp off or overtime pay (never both), slip wording ----------
{ const e = { code: "E9", plant: "P2", etype: "Permanent", pan: "X", bank: "1", ifsc: "I", mobile: "9" };
  const R0 = H.month("2026-12", { emp: e, rec: { d: {} }, leaves: [], sal: { type: "Monthly", rate: 18000 }, set: {}, upto: "2026-12-31" });
  const sl = H.slip(R0, { pf: true }), so = H.slip(R0, { pf: true, pfOut: true, esiOut: true });
  assert.ok(sl.ded.some((d) => /^PF/.test(d[0])) && sl.ded.some((d) => /^ESIC/.test(d[0])));
  assert.ok(!so.ded.some((d) => /^(PF|ESIC)/.test(d[0])), "opted out: no PF, no ESIC");
  assert.deepEqual(H.slipReady({ emp: e, sal: {}, R: R0, sl, pf: false }).filter((k) => /uan|esi|nopf/.test(k)), ["uan", "esi", "nopf"]);
  assert.deepEqual(H.slipReady({ emp: e, sal: {}, R: R0, sl: so, pf: false, pfOut: true, esiOut: true }).filter((k) => /uan|esi|nopf/.test(k)), [], "no UAN / ESI / PF tick flags when opted out");
  const rec = { d: { "03": { st: "P", in: "08:30", out: "18:30" } } }, L = [{ kind: "ot", status: "Approved", from: "2026-12-03", tFrom: "08:30", tTo: "18:30", fin: { mins: 600 } }];
  const mk = (otm) => H.slip(H.month("2026-12", { emp: { ...e, otm }, rec, leaves: L, sal: { type: "Monthly", rate: 18000 }, set: { wo: [4] }, upto: "2026-12-31" }), {});
  const paid = mk("1"); assert.equal(paid.days.coff, 0, "overtime paid: no Coff Days"); assert.ok(paid.ot.amt > 0);
  const co = H.month("2026-12", { emp: { ...e, otm: "co" }, rec, leaves: [{ ...L[0], fin: { mins: 600, co: 1 } }], sal: { type: "Monthly", rate: 18000 }, set: { wo: [4] }, upto: "2026-12-31" });
  const cs = H.slip(co, {}); assert.equal(cs.days.coff, 1, "comp-off staff: Coff Days"); assert.ok(!cs.ot || !cs.ot.amt, "and no overtime pay");
  const doc = H.slipDoc([{ sl: paid, emp: { name: "A" } }], { logo: "" });
  assert.match(doc, /<td>Overtime<\/td>/); assert.doesNotMatch(doc, /Overtime \(/); assert.match(doc, /Gross Salary</); assert.doesNotMatch(doc, /Gross Payable Salary|\(CTC\)/); }
assert.match(app, /id="sf-\$\{k\}"/); assert.match(app, /\["pfOut","PF opted out"\],\["esiOut","ESIC opted out"\]/);
console.log("optout ok");
// ---------- owner 2026-12-09: the running slip is a till-today figure ----------
{ const e = { code: "E8", plant: "P2" }, rec = { d: {} }; for (let i = 1; i <= 9; i++) rec.d[String(i).padStart(2, "0")] = i === 5 ? { st: "A" } : { st: "P", in: "08:30", out: "18:30" };
  const live = H.slip(H.month("2026-12", { emp: e, rec, leaves: [], sal: { type: "Monthly", rate: 31000 }, set: { wo: [4] }, upto: "2026-12-09" }), {});
  assert.equal(live.days.ahead, 22); assert.equal(live.days.payable, 8, "9 days so far, 1 absent"); assert.equal(live.pay, 8000, "paid only for days up to today");
  assert.match(H.slipDoc([{ sl: live, emp: { name: "A" } }], {}), /<td>8 \(till today\)<\/td>/);
  const done = H.slip(H.month("2026-12", { emp: e, rec, leaves: [], sal: { type: "Monthly", rate: 31000 }, set: { wo: [4] }, upto: "2027-01-05" }), {});
  assert.equal(done.days.ahead, 0); assert.equal(done.days.payable, null); }
/* MY ZT "Opportunity to earn" = maximum earnable: the whole month, not the till-today slip (owner 2026-12-09) */
{ const e = { code: "E8", plant: "P2" }, rec = { d: {} }; for (let i = 1; i <= 9; i++) rec.d[String(i).padStart(2, "0")] = i === 5 ? { st: "A" } : { st: "P", in: "08:30", out: "18:30" };
  const R = H.month("2026-12", { emp: e, rec, leaves: [], sal: { type: "Monthly", rate: 31000 }, set: { wo: [4] }, upto: "2026-12-09" });
  assert.equal(H.slip(R, {}).pay, 8000, "running slip: till today"); assert.equal(H.slip(R, { whole: true }).pay, 30000, "whole month less the 1 absent day");
  const tc = my.slice(my.indexOf("function totCard"), my.indexOf("function poutCard")); assert.match(tc, /mySlip\(calc\(\),\{whole:true\}\)/); }
console.log("live ok");
