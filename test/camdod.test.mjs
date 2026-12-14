// node test/camdod.test.mjs : CAM programming log difficulty = the project's DOD (owner 2026-12-14 "in cam programming, dod is not matching
// for example 2365,2379,2386,2380"): lines were copied from the line above (+ / Add line) and kept the programmer's last DOD.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const grab = re => { const m = app.match(re); assert.ok(m, "found " + re); return m[0] };
const src = [grab(/^const key=s=>.*$/m), grab(/^const plogPlanDodMap=.*$/m), grab(/^function plogCamPlanDod\(.*$/m), grab(/^function plogCamDodOff\(pl\)[\s\S]*?return L}$/m)].join("\n");
const IDX = {}, idx = (n, a, b) => (IDX[n] && IDX[n].a === a ? IDX[n].v : (IDX[n] = { a, v: b(a) }).v), KEYM = new Map();
const plans = [{ id: "ZT2365", s1: { dod: "2" } }, { id: "ZT2386", s1: { dod: "1" } }, { id: "ZT2400", s1: {} }];
const plogs = [{ id: "cam|P2|2026-12-12", kind: "cam", plant: "P2", date: "2026-12-12", rows: [{ mould: "ZT2365", dod: 4, hrs: 2 }, { mould: "ZT2386", dod: 2, hrs: 7 }, { mould: "ZT2386", dod: 1, hrs: 1 }, { mould: "ZT2400", dod: 3, hrs: 1 }] },
  { id: "cam|P1|2026-12-12", kind: "cam", plant: "P1", date: "2026-12-12", rows: [{ mould: "ZT2365", dod: 4 }] }];
const F = new Function("idx", "KEYM", "plans", "plogs", "DGEN", src + "\nreturn{plogCamPlanDod,plogCamDodOff}")(idx, KEYM, plans, plogs, 1);
assert.equal(F.plogCamPlanDod("ZT2365"), 2);
assert.equal(F.plogCamPlanDod("zt 2365"), 2, "spaces / case");
assert.equal(F.plogCamPlanDod("2386"), 1, "number alone finds ZT2386");
assert.equal(F.plogCamPlanDod("ZT2400"), 0, "plan without DOD: typed difficulty stays");
const off = F.plogCamDodOff("P2");
assert.deepEqual(off.map(o => [o.x.mould, o.x.dod, o.pd]), [["ZT2365", 4, 2], ["ZT2386", 2, 1]], "only lines that differ from the project DOD");
assert.equal(F.plogCamDodOff("P1").length, 1, "per plant");
// entry + save use the project DOD; copied lines follow the new mould
assert.ok(app.includes('if(k==="cam"){const pd=plogCamPlanDod(x.mould);if(pd)x.dod=pd;else if(!(+x.dod>0))'), "Save day writes the project DOD");
assert.ok(app.includes('mould:L.mould||"",dod:L.dod||"",dodA:1}'), "+ and Add line copies change with the mould");
assert.ok(app.includes('if(k==="cam"&&f==="mould"){const pd=plogCamPlanDod(x.mould)'), "typing the mould sets the project DOD");
assert.ok(app.includes('readonly title="${esc(PLOG_DODT)}"'), "project DOD cannot be typed over");
assert.ok(app.includes('if(D.kind==="cam")(D.rows||[]).forEach(x=>{const pd=plogCamPlanDod(x.mould);if(pd)x.dod=pd})'), "Excel import uses the project DOD");
assert.ok(app.includes('id="pl-dodfix">Correct to project DOD</button>') && app.includes('what:"Difficulty set to project DOD: "'), "one-click correct of saved lines, logged");
console.log("camdod ok");
