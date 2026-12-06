// node test/hrsheet.test.mjs : the HR payroll workbook layout (Master sheet + Salary Workings sheet) goes straight into the imports
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
process.env.TZ = "Asia/Kolkata";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const line = (s) => { const i = app.indexOf(s); assert.ok(i >= 0, s); return app.slice(i, app.indexOf("\n", i)); };
const blk = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return app.slice(i, j); };
const want = (fn) => { const i = app.indexOf("async function " + fn + "("), j = app.indexOf("hrHead(rows,", i); let k = j + 12, d = 0; for (;; k++) { if (app[k] === "{") d++; if (app[k] === "}" && !--d) break; } return app.slice(j + 12, k + 1); };
const code = [line("const KEYM"), line("const key=s=>"), line("const itNorm"), blk("function itGuess", "function itParse"), line("const EMP_TYPES"), blk("const EMPI_FIELDS", "let empPv"), blk("function empCodeCol", "let empPv"), blk("function empParse", "async function empImport"),
  line("const MON="), blk("function obDate", '\n  return""}') + '\n  return""}', blk("const hrDate", "/* an old register"), line("function hrHead"), line("const CODE_RE")].join("\n");
const X = new Function("IT_FIELDS", "plants", "curPlant", "userPlant", `${code};return{EMPI_ALL,itGuess,empParse,empCodeCol,obDate,hrHead,W:{sal:${want("salImport")},paid:${want("salPaidImport")},att:${want("attImport")}}}`)(
  [], () => [{ id: "P1", name: "Plant 1", short: "P1" }, { id: "P2", name: "Plant 2", short: "P2" }], null, () => null);

// Excel date cells read by SheetJS in India time come in at 23:59:50 the day before: still the right day
assert.equal(X.obDate(new Date("2016-05-15T18:29:50.000Z")), "2016-05-16");
assert.equal(X.obDate(new Date(2016, 4, 16)), "2016-05-16");

// Master sheet (sample people)
const H = ["Emp No", "Full Name of the Employee", "Plant", "Department", "Gender", "No of Hours Working", "Status", "Level", "DOB", "DOJ", "Left Date", "Aadhar Number", "PAN Number", "Contact Number", "Email ID", "UAN Number", "ESIC Number", "Account Number", "IFSC Code", "Emergency Contact Person", "Emergency Contact No", "Permanent Address", "Present Address"];
const rows = [H,
  [3, "Asha Patil", "P2", "ACCOUNTS", "F", 9, "Permanent", "L3", new Date(1980, 0, 2), new Date("2016-05-15T18:29:50Z"), "", 111122223333, "abcde1234f", 9800000001, "a@x.in", 101, "NA", "123", "sbin0000001", "Ravi Patil", 9800000009, "Pune 1", "same as above"],
  [5, "Vijay Rao", "P2", "GRINDING", "M", 12, "Probation", "L2", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "Chakan"],
  [7, "Old Hand", "P2", "VMC", "M", 12, "Left", "L1", "", "", new Date(2026, 5, 30), "", "", "", "", "", "", "", "", "", "", "", ""]];
let hr = 0, map = X.itGuess(rows[0], X.EMPI_ALL);
let R = X.empParse(rows, hr, map, new Set(), []);
assert.equal(R.recs.length, 3);
const [a, v, o] = R.recs;
assert.deepEqual([a.code, a.name, a.plant, a.dept, a.gender, a.etype, a.status, a.doj, a.pan, a.ifsc, a.uan, a.esic], ["3", "Asha Patil", "P2", "ACCOUNTS", "Female", "Permanent", "Active", "2016-05-16", "ABCDE1234F", "SBIN0000001", "101", ""]);
assert.equal(a.emerg, "Ravi Patil 9800000009");
assert.equal(a.addr, "Pune 1", "present address 'same as above' takes the permanent one");
assert.deepEqual([v.etype, v.status, v.addr], ["Probation", "Active", "Chakan"]);
assert.deepEqual([o.status, o.dol], ["Left", "2026-06-30"]);
assert.ok(!("emergNo" in a) && !("addrP" in a));

// uploading the same sheet again: nothing new; filled cells update, blank cells never wipe
const inApp = R.recs.map((x, i) => Object.assign({}, x, { id: "e" + i }));
inApp[0].mobile = "9000000000"; inApp[1].status = "Left"; inApp[1].mobile = "9111111111";
R = X.empParse(rows, hr, map, new Set(inApp.map((e) => e.code)), inApp);
assert.equal(R.recs.length, 0);
assert.deepEqual(R.upd.map((u) => [u.code, u.ch]), [["3", { mobile: "9800000001" }], ["5", { status: "Active" }]], "Vijay's blank mobile is kept; Status Probation means working");
R = X.empParse(rows, hr, map, new Set(inApp.slice(0, 1).map((e) => e.code)), inApp.slice(0, 1));
assert.equal(R.recs.length, 2, "new codes are added");

// Salary Workings sheet: Empl No, Month, day columns as dates, Gross Payable Salary, payroll totals
const d = (n) => 46326 + n; // Excel serial: 46327 = 2026-11-01
const S = [["Sr No", "Month", "Empl No", "Pending: 3", "Gender", "Category", "Plant", "Department", "DOB", "DOJ", ...Array.from({ length: 30 }, (_, i) => d(i + 1)), "Total P", "Total Pay Days", "Gross Payable Salary", "PF Deduction", "PT Deduction", "ESI Deduction", "Canteen", "Advance (Loan)", "Total Gross Earnings", "Total Deductions", "Net Pay", "PF Employer", "CTC"]];
const h = (w) => { const r = X.hrHead(S, X.W[w]); return r && Object.fromEntries(Object.entries(r.col).map(([k, j]) => [k, S[0][j]])); };
assert.deepEqual(h("sal"), { code: "Empl No", rate: "Gross Payable Salary", from: "Month", can: "Canteen" }, "the payslip amounts of the month (canteen here) come along with the salary");
assert.deepEqual(h("att"), { code: "Empl No" }, "day columns that are dates are enough for the monthly attendance sheet");
assert.deepEqual(h("paid"), { code: "Empl No", mon: "Month", days: "Total Pay Days", gross: "Total Gross Earnings", pf: "PF Deduction", pt: "PT Deduction", esic: "ESI Deduction", can: "Canteen", adv: "Advance (Loan)", ded: "Total Deductions", net: "Net Pay", rate: "Gross Payable Salary", pres: "Total P" });

// attendance marks used in the sheet
await import("../public/hr-calc.js");
const C = globalThis.HRC.code;
assert.deepEqual(["P", "WO", "A", "HO", "HD", "WP", "2WP", "L"].map(C), ["P", "WO", "A", "H", "HD", "P", "P", "L"]);
console.log("hrsheet ok");

// 2WP = two shifts worked on the weekly off: kept as sh: 2, counted as 2 shifts on offs; WP = 1
{
  const HRC = globalThis.HRC, m = "2026-11";
  const set = { wo: [4] };
  const offs = HRC.days(m).filter((d) => HRC.dow(d) === 4);
  const rec = { d: { [offs[0].slice(8)]: { st: "P", sh: 2 }, [offs[1].slice(8)]: { st: "P" } } };
  const R = HRC.month(m, { set, emp: { code: "1" }, rec, hols: [], upto: "2026-11-30" });
  const a = R.days.find((x) => x.date === offs[0]), b = R.days.find((x) => x.date === offs[1]);
  assert.deepEqual([a.st, a.off, a.shifts, b.shifts, R.sum.offShifts], ["P", true, 2, 1, 3]);
  assert.match(a.note, /2 shifts worked on weekly off/);
}
assert.ok(app.includes('/^2(WP|HP)$/i.test(') && app.includes("x.sh?{sh:x.sh}:{}"), "the import keeps the 2 shifts mark");
console.log("2WP ok");
// Plant 1 workbook: the code column is headed "L"
{
  const P1 = [["L", "Full Name of the Employee", "Plant", "Status"], [26, "Asha", "P1", "Active"], [33, "Ravi", "P1", "Left"], ["", "", "", ""]];
  const mp = X.empCodeCol(P1, 0, X.itGuess(P1[0], X.EMPI_ALL));
  assert.equal(mp.code, 0);
  const R1 = X.empParse(P1, 0, mp, new Set(), []);
  assert.deepEqual(R1.recs.map((x) => [x.code, x.plant, x.status]), [["26", "P1", "Active"], ["33", "P1", "Left"]]);
  const notCodes = [["", "Name", "Plant"], ["Pune", "Asha", "P1"], ["Pune", "Ravi", "P1"]];
  assert.equal(X.empCodeCol(notCodes, 0, X.itGuess(notCodes[0], X.EMPI_ALL)).code, undefined, "a column of words is not a code");
}
