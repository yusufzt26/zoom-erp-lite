// node test/soacctbtns.test.mjs : sales order opened by Accounts (view only on SO, but can make challans / invoices) shows Make challan + Make invoice (owner 2026-12-19)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
// Make challan / Make invoice on a saved SO follow dc.create / inv.create, not the SO's own edit right
assert.ok(app.includes('${!isNew&&t==="so"?`${has("dc.create")?`<button class="btn" type="button" id="sd-mkdc">Make challan</button>`:""}${has("inv.create")?`<button class="btn" type="button" id="sd-mkinv">Make invoice</button>`'));
assert.ok(!app.includes('t==="so"&&!ro?`${has("dc.create")'));
// Sales challan: Make invoice needs inv.create (Open invoice needs inv.view), never on an old-ERP challan
assert.ok(app.includes('${!isNew&&t==="dc"&&!x.old&&has(x.inv?"inv.view":"inv.create")?`<button class="btn" type="button" id="sd-mkinv">'));
