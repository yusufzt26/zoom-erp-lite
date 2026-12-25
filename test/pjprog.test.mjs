// node test/pjprog.test.mjs : Projects list Production % = plan steps done ÷ all plan steps (owner 2026-12-25 "why project showing 0 progress?")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const a = app.indexOf("function pjPlanPct(");
const src = app.slice(a, app.indexOf("function pjView(", a));
assert.ok(a > 0 && src.length > 200);
const S = (op, o) => Object.assign({ op, ps: "", pe: "", st: "", done: "" }, o);
const plans = [
  { id: "ZT1", steps: [S("BOM", { done: "2026-12-10" }), S("Design", { done: "2026-12-11" }), S("VMC roughing", { plate: "CORE", st: "2026-12-24", pe: "2026-12-26" }), S("Dispatched")] },
  { id: "ZT2", steps: [] },
  { id: "ZT3", hold: 1, steps: [S("BOM", { done: "2026-12-01" }), S("Design")] },
];
const M = new Function("plans", `const IDX={},key=x=>String(x||"").toUpperCase().trim(),pplStepName=s=>s.plate?s.op+" · "+s.plate:s.op;
  function idx(n,arr,b){return b(arr)} ${src};return pjPlanPct()`)(plans);
assert.deepEqual(M.get("ZT1"), { d: 2, n: 4, pc: 50, now: "VMC roughing · CORE" });
assert.equal(M.has("ZT2"), false, "no steps -> job card % stays");
assert.equal(M.get("ZT3").pc, 50);
assert.equal(M.get("ZT3").now, "Plan on hold");
// the list reads it: done wins, then the plan, then the old job card ops
assert.match(app, /pct:done\?100:PP\?PP\.pc:j\?jobPct\(j\):0/);
assert.match(app, /const PP=pjPlanPct\(\)\.get\(key\(r\.no\)\)/);
console.log("pjprog ok");
