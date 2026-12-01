// node test/hroldsheets.test.mjs : old salary sheets (Muster Roll with two heading rows, Salary Register with Day 01..31) and the biometric Monthly Status Report go in as they are
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
await import("../public/hr-calc.js");
const line = (s) => { const i = app.indexOf(s); assert.ok(i >= 0, s); return app.slice(i, app.indexOf("\n", i)); };
const blk = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return app.slice(i, j); };
const want = (fn) => { const i = app.indexOf("async function " + fn + "("), j = app.indexOf("hrHead(rows,", i); let k = j + 12, d = 0; for (;; k++) { if (app[k] === "{") d++; if (app[k] === "}" && !--d) break; } return app.slice(j + 12, k + 1); };
const X = new Function("today", "dmy", "empByCode", "userErr", [line("const KEYM"), line("const key=s=>"), blk("const hrDate", "/* find the heading"), line("function hrHead"), line("const CODE_RE"), blk("function hrTwoRow", "async function attImport"), blk("const hrMonth", "const PAID_F")].join("\n") +
  `;return{hrHead,hrTwoRow,hrNameMonth,hrMonHint,hrDay,attBio,W:{paid:${want("salPaidImport")},att:${want("attImport")}}}`)(() => "2026-12-01", (d) => d, (c) => (/^\d+$/.test(c) ? { code: c } : null), (m) => new Error(m));
const cols = (rows, w) => { const h = X.hrHead(rows, X.W[w]); return h && Object.fromEntries(Object.entries(h.col).map(([k, j]) => [k, String(rows[h.i][j]).trim()])); };

// month from the sheet or file name
assert.equal(X.hrNameMonth("APR 26"), "2026-04");
assert.equal(X.hrNameMonth("June 26"), "2026-06");
assert.equal(X.hrNameMonth("Salary Sheet Oct 2026.xlsx"), "2026-10");
assert.equal(X.hrNameMonth("Salary Register FY26-27"), "");

// Muster Roll: headings on two rows; no Month column (sheet "APR 26")
const e = (n) => Array(n).fill("");
const top = ["Sr. No.", "Empl No", "Full Name", "Working Hours ", "", ...e(31), "Total Days Worked ", "Total Days", "MONTH DAYS", "Gross Sal", "DEDUCTION", "", "", "", "", "", "Net Wages Paid"];
const sub = ["", "", "", "From ", "To ", ...Array.from({ length: 31 }, (_, i) => String(i + 1)), "", "", "", "", "Advance Deduction", "Canteen ", "P.F.", "ESIC", "P.T.", "Total Deduction", ""];
const r1 = [1, 101, "Asha", "", "", ...Array.from({ length: 31 }, (_, i) => (i === 3 ? "P/2" : i % 7 === 6 ? "" : "P")), 24, 29, 30, 32000, 1000, 500, 1800, 0, 200, 3500, 28500];
let rows = X.hrTwoRow([["Muster Roll Cum Wages"], [""], top, sub, r1, ["", "", "Total"]]);
rows.mon = X.hrNameMonth("APR 26");
assert.deepEqual(cols(rows, "paid"), { code: "Empl No", days: "Total Days", gross: "Gross Sal", adv: "Advance Deduction", other: "Canteen", pf: "P.F.", esic: "ESIC", pt: "P.T.", ded: "Total Deduction", net: "Net Wages Paid" });
let h = X.hrHead(rows, X.W.att);
assert.ok(h, "the muster roll is a monthly attendance sheet too");
assert.equal(X.hrMonHint(rows, h), "2026-04");
assert.equal(h.H.filter((c) => X.hrDay(c)).length, 31);

// Salary Register: Month column (Excel date) and Day 01..Day 31
const reg = [["Sr No", "Month", "Empl No", "Name of Employee", ...Array.from({ length: 31 }, (_, i) => "Day " + String(i + 1).padStart(2, "0")), "Total Days", "Total Gross Earnings", "PT Deduction", "Net Pay"],
  [1, 46296, 3, "Asha", ...e(31).map(() => "P"), 31, 57000, 200, 54000], [2, 46296, 5, "Ravi", ...e(31).map(() => "WO"), 31, 50000, 200, 47000]];
assert.deepEqual(cols(reg, "paid"), { code: "Empl No", mon: "Month", days: "Total Days", gross: "Total Gross Earnings", pt: "PT Deduction", net: "Net Pay" });
h = X.hrHead(reg, X.W.att);
assert.ok(h && X.hrMonHint(reg, h) === "2026-10" && X.hrDay("DAY 07") === 7 && X.hrDay("DAY 32") === 0);

// a normal one-row heading sheet is left alone
const one = [["Emp code", "Month", "Net"], ["E001", "2026-04", 1000]];
assert.equal(X.hrTwoRow(one), one);

// biometric Monthly Status Report
const D = ["S", "M", "T", "W", "Th", "F", "St"];
const st = ["WO", "P", "½P", "A", "WOP", "WO½P", "H", "HP", "H½P", "P"];
const bio = [["", "Monthly Status Report (Basic Work Duration)"], [], ["", "Nov 01 2026  To  Nov 30 2026"], ["Days", "", ...st.map((_, i) => i + 1 + " " + D[i % 7])], ["Department:", "", "", "CAM"],
  ["Emp. Code :", "", "", 70, "", "Emp. Name :", "X"], ["Status", "", ...st], ["InTime", "", "", "09:10", "08:24", ...e(7)], ["OutTime", "", "", "18:40", "13:00", ...e(7)], ["Total"], [],
  ["Emp. Code :", "", "", "ZZ"], ["Status", "", "P"]];
const bad = [];
const B = X.attBio(bio, globalThis.HRC, bad);
assert.equal(B.mon, "2026-11");
assert.deepEqual(B.out.map((o) => o.st), ["WO", "P", "HD", "A", "P", "HD", "H", "P", "HD", "P"]);
assert.deepEqual([B.out[1].in, B.out[1].out, B.out[1].date], ["09:10", "18:40", "2026-11-02"]);
assert.deepEqual(bad, ["Code ZZ is not in the Employee master"]);
assert.equal(X.attBio(reg, globalThis.HRC, []), null, "other sheets are not taken for a biometric report");
console.log("hroldsheets ok");

// the monthly salary column sets the employee's salary from the month it starts or changes
{
  const R = new Function("salRec", blk("function salPaidRates", "async function holImport") + ";return salPaidRates")((e) => (e.id === "b" ? { hist: [{ from: "2026-04", type: "Daily", rate: 900 }] } : null));
  const a = { id: "a" }, b = { id: "b" };
  const L = [{ e: a, m: "2026-05", rate: 30000 }, { e: a, m: "2026-04", rate: 30000 }, { e: a, m: "2026-07", rate: 32000 }, { e: b, m: "2026-04", rate: 900 }, { e: b, m: "2026-05" }];
  assert.deepEqual(R(L).map((x) => [x.e.id, x.m, x.rate, x.type]), [["a", "2026-04", 30000, "Monthly"], ["a", "2026-07", 32000, "Monthly"]], "unchanged rates and rates already set are left alone");
}
assert.ok(app.includes("rate:/^(GROSS ?PAYABLE ?SALARY|ACTUAL ?PAYMENT|"), "old salary paid reads the monthly salary column");
console.log("rates ok");
