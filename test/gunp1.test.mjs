// node test/gunp1.test.mjs : gun drilling in planning offers and auto-picks only Plant 1 gun drills (owner 2026-12-16 "in planning, for gun
// drilling can show only plant 1, as machine selected by plant 1 people")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const vmc0 = () => ["VMC roughing", "VMC", "", "VMC"];

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const a = app.indexOf('const PPL_GUN_PL="P1"'), src = app.slice(a, app.indexOf("\n", app.indexOf("const pplOpRow=", a)));
assert.ok(a > 0 && src.includes("pplGunFix"));
const mk = macs => new Function("macs", `const key=s=>String(s||"").toUpperCase().replace(/[^A-Z0-9]+/g," ").trim(),idx=(n,a,b)=>b(a);${src};return{fix:pplGunFix,isGun:pplGunOp,row:pplOpRow}`)(macs);
const { fix, isGun, row } = mk([{ type: "Gun drill", plant: "P2" }, { type: "Gun drilling", plant: "P1", status: "Working" }]);

// a gun drilling operation with no "Machines from" (or Plant 2) takes Plant 1 machines; machine type Gun drilling when none is set
assert.deepEqual(fix(["Gun drilling", "GUN DRILLING", "", "", "", "4"]), ["Gun drilling", "GUN DRILLING", "", "Gun drilling", "", "4", "P1"]);
assert.deepEqual(fix(["Deep holes", "Projects", "", "Gun drilling", "", "", "P2", ["VMC roughing"]]), ["Deep holes", "Projects", "", "Gun drilling", "", "", "P1", ["VMC roughing"]]);
const ok = ["Gun drilling", "GUN DRILLING", "", "Gun drilling", "ZONJET-15-1612 (M01)", "3", "P1"];
assert.equal(fix(ok), ok); // already right: same array (kept for the pplSet speed cache)
// a step whose operation is not in Masters: gun drilling still gets Plant 1 gun drills, others nothing
assert.deepEqual(row({ ops: [] }, "Gun drilling"), ["Gun drilling", "", "", "Gun drilling", "", "", "P1"]);
assert.equal(row({ ops: [] }, "Bench work"), null);
assert.equal(row({ ops: [vmc0()] }, "VMC roughing")[0], "VMC roughing");
// machine type taken from Plant 1's gun drills in Maintenance (demo data says "Gun drill")
assert.equal(mk([{ type: "Gun drill", plant: "P1" }]).fix(["Gun drilling"])[3], "Gun drill");
// other operations untouched
const vmc = ["VMC roughing", "VMC", "", "VMC", "", "", ""];
assert.equal(fix(vmc), vmc);
assert.equal(isGun(["Gun-drilling"]), true);
assert.equal(isGun(["Radial drilling", "", "", "Radial drill"]), false);

// wiring: applied in pplSet (every machine list, ⚙ Auto machines, Data check and Masters read pplSet().ops), and auto pick uses the op's plant
assert.ok(app.includes('T.ops=pplVmcMap(T.ops,"g",pplGunFix);return T}'));
assert.ok(app.includes("const pplSet=()=>pplVmcSet(pplVfSet(pplNoPcc(pplSet0())));"));
assert.ok(/function pplMacPick\(p,s,v,busy,free\)\{const T=pplSet\(\),op=pplOpRow\(T,s\.op\)\|\|\[\],ty=op\[3\]\|\|"",P=pplPrefL\(op\[4\]\),pl=op\[6\]\|\|p\.plant;/.test(app));
assert.ok(app.includes("const pplOpPl=(op,pl)=>{const a=pplOpRow(pplSet(),op);return a&&a[6]||pl};"));
assert.ok(app.includes("mt=(pplOpRow(T,s.op)||[])[3]||(pplOccOp(s.op)?\"VMC\":\"\"),ML=[...new Set(pplMacs(pplOpPl(s.op,p.plant)")); // step window machine list
console.log("gunp1 ok");
