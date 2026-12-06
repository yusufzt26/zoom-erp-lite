// node test/fmtcfg.test.mjs : Masters > Format settings sets the standard wording of every printed document
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
// the Masters list option is renamed
assert.ok(app.includes('<option value="salescfg">Format settings (print formats)</option>'));
assert.ok(!app.includes("Invoice settings (bank, terms)"));
// one entry per printed customer / supplier document
const docs = app.slice(app.indexOf("const FMT_DOCS=()"), app.indexOf("const FMT_F="));
for (const k of ["qt", "so", "dc", "inv", "rc", "jwo", "po", "dn", "cn"]) assert.ok(docs.includes(`{k:"${k}",`), "format missing for " + k);
// stored overrides fall back to the standard text
assert.ok(app.includes('const fmtOf=k=>{const d=fmtDoc(k);return Object.assign({},d?d.f:{},((M.fmtCfg||{})[k])||{})};'));
// sales order / invoice terms keep the old Invoice settings values as their standard
assert.ok(docs.includes("terms:sc.soTerms") && docs.includes("terms:sc.invTerms"));
// each print function reads its format
const body = (start) => { const i = app.indexOf(start); assert.ok(i >= 0, start); return app.slice(i, app.indexOf("\nfunction ", i + 10)); };
assert.ok(body("function docQuote(d)").includes('fmtOf("qt")'));
assert.ok(body("function sdDoc(t,x)").includes("fmtOf(t)"));
assert.ok(body("function taxInvCopy(x,copy)").includes('fmtOf("inv")'));
assert.ok(body("function docChallan(c)").includes('fmtOf("rc")'));
assert.ok(body("function docJwOut(c,o)").includes('fmtOf("jwo")'));
assert.ok(body("function docPO(p)").includes('fmtOf("po")'));
assert.ok(body("function docNote(t,x)").includes("fmtOf(t)"));
// no fixed wording left behind in those prints
for (const s of ["We hope our offer is in line", "Please mention our P.O. No. on your D.C.", "Received the above material in good condition."]) {
  assert.equal(app.split(s).length - 1, 1, "fixed text still in a print: " + s);
  assert.ok(docs.includes(s), "standard text kept in FMT_DOCS: " + s);
}
// the PO screen (paper view) follows the same format as the printed PO
assert.ok(!app.includes("<tr><td>1</td><td>Taxes</td><td>As Applicable</td></tr>"));
// new documents start with the configured terms
assert.ok(app.includes('terms:fmtOf("so").terms') && app.includes('terms:fmtOf("inv").terms'));
assert.ok(app.includes('const qtTermsFor=pl=>{const f=fmtOf("qt");return pl==="P1"?f.termsP1:f.terms};'));
console.log("fmtcfg ok");
