// node test/hodbench.test.mjs : bench work (planning department "Drilling") shows on the Tool Room tab of the HOD board (owner 2026-12-28:
// ZT2383 bench work was stopped on the Tool Room PC as "HOD to check", but Tool Room showed 0 of 158 and no "Operators say done";
// the steps sat only under the separate DRILLING tab).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const src = (re) => { const m = app.match(re); assert.ok(m, String(re)); return m[0]; };
const pplK = (x) => String(x || "").toLowerCase().replace(/[^a-z]/g, "");
const pplDeptIs = (a, b) => { const x = pplK(a), y = pplK(b); return !!x && !!y && (x === y || (/tool/.test(x) && /tool/.test(y))); };
const pplDrillD = (d) => /^\s*drill/i.test(String(d || ""));
const pplHodIn = new Function("pplDeptIs", "pplDrillD", src(/const pplHodIn=[^\n]+/).replace("const pplHodIn=", "return "))(pplDeptIs, pplDrillD);
assert.equal(pplHodIn("Drilling", "TOOL ROOM"), true, "bench work on the Tool Room tab");
assert.equal(pplHodIn("Tool Room", "TOOL ROOM"), true);
assert.equal(pplHodIn("Drilling", "Drilling"), true);
assert.equal(pplHodIn("Drilling", "VMC"), false, "not on VMC");
assert.equal(pplHodIn("VMC", "TOOL ROOM"), false);
// every HOD board department filter (strip, Department work, priority) uses it
assert.equal((app.match(/!pplHodIn\(pplStepDept\(s,T\),dep\)\)return;/g) || []).length, 2);
assert.ok(!/pplDeptIs\(pplStepDept\(s,T\),(dep|pplHodDep)\)/.test(app), "no plain department match left on the HOD board");
// bench rows on the Tool Room tab pick from the drilling people
assert.match(app, /pplBenchOp\(s\.op\)&&!pplDrillD\(dep\)\?\(PBn\|\|\(PBn=pplDrillPeople0\(curPlant\)\)\)/);
console.log("hodbench ok");
