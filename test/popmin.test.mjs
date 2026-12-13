// node test/popmin.test.mjs : minimise "–" beside the × on pop-up windows (owner 2026-12-11: planning pop-ups need minimise, several windows at once)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes(".modal.mmin{visibility:hidden!important;pointer-events:none!important}"), "minimised window only hides: typed text, ticks and scroll stay");
assert.ok(app.includes('querySelectorAll("body>.modal:not(.mmin),body>.helpdlg'), "Back skips minimised windows");
assert.ok(app.includes("navMback(n);zxAdd(n);mmAdd(n);"), "every named .modal window gets the –");
assert.ok(app.includes('const mmOk=d=>!!d.id&&!d.classList.contains("zask")'), "not on question boxes");
assert.ok(app.includes('b.className=own.className+" zmin"'), "windows with their own ✕ (plan window) get – beside it");
assert.ok(app.includes('...document.querySelectorAll("body>.modal.mmin[id]")]'), "same bottom bar as minimised forms");
assert.ok(app.includes('if(f.classList.contains("modal")){mmSet(f,false);return}'), "bar button brings the window back");
assert.ok(app.includes('if(n.id&&gone.has(n.id)&&n.isConnected){n.classList.add("mmin")'), "window redrawn while minimised stays minimised");
assert.ok(app.includes('const o=mmFind("pplWin",key(no));if(o){mmSet(o,false);return}'), "opening a plan that waits in the bar brings it back (typed changes kept)");
assert.ok(app.includes('const o=mmFind("pplStep",no+"|"+sid);if(o){mmSet(o,false);return}'), "same for the step window");
console.log("popmin ok");
