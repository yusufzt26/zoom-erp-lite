// node test/formfirst.test.mjs : a new or opened document form sits above the list of old ones, and a new tax invoice is previewed before saving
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
// invoice (new, or edited before its IRN): Save opens the preview; the preview's Save button saves
assert.ok(app.includes('if(id==="sd-save"){if(t==="inv")sdPreview(true);else sdSaveCur()}'));
const pv = app.slice(app.indexOf("function sdPreview("), app.indexOf("function sdSaveCur("));
assert.ok(pv.includes('if(b.dataset.pv==="save"){close();sdSaveCur()}'));
assert.ok(pv.includes("Back to correct"));
console.log("formfirst ok");
