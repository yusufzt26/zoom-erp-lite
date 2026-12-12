// node test/grnedit.test.mjs : Store can correct a GRN (owner 2026-12-12). Full until Accounts books it, then only DC / vehicle / remarks;
// qty locked when a debit note is made against it; stock check on cuts; PO received mark kept in step; every change logged in g.edits
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
for (const f of ["../app.html", "../public/index.html"]) {
  const app = readFileSync(new URL(f, import.meta.url), "utf8");
  assert.ok(app.includes("function grnEdit(no)") && app.includes("function grnSaveEdit(e)") && app.includes("function grnLock(g)"), f + ": correct GRN code");
  assert.ok(app.includes('data-gvedit="${esc(g.no)}">✏️ Correct GRN</button>') && app.includes('data-gedit="${esc(g.no)}"'), f + ": Correct button in the GRN window and list");
  assert.ok(app.includes('const GRN_TXT=["dc","dcDate","vehicle","remark"]'), f + ": fields still open after booking");
  assert.ok(app.includes('if(grn._ed){const r=grnSaveEdit(grn)'), f + ": Save changes goes through grnSaveEdit");
  assert.ok(app.includes("g.edits=(g.edits||[]).concat({at:new Date().toISOString(),by:me.name,ch})"), f + ": edit log");
  assert.ok(app.includes("${rgpLogHtml(g)}"), f + ": edit log shown in the GRN window");
  /* the form sits outside the tab panes so it opens from the GRNs created tab too */
  assert.ok(app.indexOf('id="grnForm"') < app.indexOf('data-gpane="po"'), f + ": GRN pop-up outside the POs waiting pane");
}
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const blk = app.slice(app.indexOf("const GRN_TXT="), app.indexOf("/* ---------- read a document"));
assert.ok(blk.includes('g.status!=="With accounts"') && blk.includes("only:true,qty:true"), "booked = only text fields");
assert.ok(blk.includes('grpBy("dnotes:grn"'), "debit notes looked up through an index");
assert.ok(blk.includes("only ${fmt0(Math.max(0,S.get(k)||0))} left in the store"), "cut refused when issued");
assert.ok(blk.includes('p.recv==="Closed"&&!p.closeNote'), "PO reopened only when closed by receipt, not by hand");
assert.ok(blk.includes("Accounts booked this GRN while you were correcting it"), "booked meanwhile = qty refused");
console.log("grnedit ok");
