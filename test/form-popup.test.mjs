// node test/form-popup.test.mjs : New / open quotation and sales order show as a pop-up over their list, full screen on the phone; New project full screen on the phone
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
// owner 2026-12-08: "apart from masters, do it for all"
for (const f of ["#dealForm","#mouldPick","#fu-form","#cu-form","#so-form","#dc-form","#inv-form","#cnForm","#reqForm","#rgpForm","#jwForm","#jwbForm","#slipForm","#acctDetail","#vendDetail","#dnForm","#pcrAcctForm","#jobForm","#empForm","#salForm","#lvForm","#advForm","#cashForm","#pcrForm","#kzOpen","#poutForm","#capaForm","#mrForm","#macForm","#pmForm","#advNewBox"])
  assert.ok(new RegExp('const FPOP=\\[[^\\]]*"' + f + '"').test(app), f + " pops up");
assert.ok(app.includes('const FPOP_VIEWS=["est","po"]') && app.includes("function curV()"), "Pre-estimate and PO pages pop up over the page they came from");
assert.ok(app.includes('if(under){const u=$("#view-"+under);if(u)u.hidden=false}'), "page under the PO stays visible");
assert.ok(app.includes('id="fu-open"') && app.includes('id="cu-open"'), "follow-up and customer add rows became pop-ups");
assert.ok(app.includes('<form class="addrow" id="m-dept-form">'), "Masters add rows stay in the page");
assert.ok(app.includes("function fpopSync(") && app.includes('bg.id="fpopBg"'), "pop-up sync and backdrop");
assert.ok(app.includes('h.setAttribute("data-fpback","")') && app.includes('class="mback" data-ztback title="Back (closes this window)"'), "pop-up form gets a Back button that uses the shared Back");
assert.ok(app.includes("data-fpminb") && app.includes("function fpTray(") && app.includes("function fpRestore("), "Minimise puts a pop-up in the bar at the bottom and brings it back");
assert.ok(app.includes("!f.dataset.fpmin&&V.contains(f)"), "Back skips minimised windows");
assert.ok(app.includes('f.classList.contains("fpop")))||null}'), "Back closes a popped form even when it opened with its page");
assert.ok(app.includes('"#vendDetail","#mouldPick","#dealForm"'), "Mould Estimator pick closes on Back before the quotation");
assert.ok(/\.fpop\{position:fixed;z-index:38/.test(app) && app.includes("#mouldPick.fpop{z-index:39}"), "pop-up sits below .modal (40) so + New customer / item windows open above it");
assert.ok(/\.fpop,section\.fpop\{top:0;bottom:0;width:100%/.test(app), "full screen on the phone");
assert.ok(app.includes("#pjNewWin.modal{padding:0;align-items:stretch}"), "New project window full screen on the phone");
assert.ok(/\.toast\{[^}]*z-index:1100\}/.test(app), "messages show above pop-ups");
console.log("form-popup ok");
