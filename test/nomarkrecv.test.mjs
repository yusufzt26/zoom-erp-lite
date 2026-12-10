import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
test("Mark fully received and Close N shown buttons are gone", () => {
  for (const id of ['id="btn-saved-close"', 'id="savedCloseAsk"', 'id="gpoBulk"', 'id="btn-gpo-close"', 'id="gpoCloseAsk"', "data-gclose", 'id="btn-jwd-close"'])
    assert.ok(!app.includes(id), id + " removed");
  assert.ok(!app.includes("Mark fully received"), "no Mark fully received text left");
  assert.ok(app.includes('data-grnpo="${esc(p.no)}">Receive</button>'), "GRN Receive button kept");
  assert.ok(app.includes("data-jwclose"), "single inward close kept");
  assert.ok(app.includes('id="repChkClose"'), "Reports old ERP PO clean-up kept");
});
