// Plant 1 planning tabs (owner 2026-12-28 "REMOVE OPTIONS THAT ARE NOT REQUIRED FOR PLANT 1 PEOPLE" + "BUT KEEPS WEEKS DISPATCH")
import test from "node:test";import assert from "node:assert";import fs from "node:fs";
const app=fs.readFileSync(new URL("../app.html",import.meta.url),"utf8");
test("Plant 1 keeps only job work plan, week's dispatch, machine load, from Jadhavwadi, running now",()=>{
  assert.ok(app.includes('const P1_PPL=["jwp","wkd","load","p2","run"];'));
  assert.ok(app.includes('const p1Ppl=()=>!!me&&(curPlant===JWP_PL||(!curPlant&&userPlant()===JWP_PL&&!isRole("Admin","Director")));'));
  assert.ok(app.includes('if(p1Ppl()){for(let i=T.length-1;i>=0;i--)if(!P1_PPL.includes(T[i][0]))T.splice(i,1);T.sort((x,y)=>P1_PPL.indexOf(x[0])-P1_PPL.indexOf(y[0]))}'));
});
