// node test/acctscroll.test.mjs : Accounts page with less scrolling (owner 2026-12-10 "reduce scrolling and optimise for this page")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const view = app.slice(app.indexOf('<section id="view-acct"'), app.indexOf("<!-- REPORTS -->"));

// HR payments: one heading line with a summary, (i) for the note, Last closed folded
assert.match(view, /<h2 class="sec">HR payments to make<\/h2><span class="note" id="pcrAcctSum"/);
assert.match(view, /id="pcrAcctInfo"/);
assert.match(view, /id="pcrAcctHelp"[^>]*hidden>Approved by the Director or Admin/);
assert.match(view, /id="pcrAcctLast"[^>]*hidden>/);
assert.match(app, /const pcrAccUI=\{last:false,help:false\}/, "Last closed and the note start folded");
assert.match(app, /Nothing to pay right now\. 👍/);
assert.match(app, /pcrAccUI\.last&&R\.length\?/, "closed rows drawn only when opened");
assert.ok(!/Last closed<\/b><\/div>`\+pcrRows\(R/.test(app), "old tall Last closed table gone");

// GRNs to book: heading, count, search, filters and Export to Excel in one tool row; newest 25 drawn
const bar = view.slice(view.indexOf('id="apend-bar"'), view.indexOf('<div id="acctPending">'));
for (const id of ["apend-n", "apend-q", "apend-flt", "apend-sup", "apend-due", "prj-apend", "per-apend", "apend-sort", "apend-clr", "apend-xl"])
  assert.ok(bar.includes(`id="${id}"`), id + " in the tool row");
assert.ok(bar.includes('<h2 class="sec">GRNs to book</h2>'));
assert.match(app, /R\.slice\(0,limN\("apend",25\)\)\.map\(acctRow\)/);
assert.match(app, /limMore\("apend",R\.length,25,/, "Show all, and Export expands it first");
assert.match(app, /#apendPanel \.xlbar \[data-xlx\]/, "Export button uses the list's own export");
assert.match(app, /#apend-bar \.perdates\{display:none\}#apend-bar\.apcus \.perdates\{display:inline-flex\}/, "From/To only for From – To dates");
assert.match(app, /limN\("acctDone",25\)/, "Booked and paid GRNs: newest 25");
console.log("acctscroll ok");

// Tabs (owner 2026-12-10 "accounts page, make tabs, to avoid scrolling")
const tabs = view.slice(view.indexOf('id="acctTabs"'), view.indexOf("</div>", view.indexOf('id="acctTabs"')));
for (const k of ["pay", "book", "vend", "cust", "bank", "adv", "done", "dn"]) {
  assert.ok(tabs.includes(`data-atab="${k}"`), k + " tab");
  assert.ok(view.includes(`data-apane="${k}"`), k + " pane");
}
for (const id of ["acctDetail", "vendDetail", "dnForm"]) assert.ok(!new RegExp(`id="${id}"[^>]*data-apane`).test(view), id + " pop-up stays outside the tabs");
assert.match(app, /localStorage\.setItem\("zpo:acctTab",t\)/, "last tab remembered");
assert.match(app, /show\("acct"\);acctTab\("cust"\)/, "statement link opens Customers tab");
assert.match(app, /#view-acct \.apoff\{display:none!important\}/);
console.log("acct tabs ok");
