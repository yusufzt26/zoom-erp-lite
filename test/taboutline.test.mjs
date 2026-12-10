// node test/taboutline.test.mjs : every tab strip (.htabs) gives each tab its own thin outline so tabs do not read as one
// run of words (owner 2026-12-10): fluorescent orange in light mode, light blue in dark mode, small gap, open tab tinted + underlined.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes(':root{--tabline:#ff5f1f}html[data-theme="dark"]{--tabline:#7ab8f0}'), "orange in light, light blue in dark");
assert.ok(app.includes(".htabs{gap:6px}.htabs button{border:1px solid var(--tabline)"), "each tab outlined, with a gap");
assert.ok(/\.htabs button\[aria-selected="true"\]\{background:color-mix\(in srgb,var\(--tabline\)[^}]*box-shadow:inset 0 -3px 0 var\(--tabline\)/.test(app), "open tab clearly marked");
// every tab strip in the app uses .htabs (Masters chips are pills with their own border)
const strips = app.match(/class="[^"]*" [^>]*role="tablist"/g) || [];
for (const s of strips) assert.ok(/htabs|mchips/.test(s), "tab strip without outline style: " + s);
console.log("taboutline ok");
