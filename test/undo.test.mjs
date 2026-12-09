// node test/undo.test.mjs : Ctrl+Z / Ctrl+Y undo and redo of unsaved changes in forms and pop-ups (owner 9 Dec 2026)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const help = readFileSync(new URL("../public/help.js", import.meta.url), "utf8");
const u = app.slice(app.indexOf("const UNDO_AD=["), app.indexOf("const UNDO_RSEL"));
for (const f of ["#view-po", "#view-est", "#reqForm", "#grnForm", "#rgpForm", "#slipForm", "#jwForm", "#dealForm", "#so-form,#dc-form,#inv-form", "#dnForm,#cnForm"])
  assert.ok(u.includes(`["${f}",`), "lines restored from the form's object: " + f);
assert.ok(app.includes('const UNDO_RSEL=[...UNDO_AD.map(a=>a[0]),...NAV_FORMS,".modal"]'), "every form and pop-up window has undo");
assert.ok(app.includes('const redo=(k==="y"&&!e.shiftKey)||(k==="z"&&e.shiftKey)'), "Ctrl+Y and Ctrl+Shift+Z redo");
assert.ok(/UNDO_FRESH=\/\^\(save\|submit\|approve/.test(app), "Save / Submit / Approve start a fresh history");
assert.ok(app.includes("if(inBox&&!redo)return false"), "nothing to undo in a text box: the browser's own undo still works");
assert.ok(app.includes('closest(".zask,#gsWrap,.helpdlg")'), "confirm box, top search and Help are not forms");
assert.ok(help.includes('id: "undo-redo"'), "help answer");
console.log("undo ok");
