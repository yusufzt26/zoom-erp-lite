// node test/form-popup.test.mjs : New / open quotation and sales order show as a pop-up over their list, full screen on the phone; New project full screen on the phone
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('const FPOP=["#dealForm","#mouldPick","#so-form"]'), "quotation, estimate pick and sales order forms pop up");
assert.ok(app.includes("function fpopSync(") && app.includes('bg.id="fpopBg"'), "pop-up sync and backdrop");
assert.ok(app.includes('b.setAttribute("data-fpback","")') && app.includes('b.setAttribute("data-ztback","")'), "pop-up form gets a Back button that uses the shared Back");
assert.ok(app.includes('f.classList.contains("fpop")))||null}'), "Back closes a popped form even when it opened with its page");
assert.ok(app.includes('"#vendDetail","#mouldPick","#dealForm"'), "Mould Estimator pick closes on Back before the quotation");
assert.ok(/\.panel\.fpop\{position:fixed;z-index:38/.test(app) && app.includes("#mouldPick.fpop{z-index:39}"), "pop-up sits below .modal (40) so + New customer / item windows open above it");
assert.ok(/@media \(max-width:760px\)\{\.panel\.fpop\{top:0;bottom:0;width:100%/.test(app), "full screen on the phone");
assert.ok(app.includes("#pjNewWin.modal{padding:0;align-items:stretch}"), "New project window full screen on the phone");
assert.ok(/\.toast\{[^}]*z-index:1100\}/.test(app), "messages show above pop-ups");
console.log("form-popup ok");
