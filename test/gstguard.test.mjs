// node test/gstguard.test.mjs : PO line GST is only 0/5/12/18/28 (owner 2026-12-06: a pre-machining PO showed 104% GST)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const a = app.indexOf("const GST_RATES="), b = app.indexOf("function poCalc(){");
assert.ok(a > 0 && b > a);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const { gstOk, itTax, poTaxBad, poTaxSel } = new Function("esc", app.slice(a, b) + "\nreturn {gstOk,itTax,poTaxBad,poTaxSel};")(esc);
for (const r of [0, 5, 12, 18, 28, "18"]) assert.equal(gstOk(r), true, String(r));
for (const r of [104, 1.04, 9, 10, "", null, undefined, "abc"]) assert.equal(gstOk(r), false, String(r));
assert.equal(itTax({ gst: 104 }), null);          // a wrong GST % on an item is not copied onto a PO line
assert.equal(itTax({ gst: 12 }), 12);
assert.equal(itTax({ gst: "" }), null);
assert.equal(poTaxBad({ lines: [{ qty: 2, rate: 10, tax: 18 }, { qty: 2, rate: 5, tax: 104 }] }), 1);
assert.equal(poTaxBad({ lines: [{ qty: 2, rate: 10, tax: 18 }, { qty: 0, rate: 0, tax: "" }] }), -1); // empty lines are ignored
const s = poTaxSel({ tax: 104 }, 0);
assert.match(s, /<select id="pl0-tax" data-lk="tax"/);
assert.match(s, /104 ✗/);
assert.ok(!/104 ✗/.test(poTaxSel({ tax: 18 }, 0)) && /value="18" selected/.test(poTaxSel({ tax: 18 }, 0)));
assert.ok(!app.includes('data-lk="tax" type="number"'), "Tax% on the PO is a pick list, not a free number box");
assert.ok(!app.includes("l.tax=+it.gst"), "item GST goes through itTax");
console.log("gstguard: ok");
