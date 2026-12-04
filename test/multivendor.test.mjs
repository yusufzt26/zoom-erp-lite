// node test/multivendor.test.mjs : several usual vendors on one Rates & costing row (owner 2026-12-04)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const a = app.indexOf("const supsOf="), b = app.indexOf("function costCell(");
const key = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const f = new Function("key", `${app.slice(a, b)};return{supsOf,sup1,supJoin,costMulti}`)(key);
assert.deepEqual(f.supsOf("Precision Gun Drills; Deep Hole Tools ;precision gun drills"), ["Precision Gun Drills", "Deep Hole Tools"]);
assert.deepEqual(f.supsOf(""), []);
assert.equal(f.sup1("A; B"), "A");
assert.equal(f.sup1("Sharma Tools, Pune"), "Sharma Tools, Pune", "a comma stays part of the name");
assert.equal(f.supJoin("A;B\nC"), "A; B; C");
assert.ok(f.costMulti("ops", "s") && !f.costMulti("pm", "s") && !f.costMulti("ops", "t"));
// Pre-estimate: first vendor is the default, the rest are one-click picks; Job work falls back to Operation rates
assert.ok(app.includes("o.sup=d.sup!=null?d.sup:(sup1(o.G.sup)||b.last.sup||\"\")"));
assert.ok(app.includes("const O=opOf(o.proc)||opOf(x.name)||null"));
assert.equal(app.split('${bVend(c)}').length - 1, 3, "every supplier box on the Pre-estimate shows the other usual vendors");
assert.ok(app.includes("btn.dataset.bvend!=null"));
console.log("multivendor ok");
