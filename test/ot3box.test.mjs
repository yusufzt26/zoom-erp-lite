// node test/ot3box.test.mjs : extra working hours in three boxes on the Employee master (owner 2026-12-27):
// 1. regular day (emp.otm), 2. weekly off (emp.otmWo), 3. holiday work (emp.otmHol); each company rate / own rate / comp off
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../public/hr-calc.js";
const H = globalThis.HRC;
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
const ess = readFileSync(new URL("../netlify/ess.mjs", import.meta.url), "utf8");

// a weekly off / holiday box never set follows the regular-day box (records saved before the split keep working)
assert.equal(H.otmOf({ otm: "co" }, "wo"), "co"); assert.equal(H.otmOf({ otm: "1.5" }, "hol"), "1.5");
assert.equal(H.otmOf({ otm: "co", otmWo: "" }, "wo"), "", "a box set to company rate stays company rate");
assert.equal(H.otmOf({ otm: "", otmHol: "co" }, "hol"), "co"); assert.equal(H.otmOf({ otm: "", otmHol: "co" }, "n"), "");
assert.equal(H.otKind({ st: "WO" }), "wo"); assert.equal(H.otKind({ off: true }), "wo"); assert.equal(H.otKind({ st: "H" }), "hol"); assert.equal(H.otKind({ hol: "Diwali", off: true }), "hol"); assert.equal(H.otKind({ st: "P" }), "n");
assert.equal(H.anyCo({ otm: "", otmWo: "co" }), true); assert.equal(H.anyCo({ otm: "1" }), false);

// pay: 2 Dec regular day 129 min, 3 Dec (Thursday = weekly off) 600 min, 25 Dec holiday 300 min
{ const S = { wo: [4], shift: "08:30", end: "18:30" }, rec = { d: { "02": { st: "P", in: "08:22", out: "20:39" }, "03": { st: "P", in: "08:25", out: "18:32" }, "25": { st: "P", in: "08:30", out: "13:30" } } };
  const hols = [{ date: "2026-12-25", name: "Christmas" }];
  const L = [{ kind: "ot", status: "Approved", from: "2026-12-02", tFrom: "18:30", tTo: "20:40", fin: { mins: 129 } }, { kind: "ot", status: "Approved", from: "2026-12-03", tFrom: "08:30", tTo: "18:30", fin: { mins: 600 } }, { kind: "ot", status: "Approved", from: "2026-12-25", tFrom: "08:30", tTo: "13:30", fin: { mins: 300 } }];
  const run = (emp, leaves) => H.month("2026-12", { set: S, emp: { plant: "P2", ...emp }, rec, hols, leaves: leaves || L, sal: { type: "Monthly", rate: 20000 }, upto: "2027-12-31" }).ot;
  const base = run({ otm: "" }); assert.equal(base.hour, 77); assert.equal(base.amt, Math.round(77 * (129 + 600 * 1.5 + 300 * 1) / 60), "company workbook rule: WO 1.5x, holiday single");
  assert.deepEqual([base.split.n, base.split.wo, base.split.hol], [129, 600, 300]);
  assert.equal(run({ otm: "1.5" }).amt, Math.round(77 * 1029 * 1.5 / 60), "old record: one own rate for all days as before");
  assert.equal(run({ otm: "1", otmWo: "2", otmHol: "2" }).amt, Math.round(77 * (129 + 600 * 2 + 300 * 2) / 60), "own rate per kind of day");
  assert.equal(run({ otm: "", otmWo: "", otmHol: "2" }).amt, Math.round(77 * (129 + 600 * 1.5 + 300 * 2) / 60), "company rule on regular + WO, own double on holiday");
  // comp off on weekly off only: HR's final on that day is stamped co, so it is not paid; the rest is paid
  const co = L.map((a) => a.from === "2026-12-03" ? { ...a, fin: { ...a.fin, co: 1 } } : a);
  const r = run({ otm: "", otmWo: "co" }, co); assert.equal(r.coMins, 600); assert.equal(r.amt, Math.round(77 * (129 + 300) / 60));
  assert.equal(H.otCoOn({ otm: "", otmWo: "co" }, { st: "WO" }), true); assert.equal(H.otCoOn({ otm: "", otmWo: "co" }, { st: "P" }), false); }

// screens
assert.ok(app.includes('["otm","Extra hours: 1. Regular day","otm"],["otmWo","Extra hours: 2. Weekly off","otm"],["otmHol","Extra hours: 3. Holiday work","otm"]'), "three boxes on the Employee master");
assert.ok(app.includes('const co=otCoA({...a,fin:null},R)?1:0;'), "HR final stamps comp off from the box of that day");
assert.match(app, /"Weekly off \(Employee master\)"/);
assert.match(my, /function coOtTxt\(\)/); assert.match(ess, /otmWo: e\.otmWo == null/); assert.match(ess, /HRC\.anyCo\(e\)/);
console.log("ot3box ok");
