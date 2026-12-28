// node test/benchdrill.test.mjs : bench work goes to a drilling person, never a machine (owner 2026-12-22: "in planning, bench work is getting
// alloted to machine, bench work is to be alloted to person in drilling, not machine").
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const grab = name => { const i = app.indexOf(`function ${name}(`); assert.ok(i >= 0, name); let d = 0, j = app.indexOf("{", i);
  for (; j < app.length; j++) { if (app[j] === "{") d++; else if (app[j] === "}" && --d === 0) break } return app.slice(i, j + 1) };
const line = (a, b) => { const i = app.indexOf(a); assert.ok(i >= 0, a); return app.slice(i, app.indexOf(b, i)) };
// wiring
assert.ok(app.includes('["Bench work","Tool Room","tre","",""]'), "default masters: no radial drills / tapping machines for bench work");
assert.ok(/function pplMacPick\(p,s,v,busy,free\)\{[^\n]*if\(pplBenchOp\(s\.op\)(\|\|pplXG\(p,s\))?\)return null;/.test(app), "auto machine never picks one for bench work");
assert.ok(app.includes('function pplDeptPeople0(d,pl){if(pplDrillD(d))return pplDrillPeople0(pl);'), "Drilling = drilling people");
assert.ok(app.includes("if(pplBenchOp(op))dept=PPL_DRILL;"), "Stage 1 Tool room person only if a drilling person");
assert.ok(app.includes("setTimeout(()=>{try{pplBenchFill()}catch(e){console.error(e)}},3800);"), "saved plans corrected once after opening");
assert.ok(app.includes('if(pplBenchOp(s.op)){const e=q("#pps-macf");if(e)e.hidden=true}'), "step window: no machine box");
// masters saved with machines are read without them
const src = line("const PPL_DRILL=", "const pplStepDept=");
const ctx = { key: x => String(x || "").trim().toUpperCase(), today: () => "2026-12-22", pplDeptIs: (a, b) => /tool/i.test(a) && /tool/i.test(b),
  pplEmpBy: () => ({}), pplWho: (n, pl, EB) => { const e = ctx.emps.find(x => ctx.key(x.name) === ctx.key(n)); return e ? { k: e.status === "Left" ? "left" : "ok", e } : { k: "miss" } },
  pplMacFind: k => ctx.macs.filter(m => k.includes(m.code)), pplSet: () => ({ mop: ctx.mop }), emps: [], macs: [], mop: {} };
vm.createContext(ctx);
vm.runInContext(src + ";this.D=pplDrillPeople0;this.B=pplBenchOp;this.DD=pplDrillD;" + grab("pplInDeptOk").replace("pplDeptPeople(d,pl)", "pplDrillPeople0(pl)") + ";this.OK=pplInDeptOk", ctx);
assert.ok(ctx.B("Bench work") && !ctx.B("Bench grinder setup") && !ctx.B("VMC finishing"));
assert.ok(ctx.DD("Drilling") && !ctx.DD("GUNDRILLING"));
ctx.emps = [{ name: "Surendra Singh", dept: "TOOL ROOM", desig: "Tool Maker", plant: "P2" }, { name: "Mustakim Ansari", dept: "Tool Room", desig: "Operator", plant: "P2" },
  { name: "SANDIP SONWANE", dept: "Tool Room", desig: "Operator", plant: "P2" }, { name: "Zubair", dept: "GUNDRILLING", plant: "P1" }, { name: "Munna", dept: "DRILLING", plant: "P2", dol: "2026-11-22" }];
assert.deepEqual([...ctx.D("P2")], ["Mustakim Ansari", "SANDIP SONWANE"], "no Drilling department and no usual operators: Tool Room operators, not tool makers, not gun drilling");
ctx.emps.push({ name: "Ravi", dept: "Drilling", plant: "P2" });
assert.deepEqual([...ctx.D("P2")], ["Ravi"], "Drilling department people first");
ctx.macs = [{ code: "RD/01", type: "Radial drill", dept: "BENCH", plant: "P2" }, { code: "GD/01", type: "Gun drilling", plant: "P1" }];
ctx.mop = { "CORMAX Z3040X13 (RD/01)": ["Mustakim Ansari"], "GUN (GD/01)": ["Zubair"] };
assert.deepEqual([...ctx.D("P2")], ["Mustakim Ansari", "Ravi"], "+ usual operators of the radial drill, never of a gun drill");
assert.equal(ctx.OK("Surendra Singh", "Drilling", "P2", {}, 1), false, "tool maker is not a drilling person");
assert.equal(ctx.OK("Mustakim Ansari", "Drilling", "P2", {}, 1), true);
assert.ok(app.includes('s.who&&String(s.who).trim()&&!pplBenchOp(s.op)?"w|"+key(s.who):""'), "bench work not queued one after another on the drilling person");
// Employee master Sub-group (owner 2026-12-22 "bench work people are sub category of tool room"): Bench people come first
assert.ok(app.includes('["sub","Sub-group (e.g. Bench in Tool Room)","subs"]') && app.includes('<datalist id="empSubs">') && app.includes('["sub","Sub-group",e=>esc(e.sub||""),e=>e.sub,1,0]'), "Sub-group box + list column");
assert.ok(app.includes('["sub","Sub-group",["subgroup","subdepartment","subdept","subsection","subcategory"]]'), "Sub-group in the Employee master upload + Excel");
ctx.emps.push({ name: "Durgesh Shinde", dept: "TOOL ROOM", sub: "Bench", plant: "P2" }, { name: "Dinesh", dept: "TOOL ROOM", sub: "bench", plant: "P1" });
assert.deepEqual([...ctx.D("P2")], ["Durgesh Shinde"], "Sub-group Bench of this plant: only they");
// bench work after Gun drilling + VMC finishing (owner 2026-12-22 "bench work can be taken after gundrilling, finish vmc")
assert.ok(app.includes('"Bench work":PPL_BW_AFTER,"Final grinding":PPL_FG_AFTER}') && app.includes('const PPL_BW_AFTER="Gun drilling or VMC finishing",PPL_FG_AFTER="Bench work + Rough grinding + Gun drilling";'), "default Starts after");
assert.ok(app.includes('if(!(T.raw&&T.raw.bwV))T.after=') && app.includes("rgAll:1,vfV:1,bwV:1,"), "saved masters read with it until saved again");
assert.ok(app.includes('.map(orOne).forEach(nm=>') && app.includes("const orEnd=y=>String(y.done||y.pe||\"9999\")"), '"A or B" = whichever ends first; no gun drilling: VMC finishing');
assert.ok(app.includes('if(b&&rg&&vf&&!String(aft(b.op)||"").trim()&&'), "idle gap rule never puts bench before VMC finishing it waits for");
