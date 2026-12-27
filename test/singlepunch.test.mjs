// node test/singlepunch.test.mjs : an uploaded eSSL day that says A but has an in punch and no out punch counts present (owner 2026-12-27)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
new Function(readFileSync(new URL("../public/hr-calc.js", import.meta.url), "utf8"))();
const H = globalThis.HRC;
const d = {
  "21": { st: "A", in: "07:46", out: "", src: "import" },        // eSSL single punch: came in, no out yet -> present, flagged
  "22": { st: "A", in: "", out: "", src: "import" },             // no punch at all -> absent
  "23": { st: "A", in: "07:50", out: "", src: "hand" },          // HR typed A by hand -> kept
  "24": { st: "A", in: "07:50", out: "10:05", src: "import" },   // both punches and still A (short hours) -> kept
  "25": { st: "P", in: "07:55", out: "", src: "import" },        // already present
};
const R = H.month("2026-12", { emp: { code: "138" }, rec: { d }, hols: [], upto: "2026-12-25" });
const day = (n) => R.days[n - 1];
assert.equal(day(21).st, "P"); assert.equal(day(21).noOut, 1); assert.equal(day(21).pres, 1); assert.ok(!day(21).awi, "not absent without information");
assert.equal(day(22).st, "A"); assert.ok(!day(22).noOut);
assert.equal(day(23).st, "A", "HR's own A stays");
assert.equal(day(24).st, "A", "A with both punches stays");
assert.equal(day(25).st, "P"); assert.ok(!day(25).noOut);
// months before December 2026 (already paid) keep the file's A
const N = H.month("2026-11", { emp: { code: "138" }, rec: { d: { "20": { st: "A", in: "07:46", out: "", src: "import" } } }, hols: [], upto: "2026-11-30" });
assert.equal(N.days[19].st, "A"); assert.ok(!N.days[19].noOut);
// the ERP day box and grid show it; the Claude connector says the same
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(/cx\.noOut\?`<div class="note"[^`]*No out punch/.test(app), "day box note");
assert.ok(app.includes('x.noOut?"No out punch: the uploaded file said A'), "grid cell title");
const mcp = readFileSync(new URL("../netlify/claude-mcp.mjs", import.meta.url), "utf8");
assert.ok(mcp.includes('(no out punch)'));
console.log("singlepunch ok");
