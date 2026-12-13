// node test/multiwin.test.mjs : several windows at once (owner 2026-12-13 "make it usable for multiple window opening")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('const MM_MULTI=new Set(["pplWin","pplStep","pjWin","grnViewWin"])'), "plans, steps, projects and GRN views keep several in the bar");
assert.ok(app.includes('if(MM_MULTI.has(d.id)){d.dataset.mmid=d.id;d.id=d.id+"~"+(++mmSeq)}'), "a minimised one steps aside under its own id so the next opens fresh");
assert.ok(app.includes('if(o.classList.contains("mmin")){o.dataset.mmid=base;o.id=base+"~"+(++mmSeq)}else mmSet(o,true)'), "bringing one back sends the one of that kind in front to the bar (nothing lost)");
assert.ok(app.includes("if(pplW===d._W){pplW=null;NAV.dirty=false}") && app.includes("pplW=d._W;if(pplW.dirty)NAV.dirty=true;pplDraw()"), "plan copy kept with its window, put back when it comes back");
assert.ok(app.includes("const w=$(\"#pplWin\");if(w&&pplW){if(key(pplW.p.id)===key(no))return;mmSet(w,true)}"), "opening another plan puts the open one in the bar");
assert.ok(app.includes("if(pplW===W)pplDraw();else fpTray()"), "a step saved for a plan waiting in the bar marks that plan, does not draw another");
assert.ok(app.includes('const o=mmFind(n.id,mmKey(n));if(o){n.remove();mmSet(o,false)'), "same project / GRN opened again: the one in the bar comes back");
assert.ok(app.includes('window.addEventListener("beforeunload",e=>{if([...document.querySelectorAll("body>.modal.mmin")].some(mmDirty)'), "closing the browser tab asks when a window in the bar is not saved");
assert.ok(app.includes('class="fpdot" aria-label="not saved">●</b>'), "bar shows ● on windows with changes not saved");
assert.ok(app.includes("@media (min-width:761px){#fpTray{z-index:41;"), "PC: bar stays above an open window");
assert.ok(app.includes('d.dataset.ntab="#go=ppl&plan="+encodeURIComponent(p.id)') && app.includes("if(me&&pno&&m[1]===\"ppl\")pplOpen(pno,\"\")"), "⧉ opens the plan in a new browser tab");
assert.ok(app.includes("⧉ New tab</button>") && app.includes('ntabOpen("#go="+v)'), "form pop-ups: ⧉ New tab opens the page in another browser tab");
assert.ok(app.includes('document.addEventListener("auxclick"'), "middle click / Ctrl+click on a menu page opens a new tab");
console.log("multiwin ok");
