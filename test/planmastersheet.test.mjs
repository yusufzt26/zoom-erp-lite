// node test/planmastersheet.test.mjs : owner's Master.xlsx flow merged into project planning (2026-12-09 "this merge and improve"):
// steel order / receival by grade, BOM day 1 + BOP release / order, VMC child part gang, per plate program cross check,
// bench work in the idle gap after roughing, assembly after CMM + child parts, one-click update of saved masters, BOM Material column.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
const PRE = body("const PPL_PRE0=", "\n/*");
["Steel order", "Material received (after pre-machining)", "BOM\"", "VMC child part gang", "VMC child part gang release", "BOP release", "BOP order"].forEach(n => assert.ok(PRE.includes('["' + n), "pre step " + n));
assert.ok(!PRE.includes("BOM & BOP"), "BOM and BOP are separate steps");
assert.ok(PRE.indexOf("Steel order") < PRE.indexOf("BOM\""), "steel ordered first");
const OPS = body("const PPL_OPS0=", "\n/*");
assert.ok(OPS.indexOf("Finishing programming") < OPS.indexOf("VMC finishing") && !OPS.includes("Program cross checking"), "owner 2026-12-19: no program cross checking step");
const AF = body("const PPL_AFTER0=", "const PPL_STEEL0");
[['"VMC roughing":"Roughing programming + Material received (after pre-machining)"', "roughing waits for steel"], ['"Core assembly":"CMM + 2D child part receival"', "core after CMM + child parts"],
 ['"Pre assembly":"2D child part receival"', "pre assembly"], ['"Child parts suiting":"CMM"', "suiting after CMM"], ['"VMC finishing":"VMC roughing + Finishing programming"', "finishing waits for VMC roughing + finishing program (owner 2026-12-20)"],
 ['"BOM":"Final data"', "BOM day 1"], ['"BOP order":"BOP release"', "BOP order"], ['"VMC child part order":"VMC child part gang release"', "gang before order"]].forEach(([s, m]) => assert.ok(AF.includes(s), m));
assert.ok(app.includes('const PPL_STEEL0={"C-45":2,"P20":3,"Other":4};'), "steel days by grade");
// links: "A + B" waits for all; bench in idle gap
const LK = body("function pplLinks(p,T){", "\n}\n");
assert.ok(LK.includes("const findM=(af,self)=>") && LK.includes("split(/\\s*\\+\\s*/)"), "multi links");
assert.ok(LK.includes("idle") && app.includes("benchIdle:"), "bench work in idle gap, Masters switch");
// steel days: slowest grade, cut-date credit
const SD = body("function pplSteelDays(p,pb,T){", "\n/* LINKS");
assert.ok(SD.includes("p.pmat") && SD.includes("pb.metal") && SD.includes("cut<fin"), "grade from plates / metal type, early cut data");
assert.ok(body("function pplFit(p,v){", "/* STEEL").includes("if(pplSteelStep(s,p))return pplSteelDays(p,pb,T).d"), "steel receival duration by grade");
// one-click update of saved masters
const MS = body("function pplMMS(W){", "const PPL_MBLANK");
assert.ok(MS.includes('"BOM & BOP"') && MS.includes("PPL_PRE0.forEach") && MS.includes("PPL_STEEL0") && !MS.includes('x.ops.push("Program cross checking")') && !MS.includes('W.opTeam.push({op:"Program cross checking"'), "updater adds the new steps, never program cross checking");
assert.ok(app.includes('id="pplm-ms"') && app.includes('t.closest("#pplm-ms")'), "Masters button wired");
assert.ok(!body("function pplMRF(W){", "const PPL_MS_AFTER").includes("gone.has(key(x.act))"), "older updater keeps the cross check time row");
// BOM Material column + Steel box per plate
assert.ok(app.includes('"Qty","Material"') && app.includes("m:c(/^(MATERIAL|MAT|GRADE|STEEL)/)") && app.includes("if(o.m)p.pmat[pl]=o.m;"), "BOM Material column");
assert.ok(app.includes("data-plmt=") && app.includes("if(el.dataset.plmt!=null)"), "Steel box next to plate size");
console.log("planmastersheet ok");
// owner 2026-12-10 kept one step, renamed "Material received (after pre-machining)"; old saved name read as the new one
assert.ok(app.includes('const PPL_MATREC="Material received (after pre-machining)"') && app.includes("function pplRenSet(T)") && app.includes("pplRenPlan(p);const S=p.steps||[]"), "Steel receival renamed, old data read with the new name");
console.log("material received rename ok");

// owner 2026-12-10 then picked 3 steps: raw steel by grade > pre-machining at vendor > material received; plates wait for the last
assert.ok(PRE.indexOf("Raw steel received") > PRE.indexOf("Steel order") && PRE.indexOf("Pre-machining (vendor)") > PRE.indexOf("Raw steel received") && PRE.indexOf("Material received (after pre-machining)") > PRE.indexOf("Pre-machining (vendor)"), "3 steel steps in order");
assert.ok(app.includes('"Raw steel received":"Steel order","Pre-machining (vendor)":"Raw steel received","Material received (after pre-machining)":"Pre-machining (vendor)"'), "3 steel steps linked");
assert.ok(app.includes("const pplRawSteel=s=>") && app.includes("&&!(p&&(p.steps||[]).some(pplRawSteel))"), "grade days on raw steel, old one-step plans keep them on material received");
assert.ok(app.includes('!W.pre.some(r=>key(r.op)===key("Raw steel received"))') && app.includes('st0==="C-45=5,P20=6,Other=7"'), "Add Master sheet steps adds the split and moves old 5/6/7 days");
