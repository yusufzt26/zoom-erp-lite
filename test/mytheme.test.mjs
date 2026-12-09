// MY ZT screen colours: Auto (follow the phone), Light, Dark; the choice is kept on the phone and applied before the page draws.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
const head = my.slice(0, my.indexOf("<body>"));
assert.ok(head.includes('localStorage.getItem("zt-ess-mode")') && head.includes('setAttribute("data-theme",m)'), "saved choice applied in <head>, no flash");
assert.ok(/@media \(prefers-color-scheme:dark\)\{:root:not\(\[data-theme=light\]\)\{/.test(my), "Auto still follows the phone unless Light is chosen");
assert.ok(my.includes(":root[data-theme=dark]{color-scheme:dark;--bg:#0e1820"), "Dark chosen works on a light phone");
assert.ok(my.includes('id="hThm"') && my.includes('["auto","light","dark"]') && my.includes("thmCard()"), "header button cycles, More has the three choices");
// text stays readable in both modes (owner 2026-12-09: some text invisible after switching): white text sits only on fills made for it
assert.ok(my.includes(":root[data-theme=light]{color-scheme:only light}") && my.includes('<meta name="color-scheme" content="light dark">'), "Light chosen is never repainted by a browser's forced dark mode");
assert.ok(/--acc-bg:#1d7d99;--bad-solid:#d32f2f/.test(my), "dark mode has darker button fills for white text");
assert.ok(!/background:var\(--(accent|bad)\)[^}"]*color:#fff/.test(my), "no white text on the light dark-mode accent / red");
const js = my.slice(my.indexOf("<body>"));
assert.ok(js.includes('font-weight="800" style="fill:var(--ink)">${amtCr(sold)} sales so far'), "payout speedometer sales text has a theme colour (was default black on dark)");
for (const c of ["#6a4fc4", "#7b8b93", "#7d8b99", "#e9f7ef", "#c98a00"]) assert.ok(!js.includes(c), "fixed colour " + c + " replaced by a theme colour");
console.log("mytheme ok");
