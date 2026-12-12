// node test/grnview.test.mjs : GRN list rows open the GRN in a read-only pop-up window (View button + click anywhere on the row)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
for (const f of ["../app.html", "../public/index.html"]) {
  const app = readFileSync(new URL(f, import.meta.url), "utf8");
  assert.ok(app.includes('data-gview="${esc(g.no)}"') && app.includes('>View</button>`,grnCanEdit(g,gER)?'), f + ": GRN list row has a View button (row click uses it)");
  assert.ok(app.includes("function grnView(no)") && app.includes('d.id="grnViewWin"'), f + ": GRN view window");
  assert.ok(app.includes('if(v){grnView(v.dataset.gview);return}poPdfClick(e)'), f + ": View opens the window, PO PDF still works");
  assert.ok(app.includes("#grnViewWin.modal{padding:0;align-items:stretch}"), f + ": full screen on phone");
}
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = app.slice(app.indexOf("function grnView(no)"), app.indexOf('$("#grnList").addEventListener("click"'));
assert.ok(!/<input|<select|<textarea/.test(body), "view window is read only");
console.log("grnview ok");
