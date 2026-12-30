// node test/capaself.test.mjs : Plant 1 CAPAs are allotted by the person who raised them (owner 2026-12-30); Plant 2 stays with QC
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const a = app.indexOf("const capaSelfPl="), b = app.indexOf("const capaUsers=");
const capaNoPl = (c) => !!c && !!c.old && !c.plantOk;
const mk = (me) => new Function("me", "capaNoPl", `${app.slice(a, b)};return{capaSelfPl,capaSelfAllot}`)(me, capaNoPl);
const f = mk({ name: "RAJA" });
assert.ok(f.capaSelfPl("P1") && f.capaSelfPl("") && !f.capaSelfPl("P2"));
assert.ok(f.capaSelfAllot({ no: 5, by: "RAJA", plant: "P1", status: "Open" }), "raiser allots a Plant 1 CAPA");
assert.ok(f.capaSelfAllot({ no: 5, by: "RAJA", plant: "P1", status: "Allotted" }), "raiser can change the allotment before the RCA");
assert.ok(!f.capaSelfAllot({ no: 5, by: "RAJA", plant: "P1", status: "RCA given" }), "not after the RCA is given");
assert.ok(!f.capaSelfAllot({ no: 5, by: "RAJA", plant: "P2", status: "Open" }), "Plant 2: QC allots");
assert.ok(!f.capaSelfAllot({ no: 5, by: "SUNIL", plant: "P1", status: "Open" }), "only the raiser");
assert.ok(!f.capaSelfAllot({ no: 5, by: "RAJA", old: 1, status: "Open" }), "old-sheet CAPA without plant: QC");
assert.ok(!f.capaSelfAllot({ by: "RAJA", plant: "P1" }), "new form is handled by newA");
assert.ok(!mk(null).capaSelfAllot({ no: 5, by: "RAJA", plant: "P1", status: "Open" }));
// the form and buttons use it; raising on Plant 1 can allot at once
assert.ok(app.includes('const roA=!(qc||selfA)||closed'), "raiser may fill RCA to be written by");
assert.ok(app.includes('if((o.qc||o.selfA)&&(st==="Open"||st==="Allotted"))h.push(B("allot"'), "Allot button for the raiser");
assert.ok(app.includes('id="cp-newa"') && app.includes('const rt=o.newA&&capaSelfPl(o2.plant)?v("#cp-rcato"):""'), "Raise CAPA can allot straight away on Plant 1");
assert.ok(app.includes('"CAPAs you raised, to allot"'), "Home reminds the raiser");
console.log("capaself ok");
