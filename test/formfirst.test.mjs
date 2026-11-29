// node test/formfirst.test.mjs : a new or opened document form sits above the list of old ones, a new tax invoice is previewed before saving, and every preview can print or download the PDF
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const before = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b); assert.ok(i > 0 && j > 0, `missing ${i < 0 ? a : b}`); assert.ok(i < j, `${a} should come before ${b}`) };
for (const t of ["so", "dc", "inv"]) before(`id="${t}-form"`, `id="${t}-list"`);
before('id="cnForm"', 'id="cnList"');
before('id="dnForm"', 'id="acctPending"');
before('id="dealForm"', 'id="sb-board"');
before('id="grnForm"', 'id="grnPOs"');
before('id="rgpForm"', 'id="rgpList"');
before('id="jwGrnSlot"', 'id="jwList"');
before('id="slipForm"', 'id="stkTable"');
before('id="jobForm"', 'id="pj-board"');
before('id="jwbForm"', 'id="jwdList"');
// new invoice: Save opens the preview; the preview saves first, then prints or downloads the PDF
assert.ok(app.includes('if(id==="sd-save"){if(sdCur.isNew&&t==="inv")sdPreview();else sdSaveCur()}'));
const pv = app.slice(app.indexOf("function sdPreview("), app.indexOf("function sdSaveCur("));
assert.ok(pv.includes('run:how=>sdSaveCur(how)'));
assert.ok(app.includes('if(how)docOut(how,sdDoc(t,saved),sdFile(t,saved))'));
const dp = app.slice(app.indexOf("function docPv("), app.indexOf("function docPv(") + 4000);
for (const s of ["Back to correct", "and print", "and download PDF", 'data-pv="print"', 'data-pv="pdf"', "printDoc(o.doc,o.file)", "savePDF(o.doc,o.file)"]) assert.ok(dp.includes(s), "docPv: " + s);
// every document preview goes through docPv (Print + Download PDF)
for (const s of ["function rgpPreview(){", "function rgpView(c){", "function ntPreview(){", 'id="dl-prev"', 'id="jb-prev"', 'id="cs-prev"', 'id="btn-q-prev"', 'id="btn-e-prev"']) assert.ok(app.includes(s), "missing " + s);
assert.ok(app.includes('$("#btn-print").onclick=()=>{if(po)printDoc(docPO(po),poFile(po))}'));
// only the document prints
assert.ok(app.includes("body.printing>*:not(#printHost){display:none!important}"));
console.log("formfirst ok");
