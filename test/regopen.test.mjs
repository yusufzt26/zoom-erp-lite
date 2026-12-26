// node test/regopen.test.mjs : a click on a Sales / Purchase register line opens its document (owner 2026-12-25)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const grab = re => { const m = app.match(re); assert.ok(m, "found " + re); return m[0]; };
const regTag = new Function(grab(/const regTag=[^\n]*\n/) + ";return regTag")();
const r = regTag({ Type: "Invoice", "Doc No": "J0340", "Invoice total": 1 }, "inv", "P2-2026-27-340");
assert.equal(r._o, "inv:P2-2026-27-340", "row knows its document");
assert.deepEqual(Object.keys(r), ["Type", "Doc No", "Invoice total"], "the link is not a column (screen table, Excel, search)");
const rows = grab(/function gstRegRows\(kind,mo\)\{[\s\S]*?\n  return rows\}/);
for (const t of ['"inv",invKey(v)', '"cn",ntId("cn",n)', '"grn",g.no', '"dn",d.no']) assert.ok(rows.includes(t), "tagged: " + t);
assert.equal((rows.match(/rows\.push\(regTag\(/g) || []).length, 5, "every row kind is tagged (invoice, cancelled invoice, credit note, GRN, debit note)");
assert.ok(app.includes('<tr${r._o?` class="rego" data-rego="${esc(r._o)}" tabindex="0"'), "register rows carry the link, also in the GST & tax copy");
const open = grab(/function regOpen\(o\)\{[\s\S]*?\n(?=document\.addEventListener)/);
assert.ok(open.includes('sdOpen("inv",x,false)') && open.includes("grnView(id)") && open.includes("renderNoteForm()"), "invoice form, GRN window, credit / debit note form");
assert.ok(open.includes('!has("inv.view")') && open.includes('!has(t+".view")'), "rights are checked before opening");
assert.ok(app.includes('if(id==="sd-close"){const rb=regRetFor(') && app.includes('if(id==="nt-close"){const rb=regRetFor('), "closing goes back to the register");
console.log("regopen ok");
