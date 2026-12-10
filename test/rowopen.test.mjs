// node test/rowopen.test.mjs : clicking anywhere on a list row opens the record (same as its View / Open / Edit button); buttons, menus, boxes and the actions cell keep their own job
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes("function rowOf(") && app.includes("function rowOpenBtn("), "row helpers");
assert.ok(app.includes('return rowOwnOpen(r)||f("View")||f("Open")||f("Review")||f("Edit")||null'), "a data-rowopen button first, then View, Open, Review, Edit");
assert.ok(app.includes("if(rowOwnOpen(r))return r;"), "rows with a data-rowopen button open even when they have type-in boxes");
for (const [what, s] of [["POs waiting", 'data-gpview="${saved.indexOf(p)}" data-rowopen'], ["supplier dues", 'data-vend="${esc(v.sup)}" data-rowopen'], ["customer statements", '" data-rowopen"}>${csSel===r.cust?"Close":"Statement"}'],
  ["customers", 'data-mpedit="cust:${i}" data-rowopen'], ["stock ledger", 'data-ledger="${esc(i.k)}" data-rowopen'], ["salary slip", 'data-salslip="${esc(e.id)}" data-rowopen'], ["CAPA", 'data-capaop="${esc(c.no)}" data-rowopen']])
  assert.ok(app.includes(s), what + " row opens on click");
assert.ok(app.includes('"#advNewBox","#stkLedger","#csDet"];'), "stock ledger and customer statement open as pop-up windows");
assert.ok(app.includes('b.getClientRects().length||b.closest(".am-menu")'), "a View / Open folded into the row's More menu still opens the row");
const skip = (app.match(/const ROW_SKIP="([^"]+)"/) || [])[1] || "";
for (const s of ["a", "button", "input", "select", "textarea", "label", "summary", "[role=menu]", ".acts", "td.act", "td.sel", "[data-ri]", "tr.bgrp", "tr.gdrow", ".reqrow"]) assert.ok(skip.split(",").includes(s), "row click leaves " + s + " alone");
assert.ok(app.includes('input:not([type=checkbox]):not([disabled]),select,textarea"))return null'), "form line rows with boxes to type in are not openable");
assert.ok(app.includes("String(window.getSelection()||\"\");if(sel.trim())return"), "selecting text to copy does not open the record");
assert.ok(app.includes('[data-rowck="1"]{cursor:pointer}'), "openable rows show a hand cursor");
assert.equal((app.match(/function rowOpenBtn\(/g) || []).length, 1);
console.log("rowopen ok");
