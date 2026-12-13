// Fill machines + hours shows what will change first (owner 2026-12-13 "whether it asks what changes will occur")
import assert from "node:assert";import fs from "node:fs";
const app=fs.readFileSync(new URL("../app.html",import.meta.url),"utf8");
const fn=n=>{const i=app.indexOf("function "+n+"(");assert.ok(i>=0,n);const j=app.indexOf("\nfunction ",i+10);return app.slice(i,j)};
const calc=fn("pplMFCalc"),fill=fn("pplMFill"),show=fn("pplMFShow");
assert.ok(!/pplPut|savePlans|pplLog/.test(calc),"working out the fill saves nothing");
assert.ok(/finally\{keep\.forEach\(\(\[i,o\]\)=>\{plans\[i\]=o\}\)\}/.test(calc),"the real plans are put back after the preview");
assert.ok(!/confirm\(/.test(fill)&&!/pplPut|savePlans/.test(fill+show),"no save before Apply");
assert.ok(show.includes('id="mf-ok"')&&show.includes("data-mfd=")&&show.includes("data-mfi="),"Apply, Details and a tick per plan");
assert.ok(fill.includes("requestAnimationFrame(()=>setTimeout("),"window first, the work after it is drawn");
const ap=fn("pplMFApply");assert.ok(ap.includes('pplSnap(p,"Fill machines + hours",before)')&&ap.includes("if(+s.hrs)sk++")&&ap.includes("if(s.mac)sk++"),"Apply keeps the plan Undo and never overwrites a box filled meanwhile");
const un=fn("pplMFUndo");assert.ok(un.includes("String(s.hrs)===u.h")&&un.includes("s.mac===u.m&&s.mA")&&un.includes("pplPut(p,{noAuto:1})"),"Undo empties only the boxes still as the fill left them");
assert.ok(app.includes('id="ppl-mfundo"')&&app.includes('if(t.id==="ppl-mfundo"){pplMFUndo();return}'),"Undo last fill button");
