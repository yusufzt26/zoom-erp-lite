// node test/plancards.test.mjs : plan window plates and operations as cards (owner 2026-12-12 "this is difficult to understand and read", picked By process cards)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
const C = body("function pplCardsHTML(", "\n/*");
assert.ok(C.includes('byP=W.gv!=="plate"') && C.includes("byP?s.op:s.plate"), "one card per process, or per plate");
assert.ok(C.includes('data-pcell="${s.id}"'), "a line opens the step window like a grid cell");
assert.ok(C.includes("⏩ starts after") && C.includes("exp. ") && C.includes("pplHrsSug(p,s)"), "waits-for, expected end and suggested hours shown in words");
assert.ok(C.includes('matchMedia("(max-width:640px)")') && C.includes("W.gopen"), "phone opens only the first unfinished card; open / closed kept");
assert.ok(!/\.filter\([^)]*\)\.(map|forEach)\([^)]*\.filter\(/.test(C), "no list scan per line");
assert.ok(app.includes('W.gv=/^(grid|proc|plate)$/.test(g)?g:"proc"') && app.includes('localStorage.setItem("pplGV",W.gv)'), "By process is the default; last view remembered");
assert.ok(app.includes('data-gv="proc"') && app.includes('data-gv="plate"') && app.includes('data-gv="grid"') && app.includes('data-qfv="1"'), "view switch: By process | By plate | Grid | Quick fill");
assert.ok(app.includes('const pgv=()=>GQ?qf():W.gv==="grid"?grid:pplCardsHTML(W,cols,plates,F,t)') && app.split("qSeg+pgv()").length === 3, "plates and VMC child parts tabs both use the switch");
// date range: same month shows 5–6 Dec
const pplD = iso => { const d = new Date(iso + "T00:00:00Z"); return d.getUTCDate() + " " + ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][d.getUTCMonth()] };
const dl = C.match(/const d=(!s\.ps\?[^;]*);/)[1];
const f = new Function("s", "pplD", "return " + dl);
assert.equal(f({ ps: "2026-12-05", pe: "2026-12-06" }, pplD), "5–6 Dec");
assert.equal(f({ ps: "2026-11-30", pe: "2026-12-02" }, pplD), "30 Nov–2 Dec");
assert.equal(f({ ps: "2026-12-07", pe: "2026-12-07" }, pplD), "7 Dec");
assert.equal(f({}, pplD), "no date");
console.log("plancards ok");
