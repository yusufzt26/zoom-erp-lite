// node test/earnhide.test.mjs : MY ZT Home "Earned so far" shows dots until tapped, tap again hides it (owner 2026-12-25)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
assert.ok(my.includes('<div class="gl rv" role="button" tabindex="0" aria-pressed="false" data-rv="${esc(rs(M.earned))}"'), "earned tile is a tap-to-see tile");
assert.ok(!my.includes('<span class="gv">${M?rs(M.earned):"–"}</span>'), "amount is no longer drawn straight away");
assert.ok(my.includes("function rvTog(t)") && my.includes('closest(".gl.rv");if(t)rvTog(t)'), "tap shows / hides the amount");
assert.ok(my.includes("v.innerHTML=on?esc(t.dataset.rv)"), "amount escaped when shown");
console.log("earnhide ok");
