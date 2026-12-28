// node test/plancyl.test.mjs : cylindrical grinding for round parts in project planning (owner 2026-12-11
// "planning for cylindrical grinding is missing, add that to round parts")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
const OPS = body("const PPL_OPS0=", "\n/*");
assert.ok(OPS.includes('["Cylindrical grinding","Grinding","","Cylindrical grinder",""]'), "operation with machine type Cylindrical grinder");
assert.ok(OPS.indexOf("Final grinding") < OPS.indexOf("Cylindrical grinding"), "after final grinding");
// round parts: only cylindrical grinding; plates never get it by default
const fn = new Function("key", "PPL_ROUND0", "pplSet", body("const pplCylOp=", "/* the plate operations").replace(/^const /gm, "var ") + body("const pplPlOps=", "\n") + ";return{pplIsRound,pplPlOps,pplCylOp}");
const key = x => String(x || "").trim().toUpperCase();
const T = { round: ["Core Pin"], plNo: { "Top Plate": ["VMC roughing"] } };
const F = fn(key, ["Round parts"], () => T);
const ops = [["VMC roughing"], ["Final grinding"], ["Cylindrical grinding"], ["CMM"]];
assert.deepEqual(F.pplPlOps("Guide Pillar", ops, T).map(a => a[0]), ["Cylindrical grinding"], "pillar = round part");
assert.deepEqual(F.pplPlOps("core pin", ops, T).map(a => a[0]), ["Cylindrical grinding"], "Masters round tick");
assert.deepEqual(F.pplPlOps("Top Plate", ops, T).map(a => a[0]), ["Final grinding", "CMM"], "plate: no cylindrical grinding, not-needed left out");
assert.deepEqual(F.pplPlOps("Cavity Plate", ops, T).map(a => a[0]), ["VMC roughing", "Final grinding", "CMM"], "plate keeps its ops");
// saved masters get the step once, unless the planner removed it
assert.ok(app.includes("const pplOpsCyl=s=>") && app.includes("if(s.noCyl||L.some(a=>pplCylOp(a[0])))return L") && app.includes("noCyl:W.ops.some(r=>pplCylOp(r.op))?0:1"), "old masters updated, removal kept");
// template: Part B Round parts scope adds a Round parts row
assert.ok(body("function pplTemplate(p,v){", "\n/*").includes('plates.push("Round parts")'), "Round parts row from scope");
// links: round parts wait for BOP receival, not steel
const LK = body("function pplLinks(p,T){", "\n}\n");
assert.ok(LK.includes("/^bop receiv/i") && LK.includes("rnd.has(x.plate)"), "round parts wait for BOP, not steel");
// machine load always shows cylindrical grinders; Masters round tick; help
assert.ok(app.includes('pplMacs(pl,"VMC").concat(pplMacs(pl,"Cylindrical grinder"),p1Ppl()?jwpMacs().map(pplMacN):[])'), "machine load rows");
assert.ok(app.includes('{f:"r",l:"Round part",t:"chk"}'), "Masters Round part tick");
assert.ok(readFileSync(new URL("../public/help.js", import.meta.url), "utf8").includes('id: "ppl-cyl-grinding"'), "help answer");
console.log("plancyl ok");
