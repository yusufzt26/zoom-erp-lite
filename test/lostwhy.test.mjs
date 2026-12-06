// node test/lostwhy.test.mjs : quotation "Why was it lost" list has the owner's three extra reasons, before Other
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const m = app.match(/const LOST_WHY=(\[[^\]]*\]);/); assert.ok(m, "LOST_WHY list");
const L = JSON.parse(m[1]);
for (const r of ["Old payments issue", "Quality issue to customer", "Customer behaviour not right"]) assert.ok(L.includes(r), r);
assert.equal(L.at(-1), "Other", "Other stays last");
assert.equal(new Set(L).size, L.length, "no repeats");
assert.ok(app.includes('LOST_WHY.map(s=>`<option${s===d.lostWhy?" selected":""}>${s}</option>`)'), "dropdown is built from the list");
console.log("lostwhy ok");
