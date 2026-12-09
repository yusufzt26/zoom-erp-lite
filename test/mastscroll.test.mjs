// node test/mastscroll.test.mjs : Masters with less scrolling (owner 2026-12-09): no blank scroll, list chips, one tool row with notes behind (i), budget tables folded, phone cards, Projects search
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
// 1 hidden pickers (select.cb-h, position:absolute) stay inside a list's scroll box, so no page of blank scrolling under a list
assert.ok(app.includes(".tablebox{position:relative}"), "tablebox holds absolute children");
// 2 list chips drive the old picker (Back steps still use mast-pick)
assert.ok(app.includes('id="mast-chips"') && app.includes('<select id="mast-pick" class="mpick-sel" aria-label="Show list" hidden>'), "chips + hidden picker");
assert.ok(app.includes("function mastChips()") && app.includes(";mastChips()}"), "chips redrawn with the picker");
// 3 tool row: + New in the heading row, long notes behind (i), Excel in the row
assert.ok(!app.includes('class="row mpnewrow"'), "no separate + New row");
for (const k of ["sup", "cust", "item"]) assert.ok(app.includes(`<button class="btn primary" type="button" data-mpnew="${k}">`), "+ New in tool row " + k);
assert.ok((app.match(/class="note mhelp"/g) || []).length >= 4, "help notes folded");
assert.ok(app.includes("[data-mp]:not(.shownotes) .mhelp{display:none}") && app.includes('P.classList.toggle("shownotes")'), "(i) shows notes");
assert.ok(app.includes('P.querySelector(":scope>.xlbar [data-xlx]")'), "Excel button uses the list export");
// 4 Purchase types: budget tables folded with a summary
assert.ok(app.includes('<details class="mfold" id="budFold1">') && app.includes('<details class="mfold" id="budFold2">'), "budget folds");
assert.ok(app.includes('id="budCapRow"') && app.includes('id="budSplitRow"') && app.includes('id="budIHRow"'), "budget rows kept");
assert.ok(app.includes('$("#budSum1")') && app.includes('$("#budSum2")'), "fold summaries");
// 5 phone cards open the same Edit window; table view still there
assert.ok(app.includes('id="ms-cards"') && app.includes('id="mc-cards"') && app.includes('id="mi-cards"'), "card boxes");
assert.ok(app.includes("function mCards(kind,box,L,line,ok)") && app.includes('data-mpedit="${kind}:${i}"'), "cards open Edit window");
assert.ok(app.includes("data-mctab") && app.includes('P.classList.toggle("mtable")'), "Table view on phone");
// Projects: search + 50 at a time
assert.ok(app.includes('id="mp-q"') && app.includes('id="mp-more"') && app.includes("PL.slice(0,mpShow)"), "projects search and paging");
console.log("mastscroll ok");
