// node test/budfreeze.test.mjs : To approve froze on Approve (owner 2026-12-07). The PO approvals list worked out the whole
// project budget (every PO, GRN, store slip, debit note) once per row, ~2,400 rows. Now once per screen update, and faster inside.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(/function budCalc\(\)\{const c=IDX\["\*bud"\];if\(c\)return c\.v;const v=budCalc0\(\);IDX\["\*bud"\]=\{v\}/.test(app), "budCalc is kept for the current update");
assert.ok(app.includes('const dropIdx=coll=>{delete IDX["*bud"];'), "any data change drops the kept budget figures");
assert.ok(app.includes("function budCalc0(){"), "the real work sits in budCalc0");
const body = app.slice(app.indexOf("function budCalc0(){"), app.indexOf("function budItemHead("));
assert.ok(!/saved\.find\(/.test(body), "no PO search per GRN / debit note inside the budget walk");
assert.ok(body.includes("hd.has(o.k)"), "heading of a store item looked up once per item");
const bih = app.slice(app.indexOf("function budItemHead("), app.indexOf("/* one project: rows"));
assert.ok(!/for\(const p of saved\)/.test(bih) && bih.includes('idx("saved:bih"'), "item heading uses an index, not a walk over every PO");
assert.ok(/function budPoChip\(p\)\{[^\n]*budCalc\(\)\.over/.test(app), "the over-budget chip still reads the budget figures");
console.log("budfreeze ok");
