// node test/saladj.test.mjs : canteen, TDS and other deductions / additions typed by HR on HR > Salary (owner 2026-12-05), with reasons on the payslip
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../public/hr-calc.js";
import { adjOf } from "../netlify/ess.mjs";
const H = globalThis.HRC;
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const R = H.month("2026-11", { emp: { code: "E1", doj: "2020-01-01" }, rec: { d: {} }, sal: { type: "Monthly", rate: 30000 }, set: { lwwDays: 0 }, upto: "2026-11-30" });
const adj = { can: 650, ncan: "22 meals", tds: 300, d1: 500, nd1: "Uniform", d2: 200, add1: 1000, na1: "Diwali bonus" };
const S = H.slip(R, { adj });
assert.deepEqual(S.ded.map((x) => x[0]), ["Canteen (22 meals)", "TDS", "Any Other Deduction 1 (Uniform)", "Any Other Deduction 2"]);
assert.equal(S.dedSum, 650 + 300 + 500 + 200); assert.equal(S.net, S.gross - S.dedSum);
assert.ok(S.adds.some((x) => x[0] === "Any Other Addition 1 (Diwali bonus)" && x[1] === 1000)); assert.equal(S.gross, 30000 + 1000);
const doc = H.slipDoc([{ sl: S, emp: { name: "A", code: "E1" } }], { date: "2026-12-01", logo: "" });
for (const t of ["Canteen (22 meals)", "Any Other Deduction 1 (Uniform)", "Any Other Deduction 2", "Any Other Addition 1 (Diwali bonus)", "TDS (if any)"]) assert.ok(doc.includes(t), t);
assert.ok(!doc.includes("Any Other Deduction 1 (Any Other"), "no doubled head");
// a reason with brackets is cleaned, and without one the plain head stays
assert.equal(H.slip(R, { adj: { d1: 100, nd1: "x (y)" } }).ded[0][0], "Any Other Deduction 1 (x y)");
assert.equal(H.slip(R, { adj: { d1: 100 } }).ded[0][0], "Any Other Deduction 1");
// MY ZT gets the amounts with their reasons
assert.deepEqual(adjOf({ adj: { "2026-11": { ...adj, by: "HR", at: "t", payout: 0 } } }, "2026-11"), adj);
assert.equal(adjOf({ adj: { "2026-11": { nd1: "Uniform" } } }, "2026-11"), null, "a reason without an amount is not sent");
// ERP: button per row, form, template columns, amounts-only import
assert.ok(app.includes('data-saladj="${esc(e.id)}"') && app.includes('const SAL_ADJ=[["can","Canteen","ncan","−"],["tds","TDS","","−"],["d1","Other deduction 1","nd1","−"]'));
assert.ok(app.includes("Write the reason for ${miss[1].toLowerCase()}"), "other amounts need a reason");
assert.ok(app.includes('"Canteen","TDS","Any Other Deduction 1","Deduction 1 reason"'));
assert.ok(app.includes("const amtOnly=!!h&&h.col.rate==null&&AK.some(k=>h.col[k]!=null);"));
console.log("saladj ok");
