// node test/qtrev.test.mjs : quotation revisions keep every earlier copy (owner 9 Dec 2026)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const help = readFileSync(new URL("../public/help.js", import.meta.url), "utf8");
assert.ok(app.includes('id="dl-rev" type="button"'), "Revise button on the quotation");
assert.ok(!app.includes('<input id="dl-rev"'), "no hand-typed revision number");
assert.ok(app.includes("rec.revs=(old.revs||[]).concat([qtRvSnap(old,me.name,rec.updatedAt)])"), "saving a revision keeps the earlier copy");
assert.ok(app.includes("const {_new,_signDef,_rv,_rvAsk,_gd,...rec}=d"), "revision working flags are not saved");
assert.ok(app.includes("${qtRvList(d)}") && app.includes("data-qtrvpdf"), "Revisions list with Open and PDF");
assert.ok(app.includes("WAS REPLACED BY R"), "old copy is marked on print");
assert.ok(app.includes('Revised ":""}Quotation'), "mail subject says Revised");
assert.ok(help.includes('id: "qt-revise"'), "Help answer");
// the snapshot keeps what was printed
const keys = app.slice(app.indexOf("const QT_RV_KEYS="), app.indexOf("const qtRvLbl"));
for (const k of ["lines", "gst", "terms", "title", "ref", "qtDate"]) assert.ok(keys.includes(`"${k}"`), k + " kept");
console.log("ok");
