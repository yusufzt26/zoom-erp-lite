// VMC HOD: jobs marked Done leave Machine load Day/Week and HOD board "2. Machines this shift" (owner 2027-01-01)
import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const s=readFileSync(new URL("../app.html",import.meta.url),"utf8");
test("done jobs cut for the VMC HOD only, toggle to show them",()=>{
  assert.match(s,/const pplDnMe=\(\)=>pplVmcHodMe\(\)&&!pplMlAll\(\)/);
  assert.match(s,/function pplDnCut\(by\)\{if\(!pplDnMe\(\)\)return 0;/);
  assert.match(s,/pplLoad\(pplWk,7,false,1\),pplDnN=pplDnCut\(by\)/);
  assert.match(s,/pplLoad\(d,1,false,1\),pplDnN=pplDnCut\(by\)/);
  assert.match(s,/i=days\.indexOf\(d\),pplDnN=pplDnCut\(by\),ent=/);
  assert.match(s,/function pplHodOrd\([^)]*\)\{[^\n]*pplDnCut\(by\)/);
  assert.match(s,/data-pplshdn\]"\)\)\{pplDnShow=!pplDnShow/);
  // the cut works on one draw's pplLoad result: hours come off too
  const f=new Function("pplDnMe","pplDnShow",s.match(/function pplDnCut\(by\)\{[^\n]*/)[0]+";return pplDnCut");
  const by=new Map([["VMC 1",{h:[5],j:[[{done:"x",h:2},{h:3}]]}]]);
  assert.equal(f(()=>true,false)(by),1);assert.equal(by.get("VMC 1").j[0].length,1);assert.equal(by.get("VMC 1").h[0],3);
  const by2=new Map([["VMC 1",{h:[5],j:[[{done:"x",h:2},{h:3}]]}]]);assert.equal(f(()=>false,false)(by2),0);assert.equal(by2.get("VMC 1").j[0].length,2);
});
