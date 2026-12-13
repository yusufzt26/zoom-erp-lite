// node test/jbscroll.test.mjs : Production > Job board with less scrolling (owner 2026-12-13 "reduce scrolling of this, maximum possible")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const view = app.slice(app.indexOf('<section id="view-prod"'), app.indexOf('<datalist id="opnames">'));

// slim tiles row, then tabs Job board | Machine load | Running now, one pane each
assert.match(view, /class="ptiles" id="prodTiles"/);
for (const k of ["jb", "ld", "run"]) {
  assert.ok(view.includes(`data-ptab="${k}"`), k + " tab");
  assert.equal(view.split(`data-ppane="${k}"`).length - 1, 1, k + " pane");
}
assert.ok(!view.includes('<div class="masters">'), "machine load and running now are tabs, not under the board");
assert.ok(!/id="jobForm"[^>]*data-ppane/.test(view), "job card pop-up stays outside the tabs");
assert.match(app, /#view-prod \.poff\{display:none!important\}/);

// own search box id (it used to share id="pj-q" with Sales > Projects, so typing on the job board did nothing)
assert.equal(app.split('id="pj-q"').length - 1, 1, "pj-q only on Projects");
assert.match(view, /id="jb-q"/);
assert.match(app, /\$\("#jb-q"\)\.oninput=\(\)=>renderProd\(\)/);

const fn = app.slice(app.indexOf("function renderProd(){"), app.indexOf("function prodTab("));
// every status in one row; empty, Completed and Cancelled fold thin unless opened; choice kept
assert.match(app, /const pbFold=\(s,n\)=>s in PB\.t\?!PB\.t\[s\]:\(!n\|\|s==="Completed"\|\|s==="Cancelled"\)/);
assert.match(fn, /gridTemplateColumns=one\?"":SV\.map\(s=>pbFold\(s,G\[s\]\.length\)\?"34px":"var\(--sbw\)"\)/);
assert.match(app, /local\.set\("pbUI"/);
// columns capped (limN / limMore), cards grouped once (no filter per status over all jobs)
assert.match(fn, /limN\("pb-"\+s,n\)/);
assert.match(fn, /limMore\("pb-"\+s,L\.length,n,renderProd\)/);
assert.ok(!/J\.filter\(j=>j\.status===s\)/.test(fn));
// two-line card, customer + part only for customer-name users
const card = app.slice(app.indexOf("function pbCard("), app.indexOf("function renderProd(){"));
assert.match(card, /CU&&j\.cust\?/);
assert.match(card, /CU\?esc\(j\.desc/);
assert.ok(!card.includes("height:6px"), "no big empty progress bar");
// PC columns scroll inside (height = rest of screen); phone one status at a time with chips
assert.match(app, /function pbFit\(\)\{[^\n]*--sbmax/);
assert.match(view, /class="sbstg" id="pb-stg"/);
assert.match(fn, /one=ph\?/);
// pick lists filled after the first paint, only the shown tab is drawn
assert.match(fn, /setTimeout\(\(\)=>requestAnimationFrame\(/);
assert.match(fn, /if\(PB\.tab==="ld"\)\$\("#pj-load"\)/);
assert.match(fn, /if\(PB\.tab==="run"\)\$\("#pj-running"\)/);
console.log("jbscroll ok");
