// MY ZT screen colours: Auto (follow the phone), Light, Dark; the choice is kept on the phone and applied before the page draws.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
const head = my.slice(0, my.indexOf("<body>"));
assert.ok(head.includes('localStorage.getItem("zt-ess-mode")') && head.includes('setAttribute("data-theme",m)'), "saved choice applied in <head>, no flash");
assert.ok(/@media \(prefers-color-scheme:dark\)\{:root:not\(\[data-theme=light\]\)\{/.test(my), "Auto still follows the phone unless Light is chosen");
assert.ok(my.includes(":root[data-theme=dark]{color-scheme:dark;--bg:#0e1820"), "Dark chosen works on a light phone");
assert.ok(my.includes('id="hThm"') && my.includes('["auto","light","dark"]') && my.includes("thmCard()"), "header button cycles, More has the three choices");
console.log("mytheme ok");
