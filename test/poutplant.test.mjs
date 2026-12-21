// node test/poutplant.test.mjs : the payout's sales and purchases for a plant do not depend on the plant picked at the top
// (owner 2026-12-21: a Plant 1 employee saw "₹0 sales so far" in MY ZT while the Director's ERP had Plant 2 picked)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const i = src.indexOf("function poutAuto("), body = src.slice(i, src.indexOf("\n/* Plant 2 VMC", i));
const m = body.match(/const reg=\(k,mm\)=>\{[^\n]*?\},cm=/);
assert.ok(m, "poutAuto reads the register through reg()");
assert.match(m[0], /withPlant\(pl,\(\)=>gstRegRows\(k,mm\)\)/, "the register is read with the payout's own plant picked");
const reg = m[0].replace(/,cm=$/, "");
const run = (cur) => new Function("pl", "cur0", `let curPlant=cur0;const inPlant=x=>!curPlant||(x.plant||"P1")===curPlant;
  const withPlant=(id,fn)=>{const k=curPlant;curPlant=id;try{return fn()}finally{curPlant=k}};const plantName=p=>({P1:"Talawade",P2:"Jadhavwadi"})[p];
  const docs=[{plant:"P1",v:100},{plant:"P2",v:300},{plant:"P1",v:50}];
  const gstRegRows=()=>docs.filter(inPlant).map(d=>({Plant:plantName(d.plant),"Taxable value":d.v}));
  ${reg};return [reg("sales","2026-12"),curPlant]`);
for (const cur of ["", "P1", "P2"]) {
  assert.deepEqual(run(cur)("P1", cur), [150, cur], `Plant 1 sales with header "${cur || "All"}"`);
  assert.deepEqual(run(cur)("P2", cur), [300, cur], `Plant 2 sales with header "${cur || "All"}"`);
}
console.log("ok poutplant");
