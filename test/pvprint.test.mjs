// node test/pvprint.test.mjs : Preview + Print on tax invoice, sales challan, returnable challan, job work return challan, quotation and PO (forms and list rows);
// Send by mail / WhatsApp / My email hidden for now (owner 2026-12-12)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(/const SEND_ON=false;\nconst sendBtns=\(kind,ref,small\)=>!SEND_ON\?"":/.test(app), "sendBtns gives nothing while SEND_ON is false");
assert.ok(app.includes('const off=!SEND_ON||'), "PO form mail / WhatsApp buttons stay hidden");
assert.ok(/id="btn-mymail" role="menuitem" hidden/.test(app), "My email hidden in Settings");
assert.ok(app.includes('class="pvp"') && app.includes(".pvp{display:contents}"), "Preview/Print pair kept out of the More menu");
for (const [what, s] of [["PO list", 'pvBtns("po","#"+i)'], ["sales lists", 'pvBtns("sd",t+":"+sdId(t,x))'], ["returnable challans", 'pvBtns("rc",c.no)'], ["quotation list", 'pvBtns("qt",dealKey(d))']])
  assert.ok(app.includes(s), what + " rows have Preview and Print");
assert.equal(app.split('pvBtns("jw",c.no)').length - 1, 2, "job work inward list + job work desk have Preview and Print of the return challan");
for (const id of ["sd-print", "dl-print", "btn-po-prev"]) assert.ok(app.includes(`id="${id}"`) && app.includes(id === "btn-po-prev" ? '$("#btn-po-prev").onclick' : `id==="${id}"`), id + " on the form, with its handler");
assert.ok(app.includes('document.addEventListener("click",e=>{const b=e.target.closest("[data-pvd],[data-prd]")'), "one click handler for every Preview / Print");
console.log("pvprint ok");
