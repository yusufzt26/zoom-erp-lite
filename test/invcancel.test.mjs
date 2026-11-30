// node test/invcancel.test.mjs : cancelled / fully credit-noted invoices drop out of dues, sales, stock, billed qty and Send to Tally
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes("const invDue0=x=>x.old||x.cancelled?0:"), "cancelled invoice has nothing to collect");
assert.ok(app.includes('CN_VOID="Invoice cancelled (full value)"'));
assert.ok(app.includes('const invVoid=v=>!!v.cancelled||(cnotes.length>0&&idx("cnotes:void",cnotes,A=>new Set(A.filter(c=>c.reason===CN_VOID).map(c=>c.inv))).has(ntInvId(v)));'));
assert.ok(app.includes('(grpBy("invoices:so",invoices,v=>v.so).get(String(so))||[]).filter(v=>!invVoid(v))'), "SO billed qty skips void invoices");
assert.ok(app.includes('&&!v.old&&!v.cancelled).forEach(v=>out(v,"INV "'), "no stock out for cancelled invoices");
assert.ok(app.includes('invoices.filter(v=>!v.cancelled&&!v.old&&v.date'), "Send to Tally skips cancelled");
assert.ok(app.includes('Type:"Invoice (cancelled)"') && app.includes('"Taxable value":0,"GST %":"",CGST:0,SGST:0,IGST:0,"Invoice total":0'), "sales register shows cancelled invoices with zero values");
for (const id of ["sd-cnl", "sd-cnl-mark", "sd-fullcn", "sd-cnl-undo"]) assert.ok(app.includes(`id==="${id}"`), id + " handler");
assert.ok(app.includes("function invCnlSection(x)") && app.includes("${gstSection(\"inv\",x)}${invCnlSection(x)}"));
console.log("invcancel ok");
// edit before IRN (and job work balance lines)
assert.ok(app.includes('const invCanEdit=x=>!!x&&!x.irn&&!x.cancelled&&!x.old&&has("inv.edit");'));
assert.ok(app.includes('if(id==="sd-save"){if(t==="inv")sdPreview(true);else sdSaveCur()}'), "invoice edits are previewed too");
assert.ok(app.includes("function invJwBalance(x,saved)") && app.includes('id==="sd-jwbal"'));
console.log("invedit ok");
