// node test/matpend.test.mjs : "Material pending from suppliers" box on a Purchase login's Home (owner 2026-12-28)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const i = app.indexOf("function matPendData(){"); assert.ok(i >= 0);
const src = app.slice(i, app.indexOf("\nfunction matPendHTML", i));
const run = (saved, acc) => new Function("saved", "acc", `
  let DGEN=1;const today=()=>"2026-12-28",curPlant="P2",inPlant=x=>(x.plant||"P1")===curPlant;
  const pendToRecv=()=>saved.filter(p=>!p.closed&&p.status!=="Rejected").flatMap(p=>p.lines.map((l,i)=>({p,l,i,ord:+l.qty||0,acc:acc[p.no+"/"+i]||0})).filter(x=>x.ord-x.acc>0.0001));
  ${src}
  return matPendData()`)(saved, acc);
const P = (no, sup, st, needBy, lines, x = {}) => ({ no, sup, status: st, needBy, plant: "P2", lines, ...x });
const D = run([
  P("J/1", "ALPHA", "Approved", "2026-12-20", [{ qty: 10, rate: 100 }, { qty: 2, rate: 50, dis: 10 }]),
  P("J/2", "ALPHA", "Approved", "2027-01-05", [{ qty: 4, rate: 25 }]),
  P("J/3", "BETA", "Approved", "2027-01-05", [{ qty: 5, rate: 10 }]),
  P("J/4", "GAMMA", "Pending approval", "2026-12-01", [{ qty: 99, rate: 1000 }]),
  P("J/5", "GAMMA", "Draft", "2026-12-01", [{ qty: 99, rate: 1000 }]),
  P("J/6", "DELTA", "Approved", "2026-12-01", [{ qty: 3, rate: 10 }], { plant: "P1" }),
  P("J/7", "BETA", "Approved", "2026-12-01", [{ qty: 3, rate: 10 }], { closed: true })
], { "J/1/0": 6 });
assert.equal(D.n, 4, "lines still to come on sent POs of this plant (drafts, waiting approval, closed, other plant left out)");
assert.equal(D.late, 2, "late = past need-by");
assert.equal(Math.round(D.val), 4 * 100 + 2 * 50 * 0.9 + 4 * 25 + 5 * 10, "value = pending qty x rate less discount");
assert.deepEqual(D.L.map(o => o.sup), ["ALPHA", "BETA"], "late suppliers first");
assert.equal(D.L[0].pos.size, 2); assert.equal(D.L[0].nb, "2026-12-20", "earliest need-by");
assert.ok(app.includes('{const P=$("#homeMatP"),on=purSimple();P.hidden=!on;'), "only for a Purchase login");
assert.ok(app.includes('function matPendGo(sup){homeTab="ov";pendTab="recv";'), "opens Not received yet");
console.log("matpend ok");
