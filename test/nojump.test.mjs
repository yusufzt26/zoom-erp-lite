// node test/nojump.test.mjs : a click, tick or pick must not make a window or list jump (owner 2026-12-09:
// "in planning sheets, when we click or tick, window is jumping to some other places, fix this kind of jumping to all windows").
// One shared guard (ZSTILL) keeps every scrolled box and the page in place when a screen is redrawn, for every screen;
// the Export to Excel bars come back at once after a redraw so the page does not shrink for a moment.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const i = app.indexOf("window.ZSTILL="), z = app.slice(i, app.indexOf("</script>", i));
assert.ok(i > 0, "ZSTILL guard is in the app");
assert.equal((app.match(/window\.ZSTILL=/g) || []).length, 1, "one guard only");
assert.ok(i < app.indexOf("const $=s=>document.querySelector(s);"), "guard is set up before any screen draws");
// it notes boxes the user scrolls and puts a new copy of a redrawn box back in place, before the screen is painted
assert.ok(z.includes('document.addEventListener("scroll"') && z.includes(",true)"), "watches scrolls of every box (capture)");
assert.ok(z.includes("new MutationObserver(") && z.includes("queueMicrotask(back)"), "puts boxes back right after a redraw");
assert.ok(z.includes('n.style.overflowAnchor="none"'), "browser scroll anchoring does not move a put-back box again");
assert.ok(z.includes("focus({preventScroll:true})"), "the ticked box keeps focus without scrolling");
// scrolling done on purpose (opening a screen, scrollIntoView, scrollTop=) is never undone
for (const k of ['Object.getOwnPropertyDescriptor(Element.prototype,k)', 'Element.prototype.scrollIntoView=function', '["scrollTo","scroll","scrollBy"]', "HTMLElement.prototype.focus=function"])
  assert.ok(z.includes(k), "marks scrolling done on purpose: " + k);
assert.ok(z.includes("!Z.mark.has(window)&&!Z.into.size"), "page goes back only when it moved by itself");
assert.ok(/\["pointerdown","keydown","click","change","input"\]\.forEach\(t=>window\.addEventListener\(t,ev,true\)\)/.test(z), "runs before the screen's own click / change code");
// Export bars: put back at once after a list is redrawn
const x = app.indexOf("function xlEnsure()"), xo = app.slice(x, app.indexOf("const xlCell=", x));
assert.ok(xo.includes('has(r.removedNodes,".xlbar")') && xo.includes("xlEnsure();return"), "Export bars come back before paint after a redraw");
// the plan window (redrawn from scratch on every tick) is covered by the guard: it keeps its id, so its boxes are found again
assert.ok(app.includes('d.className="modal";d.id="pplWin"'), "plan window keeps its id when redrawn");
console.log("nojump ok");
