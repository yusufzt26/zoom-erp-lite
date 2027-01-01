// HR > Payout only for the Admin / Director (owner 2026-12-30 "HIDE PAYOUT MODEL FOR HR AND KEEP THE VIEW ONLY FOR ADMINS").
// HR's browser gets only what payslips need: the live switch + each approved month's final amount per person.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { poutLite } from "../netlify/functions/api.mjs";

test("poutLite keeps only the payslip parts", () => {
  assert.deepEqual(poutLite({ id: "set-P2", data: { live: true, from: "2026-12", pct: 25, fx: [{ n: "Rent", a: 9 }], est: true } }), { plant: "P2", live: true, from: "2026-12" });
  assert.deepEqual(poutLite({ id: "P1-2026-11", data: { plant: "P1", sale: 9e6, cogs: 5e6, tgt: 1, chg: [{ eid: "E1", a: 5, why: "x" }], ok: { per: { E1: { a: 1234.6, s: 3, p: 9 } }, by: "YUSUF" } } }),
    { plant: "P1", ok: { per: { E1: { a: 1235 } } } });
  assert.deepEqual(poutLite({ id: "P1-2026-12", data: { sale: 1 } }), { plant: "P1" }, "not approved: nothing");
  assert.equal(poutLite({ id: "est-P1-2026-12", data: { per: { E1: { now: 5 } } } }), null, "estimate never");
  assert.equal(poutLite({ id: "set-P1", data: null, deleted: true }), null);
});

test("payout page, menu and employee payout fields: Admin / Director only", () => {
  const s = readFileSync(new URL("../app.html", import.meta.url), "utf8");
  assert.match(s, /const poutCan=\(\)=>!!me&&isRole\("Admin","Director"\);/);
  assert.match(s, /c\[0\]!=="pay"\|\|empPoutEd\(\)/, "Employee list Payout column");
  assert.match(s, /if\(pRO&&EMP_POUT\.includes\(k\)&&!has\("emp\.view"\)\)return"";/, "employee form payout boxes: HR sees them view only (owner 2027-01-01)");
  assert.match(s, /dis=ro\|\|pRO&&EMP_POUT\.includes\(k\)\?" disabled":""/, "payout boxes stay locked for HR");
  const api = readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8");
  assert.match(api, /pout: \{ view: "pout\.none", edit: "pout\.none", dir: true/);
});
