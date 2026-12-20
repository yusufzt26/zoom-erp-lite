// node test/jwdnewest.test.mjs : Job work desk list shows the newest inward first (owner 2026-12-20), rows built once
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const f = app.slice(app.indexOf("function renderJwDesk("), app.indexOf("function renderJwSB("));
assert.ok(f.includes("const L=byNew(L0)"), "desk list sorted newest first");
assert.ok(!f.includes("String(a.date).localeCompare(String(b.date))"), "no oldest-first sort");
assert.ok(f.includes("Showing the newest 500"));
assert.equal((f.match(/map\(jwdRow\)/g) || []).length, 1, "rows built once");
console.log("ok");
