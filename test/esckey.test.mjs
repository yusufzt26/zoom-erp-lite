// Escape closes only the top pop-up window (owner 2026-12-31), never the page or a window behind it
import test from "node:test";import assert from "node:assert";import fs from "node:fs";
const s=fs.readFileSync(new URL("../app.html",import.meta.url),"utf8");
test("one Escape handler for every pop-up: notes the top window first, closes it only if still open",()=>{
  assert.ok(s.includes("function escTarget(){"),"escTarget");
  assert.ok(/addEventListener\("keydown",e=>\{if\(e\.key!=="Escape"\|\|ESC\.busy\)return;const t=ESC\.top=/.test(s),"capture: note top window");
  assert.ok(s.includes("e.defaultPrevented||(e.target&&e.target.id===\"gsQ\")||!escOpen(t))return;"),"bubble: skip when handled or already closed");
  assert.ok(s.includes("if(!back||back===t.el||t.el.contains(back)||(AC.box&&!AC.box.hidden))return;"),"cursor in a window behind: close the top one, not that one");
});
test("Escape never changes page: only windows, pop-up forms and the PO/estimate pop-up page",()=>{
  const f=s.slice(s.indexOf("function escTarget(){"),s.indexOf("const escOpen="));
  assert.ok(f.includes("navLayers()")&&f.includes("navForm()")&&f.includes("FPOP_VIEWS.includes(v)"));
  assert.ok(!/NAV\.stack/.test(f),"no page history step");
});
test("Excel grid: Escape on a block of picked cells only clears the block",()=>{
  assert.ok(s.includes('if(e.key==="Escape"){if(gSel&&(gSel.ar!==gSel.r||gSel.ac!==gSel.c))e.preventDefault();'));
});
