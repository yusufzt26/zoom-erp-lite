// node test/payout.test.mjs : monthly payout rules of both plants and the daily production log points (public/hr-calc.js), sample people only
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
new Function(readFileSync(new URL("../public/hr-calc.js", import.meta.url), "utf8"))();
const H = globalThis.HRC;
const fig = { sale: 1000000, cogs: 400000, pct: 25, ctc: 100000 };
// the pot: (sale − COGS) × 25 % − CTC − 8 % inflation = 42,000 left; CPP 20 % and IPP 40 % of it
const T = H.potOf(fig, H.poutSet({}, "P1"));
assert.deepEqual([T.contrib, T.budget, T.infl, T.left, T.cpp, T.ipp, T.pot], [600000, 150000, 8000, 42000, 8400, 16800, 25200]);
assert.equal(H.potOf({ ...fig, pct: 35 }, H.poutSet({}, "P1")).pct, 30, "budget % stays within 25 to 30");
assert.equal(H.potOf({ ...fig, pct: 20 }, H.poutSet({}, "P1")).pct, 25);
assert.equal(H.potOf({ ...fig, ctc: 200000 }, H.poutSet({}, "P1")).pot, 0, "nothing left over: no payout, never below 0");
assert.equal(H.poutSet({}, "P1").rule, "p1"); assert.equal(H.poutSet({}, "P2").rule, "p2"); assert.equal(H.poutSet({ rule: "p1" }, "P2").rule, "p1");
// break-even sale: 400,000 + 108,000 ÷ 25 % = 832,000 (owner 2026-12-06); at that sale nothing is left, ₹1 above adds 15 % (25 % × 60 %)
assert.equal(T.be, 832000); assert.equal(H.potOf({ ...fig, sale: 832000 }, H.poutSet({}, "P1")).pot, 0); assert.equal(T.perL, 15);
// attendance points on days short of the payout days
assert.deepEqual([-1, 0, 1.5, 2, 2.5, 3, 3.5, 4, 6].map(H.pslab), [4, 2, 2, 1, 1, 0.5, 0.5, 0, 0]);

// Plant 1 style: 63 % (15,876) to operators by production points; B is an operator and a supervisor, so keeps 50 % and the other half
// goes to the other supervisor of GD (S). The other 37 % by weightage, part = 9,324 ÷ 4 = 2,331; T has 20 pay days of 25 so gets 4,662 × 20 ÷ 25 = 3,730
// (as the November 2026 sheet); the 932 not paid to T goes back by attendance points (S 2, Q 4 for an extra day: 155 a point)
const P1x = { ...fig, people: [
  { id: "A", by: "prod", dept: "GD", score: 300 }, { id: "B", by: "prod", sup: 1, dept: "GD", score: 100 }, { id: "C", by: "prod", dept: "GD", score: 0 },
  { id: "S", w: 1, sup: 1, dept: "GD", tot: 25, act: 25, pay: 30 }, { id: "T", w: 2, dept: "Office", tot: 25, act: 20, pay: 20 }, { id: "Q", w: 1, dept: "Store", tot: 25, act: 26, pay: 31 }] };
let R = H.payout(P1x, {}, "P1"); // within the pot (default, owner 2026-12-06)
assert.equal(R.direct, 15876); assert.equal(R.part, 2331); assert.equal(R.z, 155);
assert.deepEqual(Object.fromEntries(Object.entries(R.rows).map(([k, v]) => [k, v.amt])), { A: 11907, B: 1985, C: 0, S: 4626, T: 3730, Q: 2951 });
assert.equal(R.rows.S.supx, 1985); assert.equal(R.rows.Q.pts, 4); assert.equal(R.rows.T.pts, 0);
// the Google Sheet uncapped (exact: 1): share × pay days ÷ payout days also above 100 % (S 2,331 × 30 ÷ 25 = 2,797, Q 2,890),
// attendance value = (9,417 paid by days − 9,324 shares) ÷ 6 points = 16
R = H.payout(P1x, { exact: 1 }, "P1"); assert.equal(R.z, 16);
assert.deepEqual(Object.fromEntries(Object.entries(R.rows).map(([k, v]) => [k, v.amt])), { A: 11907, B: 1985, C: 0, S: 4814, T: 3730, Q: 2954 });
// points of lines with no operator's name count in the total (the sheet's "Operator" row), and that money is not paid: A 300 of 600 points
assert.equal(H.payout({ ...P1x, unnamed: 200 }, {}, "P1").rows.A.amt, 7938);
{ const t = Object.values(H.payout(P1x, {}, "P1").rows).reduce((a, q) => a + q.amt, 0); assert.ok(t <= 25200 && t >= 25190, "within the pot (rupee rounding): " + t); }
// a supervisor-operator with no other supervisor in the department keeps it all
R = H.payout({ ...fig, people: [{ id: "A", by: "prod", sup: 1, dept: "GD", score: 1 }, { id: "Q", w: 1, tot: 25, act: 25, pay: 30 }] }, {}, "P1");
assert.equal(R.rows.A.amt, 15876);
// a supervisor who also runs machines and has a weightage gets both shares, as the sheet paid (owner 2026-12-03): 15,876 + 9,324 ÷ 2
R = H.payout({ ...fig, people: [{ id: "A", by: "prod", sup: 1, w: 1, dept: "GD", score: 1, tot: 25, act: 25, pay: 25 }, { id: "Q", w: 1, tot: 25, act: 25, pay: 25 }] }, {}, "P1");
assert.equal(R.rows.A.amt, 15876 + 4662); assert.equal(R.rows.Q.amt, 4662);

// Plant 2 style: value of one weightage = 8,400 ÷ 8 + 16,800 ÷ 8 = 3,150. VMC (3 people, 9,450) by hours share less 10 % of the gap to the top,
// the 315 left back by attendance points; CAM alone takes its 6,300; others weightage × value × days ÷ payout days + 315 a point
R = H.payout({ ...fig, people: [
  { id: "V1", w: 1, by: "vmc", tot: 25, act: 25, score: 200 }, { id: "V2", w: 1, by: "vmc", tot: 25, act: 23, score: 100 }, { id: "V3", w: 1, by: "vmc", tot: 25, act: 25, score: 0 },
  { id: "C1", w: 2, by: "cam", tot: 25, act: 25, score: 30 }, { id: "O1", w: 1, tot: 25, act: 20 }, { id: "O2", w: 2, tot: 25, act: 25 }] }, {}, "P2");
assert.equal(R.val, 3150); assert.equal(R.tw, 8);
assert.deepEqual(Object.fromEntries(Object.entries(R.rows).map(([k, v]) => [k, v.amt])), { V1: 6510, V2: 2940, V3: 0, C1: 6300, O1: 2520, O2: 6930 });
assert.equal(R.total, 25200);
assert.equal(H.payout({ ...fig, tw: 10, people: [{ id: "O2", w: 2, tot: 25, act: 25 }] }, {}, "P2").val, 840 + 1680, "total weightage typed by the Director wins");

// daily production log points
assert.equal(H.plogPts("gd", { str: 1000, ang: 10, set: 8, rej: 100 }), 2480, "(1000 × 1.2 + 10 × 4) × 2 for 8 settings; rejection ₹ is not cut (owner 2026-12-03)");
assert.deepEqual([0, 5, 6, 12, 18, 25, 30].map(H.setF), [1, 1, 2, 3, 4, 5, 6]);
assert.equal(H.plogPts("gd", { str: 1000, set: 8, sdod: 1 }), 1200, "the Setting DOD typed in the sheet wins over the settings count");
assert.equal(H.plogPts("vmc", { prog: 7, sett: 1, d2: 2 }, 0.85), 8.5); assert.equal(H.plogPts("vmc", { prog: 7, sett: 1, d2: 2, dod: 1 }, 0.85), 10, "the line's own factor wins");
assert.equal(H.plogPts("cam", { hrs: 3, dod: 4 }), 12);
const S = H.plogScores([{ kind: "vmc", plant: "P2", date: "2026-10-03", rows: [{ op: "E1", prog: 5 }, { opn: "Sunil", prog: 2 }] }, { kind: "cam", plant: "P2", date: "2026-10-04", rows: [{ op: "E1", hrs: 2, dod: 3 }] },
  { kind: "vmc", plant: "P2", date: "2026-11-01", rows: [{ op: "E1", prog: 9 }] }, { kind: "vmc", plant: "P1", date: "2026-10-03", rows: [{ op: "E1", prog: 9 }] }], "2026-10", "P2", (x) => x.op || "");
assert.deepEqual(S.by.E1, { gd: 0, vmc: 5, cam: 6, rows: 2 }); assert.deepEqual(S.bad, { Sunil: 1 }); assert.equal(S.rows, 3);
console.log("payout tests passed");
