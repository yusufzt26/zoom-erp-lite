// node test/jwpinvoice.test.mjs : Plant 1 Work content window is a square pop-up with Make invoice (owner 2026-12-28 "make add work content pop up window
// square instead of long rectangle, and in this window give option to make invoice button, and invoice should be autofilled ... and further editable")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
// the window is a .modal (centred, backdrop), square on PC, full screen on phone, and phone Back / Esc closes it
assert.match(app, /<div class="modal jwpwm" data-jwpwm=/);
assert.match(app, /\.jwpwm \.jwpwbox\{[^}]*aspect-ratio:1\/1/);
assert.match(app, /#view-ppl \.jwpwm"\)\]/, "navLayers counts the work content window");
// its boxes are not see-through inside the list table
assert.match(app, /\.jwpwm \.jwpwbox input,\.jwpwm \.jwpwbox select\{background:var\(--bg\)/);
// Make invoice only for people who may create invoices, only for the balance, never for own-plant (internal) inwards
const box = app.slice(app.indexOf("function jwpInvBox("), app.indexOf("const jwpLineRate="));
assert.match(box, /if\(jwInternal\(c\)\)return""/);
assert.match(box, /left>0\.0001&&has\("inv\.create"\)/);
assert.match(box, /left=jwPend\(c\)\[i\]/);
// the click opens a normal new invoice (nothing saved) for this line's balance only, with the work content in the line text
const clk = app.slice(app.indexOf("if(b.dataset.jwpinv){"), app.indexOf("if(b.dataset.jwpinv){") + 400);
assert.match(clk, /invFromJW\(c,c\.lines\.map\(\(l,j\)=>j===i\?P\[j\]:0\),\{work:true\}\)/);
const inv = app.slice(app.indexOf("function invFromJW("), app.indexOf("function invJwBalance("));
assert.match(inv, /sdOpen\("inv",sdNew\("inv",\{plant:c\.plant\|\|defPlant\(\),cust:c\.cust,jw:c\.no/);
assert.match(inv, /rate:jwpLineRate\(c,i\)/);
// the rate: inward line rate, then the plan's invoice value, then rate card
const rate = new Function("jwpBillRate", "jwRateFor", app.match(/const jwpLineRate=[^\n]*/)[0] + ";return jwpLineRate")((c, i) => 50, () => 7);
assert.equal(rate({ lines: [{ rate: 9 }] }, 0), 9);
assert.equal(rate({ lines: [{ jp: {} }] }, 0), 50);
assert.equal(rate({ lines: [{}] }, 0), 7);
console.log("ok");
