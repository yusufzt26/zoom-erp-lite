// node test/budenter.test.mjs : Enter / Down in the project budget table moves to the same box in the next row (owner 2026-12-11)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const a = app.indexOf("const budKCol="), b = app.indexOf("/* the budget is made in the New project window");
assert.ok(a > 0 && b > a, "budget key handler is in app.html");
let H = null;
const document = { addEventListener: (t, f) => { if (t === "keydown") H = f } };
new Function("document", app.slice(a, b))(document);
assert.ok(H, "keydown listener added");
// a tbody with Budget ₹ boxes of headings, an in-house amount, an hours box and a locked box
const mk = (d, dis) => { const el = { tagName: "INPUT", dataset: d, disabled: !!dis, focus() { F = el }, select() {}, scrollIntoView() {} }; return el };
let F = null;
const I = [mk({ bud: "Raw material" }), mk({ bud: "BOP" }), mk({ bud: "Wooden box" }, true), mk({ bud: "Other" }), mk({ bx: "0", bxk: "h" }), mk({ bx: "0", bxk: "amt" }), mk({ bx: "0", bxk: "hrs" }), mk({ bx: "1", bxk: "amt" })];
const tb = { querySelectorAll: () => I };
I.forEach(x => { x.closest = s => s === "tbody" ? tb : null });
const press = (t, key, shift) => { let pd = false; F = null; H({ target: t, key, shiftKey: !!shift, preventDefault() { pd = true } }); return pd };
assert.ok(press(I[0], "Enter")); assert.equal(F, I[1], "Enter -> next row");
press(I[1], "Enter"); assert.equal(F, I[3], "locked box skipped");
press(I[3], "ArrowDown"); assert.equal(F, I[5], "last heading -> first in-house amount");
press(I[5], "Enter"); assert.equal(F, I[7], "hours box not in the Budget column");
press(I[7], "ArrowUp"); assert.equal(F, I[5]);
press(I[5], "Enter", true); assert.equal(F, I[3], "Shift+Enter goes up");
press(I[7], "Enter"); assert.equal(F, null, "last box stays");
press(I[0], "ArrowLeft"); assert.equal(F, null, "other keys untouched");
console.log("budenter ok");
