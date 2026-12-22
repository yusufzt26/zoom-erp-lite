// node test/budfreeze.test.mjs : To approve froze on Approve (owner 2026-12-07). The PO approvals list worked out the whole
// project budget (every PO, GRN, store slip, debit note) once per row, ~2,400 rows. Now once per screen update, and faster inside.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(/function budCalc\(\)\{const c=IDX\["\*bud"\];if\(c\)return c\.v;const v=budCalc0\(\);IDX\["\*bud"\]=\{v\}/.test(app), "budCalc is kept for the current update");
assert.ok(app.includes('const dropIdx=coll=>{DGEN++;delete IDX["*bud"];'), "any data change drops the kept budget figures");
assert.ok(app.includes("function budCalc0(){"), "the real work sits in budCalc0");
const body = app.slice(app.indexOf("function budCalc0(){"), app.indexOf("function budItemHead("));
assert.ok(!/saved\.find\(/.test(body), "no PO search per GRN / debit note inside the budget walk");
assert.ok(body.includes("hd.has(o.k)"), "heading of a store item looked up once per item");
const bih = app.slice(app.indexOf("function budItemHead("), app.indexOf("/* one project: rows"));
assert.ok(!/for\(const p of saved\)/.test(bih) && bih.includes('idx("saved:bih"'), "item heading uses an index, not a walk over every PO");
assert.ok(/function budPoChip\(p\)\{[^\n]*budCalc\(\)\.over/.test(app), "the over-budget chip still reads the budget figures");
console.log("budfreeze ok");
// speed quick fixes 1-3 (owner 2026-12-07 picked option A)
assert.ok(app.includes("let stkN=200,slipN=100;") && app.includes("L.slice(0,stkN)") && app.includes("SL.slice(0,slipN)"), "stock register and slips show a page at a time");
assert.ok(app.includes('$("#stk-q").oninput=()=>{stkN=200;renderStock()}') && app.includes("data-stkmore") && app.includes("data-slipmore"), "search looks at all items, Show more adds rows");
assert.ok(app.includes('function movements(){const c=IDX["*mv"]') && app.includes('function stockItems(pl){pl=stkPl(pl);return stkCache("*stk:"+pl') && app.includes('function stockAll(){return stkCache("*stkA"') && app.includes('delete IDX["*mv"];for(const k in IDX)if(k.startsWith("*stk"))delete IDX[k];'), "stock movements and balances worked out once per update, dropped on any data change");
assert.ok(app.includes("setTimeout(()=>renderBadges(true),0)") && /function renderBadges\(soft\)\{\n  if\(!me\)return;const sig=DGEN\+/.test(app), "switching page reuses the badge counts while nothing changed");
assert.ok(app.includes("mnavFitSoon()}") && app.includes("function mnavFitSoon(){if(mnavFitSoon.q)return;mnavFitSoon.q=1;requestAnimationFrame("), "left menu measured once before paint");
console.log("speed quick fixes ok");
// Projects page (owner 2026-12-07 "project tab speed checked??"): with 833 projects the first open took 25 s on a phone
assert.ok(app.includes('function jobCosting(){const c=IDX["*jc"]') && app.includes("function jobCostOf(no)") && app.includes('delete IDX["*jc"];'), "project costing kept per update");
assert.ok(app.includes("||jobCostOf(j.no);") && !/budVal[^\n]*jobCosting\(\)\.find/.test(app), "budget value looks up the kept costing, not a new one per project");
const jc = app.slice(app.indexOf("function jobCosting0(){"), app.indexOf("function renderJobCost("));
assert.ok(!/SB\.filter|IB\.find|IB\.reduce|jobs\.find/.test(jc), "costing is one pass with totals per project");
console.log("projects speed ok");
