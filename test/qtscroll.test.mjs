// node test/qtscroll.test.mjs : RFQ & quotations page with less scrolling (owner 2026-12-11 "lot of scrolling ... make it like different tabs")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const view = app.slice(app.indexOf('<section id="view-sales"'), app.indexOf("<!-- SALES DOCUMENTS -->"));

// page tabs: Quotations | Follow-ups | Value and won orders | Customers, one pane each
const tabs = view.slice(view.indexOf('id="salesTabs"'), view.indexOf("</div>", view.indexOf('id="salesTabs"')));
for (const k of ["qt", "fu", "val", "cu"]) {
  assert.ok(tabs.includes(`data-stab="${k}"`), k + " tab");
  assert.equal(view.split(`data-spane="${k}"`).length - 1, 1, k + " pane");
}
assert.ok(!view.includes('<div class="masters">'), "follow-ups and value panels are their own tabs, not side by side");
for (const id of ["dealForm", "mouldPick"]) assert.ok(!new RegExp(`id="${id}"[^>]*data-spane`).test(view), id + " pop-up stays outside the tabs");
assert.match(view, /data-spane="qt"[\s\S]*id="sb-board"[\s\S]*data-spane="fu"[\s\S]*id="fupList"[\s\S]*data-spane="val"[\s\S]*id="sb-bars"[\s\S]*data-spane="cu"[\s\S]*id="cu-body"/);
assert.match(app, /localStorage\.setItem\("zpo:salesTab",t\)/, "last tab remembered");
assert.match(app, /#view-sales \.soff\{display:none!important\}/);

// PC: each board column scrolls inside itself, height = rest of the screen, heading stays in view
assert.match(app, /\.sb-board \.sb-col\{max-height:var\(--sbmax,none\);overflow-y:auto/);
assert.match(app, /B\.style\.setProperty\("--sbmax",Math\.max\(320,/);
assert.match(app, /\.sb-board \.sb-col:not\(\.x\) h3\{position:sticky/);

// phone: one stage at a time with stage buttons, 30 cards then Show all; tiles in one swipe row; shorter customers list
assert.match(view, /id="sb-stg"/);
assert.match(app, /const one=ph&&!SB\.stage\?\(STAGES\.includes\(SB\.ph\)\?SB\.ph:"Quotation sent"\):""/);
assert.match(app, /limN\("sb-"\+s,one\?30:100\)/);
assert.match(app, /ph:SB\.ph\}\)/, "picked phone stage remembered");
assert.match(app, /#salesTiles\{display:flex!important;flex-wrap:nowrap;overflow-x:auto/);
assert.match(app, /const cuN=sbPhone\(\)\?50:200/);
console.log("qtscroll ok");
