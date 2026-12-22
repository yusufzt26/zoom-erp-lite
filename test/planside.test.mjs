// node test/planside.test.mjs : plan window beside Machine load on a PC (owner 2026-12-17: "why we are not able to use multiple windows ... machine load chart and planning sheet")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes("function pplSideSync(") && app.includes("function pplSideSet(on)"), "side mode functions");
assert.ok(app.includes('localStorage.getItem("zpo:pplSide")==="1"') && app.includes('localStorage.setItem("zpo:pplSideW"'), "side mode and width remembered in this browser");
assert.ok(app.includes('${W.hv?"":pplSideBtn()}<button class="btn" type="button" id="ppl-x"'), "◧ Beside Machine load button in the plan header, before ✕");
assert.ok(app.includes('if(id==="ppl-side"){pplSideSet(!pplSide);return}'), "button toggles side mode");
assert.ok(/if\(on\)\{pplTab="load";const v=\$\("#view-ppl"\);if\(v&&v\.hidden\)show\("ppl"\);else renderPpl\(\)/.test(app), "turning it on shows Planning > Machine load on the left");
// layout: PC only, no dark cover, the page on the left stays usable
const css = app.slice(app.indexOf(".pplsideb,.pplsdrag{display:none}"), app.indexOf(".pplsideb,.pplsdrag{display:none}") + 1200);
assert.ok(css.includes("@media (min-width:1000px)"), "only on a PC-size screen");
assert.ok(css.includes("body.pplside{padding-right:var(--pplsw,50vw)}"), "page moves left of the plan");
assert.ok(/body\.pplside #pplWin\.modal\{left:auto;width:var\(--pplsw,50vw\);background:none;padding:0;[^}]*pointer-events:none\}/.test(css), "no dark cover; clicks outside the plan reach the page");
assert.ok(css.includes("body.pplside #pplWin .mpbox{pointer-events:auto"), "the plan itself still takes clicks");
assert.ok(!/body:has|:root:has|html:has/.test(css), "no :has() on body (speed rule)");
// body class follows the plan window (opened, minimised, closed) without scanning the page
assert.ok(app.includes('if(tr)fpTray();navSync();if(typeof pplSideSync==="function")pplSideSync()}).observe(document.body,{childList:true});'), "body observer keeps the class in step");
assert.ok(app.includes('fpTray();navSync();if(typeof pplSideSync==="function")pplSideSync()}\n/* a window of a kind'), "minimise / restore keeps the class in step");
assert.ok(/function pplSideSync\(\)\{const w=document\.getElementById\("pplWin"\),on=pplSide&&!!w&&!w\.classList\.contains\("mmin"\)/.test(app), "minimised plan = full page again");
// ←/→ day keys on the Week still work while the plan is beside
assert.ok(app.includes(':not(.mmin)"+(document.body.classList.contains("pplside")?":not(#pplWin)":"")'), "arrow keys ignore the docked plan");
console.log("planside ok");
