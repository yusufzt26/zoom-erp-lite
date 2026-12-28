// Two top-level functions with the same name: the later one silently replaces the earlier one.
// That blanked Project planning > Machine load (pplLoadHTML used twice, 2026-12-12).
import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
test("no function name is declared twice in app.html", () => {
  const seen = new Map(), dup = [];
  for (const m of app.matchAll(/(^|[;}\n]\s*)(?:async\s+)?function\s+([A-Za-z0-9_$]+)\s*\(/g)) {
    const n = m[2]; if (seen.has(n)) dup.push(n); else seen.set(n, 1);
  }
  assert.deepEqual(dup, [], "declared more than once: " + dup.join(", "));
});
test("Machine load tab calls the machine load builder, person load has its own name", () => {
  assert.ok(/pplTab==="load"\?(p2Link\(\)\+)?pplLoadHTML\(\)/.test(app)); // From Plant 2 link above Machine load (2026-12-14)
  assert.ok(app.includes("function pplLoadHTML(){if(pplCalV===\"m\")"));
  assert.ok(app.includes("function pplPersonLoadHTML(n,k,skip){"));
});
test("idle machines get every day of the week/month (name must not hide the day count n)", () => {
  assert.ok(app.includes('.forEach(mc=>{if(!by.has(mc)&&![...by.keys()].some(k=>key(k)===key(mc)))by.set(mc,{h:Array(n).fill(0)'));
});
