// node test/claudepayslip.test.mjs : owner-only payslip tool of the Claude connector (netlify/claude-do.mjs) with a fake database
import assert from "node:assert/strict";
import { callDo } from "../netlify/claude-do.mjs";
const D = {
  emps: { e1: { name: "Sarvesh Kumar Singh", code: "152", plant: "P2", dept: "PLANNING", status: "Active", gender: "Male" }, e2: { name: "Old Sarvesh", code: "9", plant: "P2", status: "Left" } },
  sal: { e1: { hist: [{ from: "2026-01", type: "Monthly", rate: 30000 }], paid: { "2026-10": { days: 31, gross: 30000, pf: 1800, pt: 200, net: 28000 } } } },
  att: { "152|2026-11": { d: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [String(i + 1).padStart(2, "0"), { st: i % 7 === 6 ? "WO" : "P", in: "08:28", out: "17:30" }])) } },
};
const q = async (sql, p = []) => {
  if (sql.includes("coll='masters'")) return [{ data: { users: [{ name: "YUSUF", role: "Admin" }] } }];
  if (sql.includes("coll='emps'")) return Object.entries(D.emps).map(([id, data]) => ({ id, data }));
  if (sql.startsWith("SELECT data FROM records WHERE coll=$1 AND id=$2")) { const v = (D[p[0]] || {})[p[1]]; return v ? [{ data: v }] : []; }
  if (sql.includes("coll='hols'")) return [];
  if (sql.includes("coll='leaves'") || sql.includes("coll='adv'") || sql.includes("coll='kz'")) return [];
  throw new Error("unexpected " + sql);
};
const ctx = { doer: "YUSUF" };
let r = await callDo(q, "payslip", { employee: "sarvesh", month: "2026-10" }, ctx);
assert.equal(r.employee.code, "152"); assert.equal(r.net_pay, 28000); assert.match(r.source, /imported/); assert.match(r.slip_html, /Zoom Technologies/i);
r = await callDo(q, "payslip", { employee: "152", month: "2026-11" }, ctx);
assert.ok(r.net_pay > 0 && r.earnings.gross > 0, "worked out from attendance"); assert.match(r.source, /attendance/);
assert.match((await callDo(q, "payslip", { employee: "nobody", month: "2026-11" }, ctx)).problem, /No employee/);
assert.match((await callDo(q, "payslip", { employee: "sarvesh", month: "Nov" }, ctx)).problem, /YYYY-MM/);
await assert.rejects(callDo(q, "payslip", { employee: "sarvesh", month: "2026-11" }, {}), /owner/);
console.log("claudepayslip: all ok", r.net_pay, r.source);
