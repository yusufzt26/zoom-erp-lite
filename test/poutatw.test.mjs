// HR > Payout / MY ZT estimate: Plant 1 Production people get an At target by weightage (owner 2027-01-01), Final stays by the log
import test from "node:test";import assert from "node:assert";import {readFileSync} from "node:fs";import {createRequire} from "node:module";
const s=readFileSync(new URL("../app.html",import.meta.url),"utf8"),fc=s.slice(s.indexOf("function poutFcast("),s.indexOf("function poutSnap("));
createRequire(import.meta.url)("../public/hr-calc.js");const H=globalThis.HRC;
test("estimate maps P1 operators to weightage × days, drops log points",()=>{
  assert.match(fc,/if\(p1w\)q\.score=q\.by==="prod"\?Math\.round\(wOp\(q\)\*1e4\)\/1e4:q\.by===""\?0:q\.score/);
  assert.match(fc,/unnamed:p1w\?0:/);
  assert.doesNotMatch(s.slice(s.indexOf("function poutCalc("),s.indexOf("function poutCalc(")+3000),/p1w/);
});
test("weightage split adds up to the pot, weightage-only people unchanged",()=>{
  const P=[["a","",1,3.5],["b","prod",0,1.5],["c","prod",1,2],["d","prod",0,1],["e","",0,2],["f","",0,1.25]];
  const mk=est=>P.map(([id,by,sup,w])=>({id,by,sup:!!sup,w,dept:"GD",tot:26,act:26,pay:31,score:est?(by==="prod"?w:0):0}));
  const i={potFix:{cpp:60000,ipp:120000},sale:1,cogs:0,pct:25,ctc:0},A=H.payout({...i,people:mk(false)},{rule:"p1"},"P1"),B=H.payout({...i,people:mk(true)},{rule:"p1"},"P1");
  const tot=x=>Object.values(x.rows).reduce((a,q)=>a+q.amt,0);
  assert.ok(Math.abs(tot(B)-180000)<=20,"total = pot "+tot(B));
  for(const id of["e","f"])assert.equal(Math.round(A.rows[id].amt),Math.round(B.rows[id].amt));
  assert.ok(B.rows.b.amt>0&&B.rows.d.amt>0);
});
