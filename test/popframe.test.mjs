// node test/popframe.test.mjs : every pop-up window has a thin dark blue border and a close × (symbol only) at the top right (owner 2026-12-10)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes(':root{--popline:#ff5f1f}html[data-theme="dark"]{--popline:#5b8fd6}'), "fluorescent orange edge in light mode (owner 2026-12-10), blue in dark mode");
assert.ok(app.includes(".fpop,#grnForm.gpop,.modal>*,.zask-box,.updcard,.pa-xls-box{border:1px solid var(--popline)}"), "1px edge on every pop-up kind");
assert.ok(app.includes(".hlpbox{border-left:1px solid var(--popline)}"), "Help side panel edge");
assert.ok(/max-width:640px\)\{#grnForm\.gpop\{[^}]*border:0\}/.test(app), "full-screen GRN on the phone has no edge");
assert.ok(app.includes('const ZX_BTN=`<button type="button" class="zx" data-zx data-ztback title="Close" aria-label="Close this window">×</button>`'), "× only, closes through the shared Back (unsaved warning)");
assert.ok(app.includes("⧉ New tab</button>${ZX_BTN}`"), "form pop-ups: × after Minimise");
assert.ok(app.includes('id="btn-g-cancel">Cancel</button>${ZX_BTN}</div>'), "GRN pop-up: × after Cancel");
assert.ok(app.includes("navMback(n);zxAdd(n);mmAdd(n);") && app.includes("new MutationObserver(()=>{navMback(n);zxAdd(n);mmAdd(n)})"), "every .modal window and the confirm box get the ×");
assert.ok(app.includes('n.classList.contains("pa-xls")||n.classList.contains("updbox"))zxAdd(n)'), "parameter sheet viewer and update notice too");
assert.ok(app.includes('!b.hasAttribute("data-zx")&&(b.getClientRects().length'), "Back never clicks the × itself (no loop)");
assert.ok(app.includes("if(hit)host.classList.add(\"zxpad\")"), "× never covers a button or title");
console.log("popframe ok");
assert.ok(app.includes(".fpop .zxhid,.zxw .zxhid{display:none!important}") && app.includes("if(on)zxHideClose(f);") && app.includes("host.prepend(b);zxHideClose(host);"), "own Close button hidden beside the × (owner 2026-12-10)");
assert.ok(app.includes('(b.getClientRects().length||(b.classList.contains("zxhid")&&el.contains(b)&&el.getClientRects().length))'), "Back still uses the hidden Close");
