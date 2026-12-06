// node test/slipreg.test.mjs: a month HR uploaded from the salary register prints in the company payslip layout with the payout
// (owner 2026-12-06 "slips don't have payout"), and the approved ERP payout reaches the MY ZT slip even with the Payout page off
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../public/hr-calc.js";
const H = globalThis.HRC;
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
const ess = readFileSync(new URL("../netlify/ess.mjs", import.meta.url), "utf8");

// a sample row with the register's columns (made-up person)
const p = { days: 27, dim: 30, pres: 22, wos: 4, hos: 3, lop: 3, bb: 15000, bh: 6000, bd: 9000, eb: 13500, eh: 5400, ed: 8100, lww: 900, ot: 1200, pout: 4500,
  gross: 33600, pt: 200, pf: 1620, esic: 0, can: 600, adv: 1000, tds: 0, ded: 3420, net: 30180, lb: 3000, fctc: 33800 };
let s = H.oldSlip(p, "2026-11");
assert.equal(s.reg, true); assert.ok(!s.old);
assert.deepEqual(s.base, [15000, 6000, 9000]); assert.deepEqual(s.earn, [13500, 5400, 8100]);
assert.deepEqual(s.adds, [["Leave With Wages", 900], ["Payout", 4500]]); assert.equal(s.ot.amt, 1200);
assert.equal(s.gross, 33600); assert.equal(s.net, 30180); assert.equal(s.ctc, 33800); assert.equal(s.advLeft, 3000);
assert.deepEqual(s.ded, [["PF", 1620], ["Professional tax", 200], ["Canteen", 600], ["Salary advance recovered", 1000]]);
let doc = H.slipDoc([{ sl: s, emp: { name: "Sample Person", code: "S1" }, plant: {} }], { co: "Z", logo: "" });
for (const t of ["Basic Salary", "House Rent Allowance", "Duty Allowance", "Leave With Wages", "Overtime", "Payout", "PT Deduction", "PF Deduction", "Canteen", "Advance (Loan)", "Fixed Cost to Company Per Month", "Loan Balance"]) assert.ok(doc.includes(t), t);
assert.ok(doc.includes(">4,500<"), "payout amount on the slip"); assert.ok(doc.includes(">33,800<") || doc.includes("33,800"), "Fixed CTC");
assert.ok(!doc.includes("(running)"), "a paid month is not running"); assert.ok(!doc.includes("old record"));
assert.ok(/Payable Days<\/td><td>27/.test(doc), "payable days = the register's pay days"); assert.ok(/Present Days<\/td><td>22/.test(doc));

// register without the breakup columns, monthly salary known: base from the salary, earned split of gross less payout / OT
s = H.oldSlip({ days: 30, gross: 25000, pout: 5000, pf: 1200, net: 23800 }, "2026-11", { rate: 20000, ctc: 21000 });
assert.equal(s.reg, true); assert.deepEqual(s.base, [10000, 4000, 6000]); assert.deepEqual(s.earn, [10000, 4000, 6000]); assert.deepEqual(s.adds, [["Payout", 5000]]); assert.equal(s.ctc, 21000);
// nothing to break up: the short old layout still shows the payout on its own line
s = H.oldSlip({ days: 30, gross: 25000, pout: 5000, net: 25000 }, "2026-11");
assert.equal(s.old, true); doc = H.slipDoc([{ sl: s, emp: { name: "A", code: "E1" }, plant: {} }], { co: "Z", logo: "" });
assert.ok(doc.includes("Payout") && doc.includes(">5,000<") && doc.includes(">20,000<"));

// the paid import reads the register's slip columns; "Total Days" is days in month, not pay days
assert.ok(app.includes('eb:/^ACTUAL ?BASIC$/') && app.includes('lww:/^LEAVE ?WITH ?WAGES$/') && app.includes('ot:/^(OT ?AMOUNT|OVERTIME( ?AMOUNT)?)$/') && app.includes('fctc:/^FIXED ?CTC$/'));
assert.ok(app.includes('dim:/^(TOTAL ?DAYS|DAYS ?IN ?(THE ?)?MONTH)$/') && !/days:\/\^\([^)]*TOTAL \?DAYS\)/.test(app));
assert.ok(app.includes('H.oldSlip(p,m,{rate:'), "HR slip passes the salary for the breakup");
assert.ok(my.includes("HRC.oldSlip(D.paid,mon,regCtx())"), "MY ZT the same");
for (const f of ["eb", "lww", "ot", "pout", "can", "fctc", "lb"]) assert.ok(ess.includes(`"${f}"`), "ess sends " + f);
// approved payout goes on the MY ZT slip whatever the Payout page says; score/estimate stay behind it
assert.ok(ess.includes("const pa = poutOf(pset, prec, e.id, m), pv = P.pout ? pa : null"));
assert.ok(ess.includes("ps: HRC.poutState(pset, prec, m)"));
assert.ok(app.includes("if(p.days==null&&p.dim!=null&&h.col.lop==null&&h.col.pres==null){p.days=p.dim;delete p.dim}"), "old sheets: Total Days stays the paid days when nothing else says so");
console.log("slipreg ok");
