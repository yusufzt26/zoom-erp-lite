// node test/cpheal.test.mjs : VMC child parts "pending" (owner 2026-12-30 "for planner some child parts planning are showing pending why?")
// 1. the child parts list (p.cparts) had vanished from 6 live plans that still had their child part types and steps: it is put back
// 2. only a line that made the child parts plan counts as "made" (not "Done 2D child part drawing" / "Removed step VMC child part gang")
// 3. "No VMC child parts" in the plan's child parts tab counts as made (p.cpNo)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
const ctx = { key: (x) => String(x == null ? "" : x).trim().toUpperCase(), console };
vm.createContext(ctx);
vm.runInContext(body("function pplCpHeal(", "let PCH_G") + body("const PPL_CPLOG=", "\n") + "\n" + body("const pplCpAt=", "\n") +
  "\nconst pplIsCp=(p,pl)=>!!pl&&((p&&p.cparts)||[]).some(x=>key(x)===key(pl));this.H=pplCpHeal;this.A=pplCpAt;", ctx);
// ZT2432 as it is live: plates hold the child parts and the gang row, types + gang kept, list gone
const st = (plate, op) => ({ id: plate + op, g: "op", plate, op });
const p = { id: "ZT2432", plates: ["MANIFOLD PLATE", "CORE PLATE", "WEAR PLATE", "Gang 1", "WEDGE"], ctype: { WEDGE: "Hardened", "Gang 1": "Gang", "WEAR PLATE": "Hardened" },
  cgang: { "Gang 1": ["WEAR PLATE", "WEDGE"] }, steps: [st("CORE PLATE", "VMC finishing"), st("WEAR PLATE", "VMC child parts material order"), st("WEDGE", "Pre-machining"), st("Gang 1", "VMC finishing")] };
assert.deepEqual([...ctx.H(p)], ["WEAR PLATE", "Gang 1", "WEDGE"], "put back in plate order, gang row too");
assert.deepEqual([...p.cparts], ["WEAR PLATE", "Gang 1", "WEDGE"]);
assert.equal(ctx.H(p).length, 0, "nothing more the second time");
// a removed child part (plate and steps gone, type left behind) does not come back
const q = { plates: ["TOP PLATE"], ctype: { OLD: "Hardened" }, steps: [st("TOP PLATE", "VMC finishing")] };
assert.equal(ctx.H(q).length, 0); assert.equal(q.cparts, undefined);
// "made": unrelated child part lines no longer count
const lg = (what, at) => ({ what, at, by: "X" });
assert.equal(ctx.A({ log: [lg("Removed step VMC child part gang", "2026-12-21T10:00:00Z"), lg("Done 2D child part drawing", "2026-12-22T10:00:00Z")], steps: [] }), "", "ZT2441-like: not made");
assert.equal(ctx.A({ log: [lg("Done 2D child part drawing", "2026-12-22T10:00:00Z"), lg("Child parts from Excel: 1 part (X), 13 steps.", "2026-12-23T10:00:00Z")], steps: [] }), "2026-12-23T10:00:00Z");
assert.equal(ctx.A({ cpNo: { at: "2026-12-30T05:00:00Z", by: "SARVESH" }, log: [], steps: [] }), "2026-12-30T05:00:00Z", "No VMC child parts = made");
assert.equal(ctx.A({ cpAt: "2026-12-21T09:01:20Z", log: [] }), "2026-12-21T09:01:20Z", "stamp wins");
// wiring: every save heals, every data change heals all plans (planner's page saves it with a History line), button in the child parts tab
assert.ok(app.includes("try{pplRwSync(p)}catch(e){console.error(e)}try{pplCpHeal(p)}"), "on save");
assert.ok(app.includes("if(p&&p.id&&!PPL_SIG.has(key(p.id)))pplSigTake(p)});pplCpHealAll()}") && body("function pplCpHealAll(", "\n").includes("if(PCH_G===DGEN)return;PCH_G=DGEN"), "once per data change");
assert.ok(body("function pplCpHealAll(", "/*").includes("VMC child parts list put back:") && body("function pplCpHealAll(", "/*").includes("pplEd()"), "planner saves the fix");
assert.ok(app.includes('id="ppl-cpno"') && app.includes('if(id==="ppl-cpno"||id==="ppl-cpno0")') && app.includes('pplSaveW("Marked: no VMC child parts")'), "No VMC child parts button");
console.log("cpheal ok");
