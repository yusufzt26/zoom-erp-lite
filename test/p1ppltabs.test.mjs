// Plant 1 planning tabs (owner 2026-12-28 "REMOVE OPTIONS THAT ARE NOT REQUIRED FOR PLANT 1 PEOPLE", "BUT KEEPS WEEKS DISPATCH", then
// "WEEKS DISPACTH NOT REQUIRED FOR PLANT 1, INSTEAD NEXT 15 JOBS ... RUNNING NOW SHOULD SHOW JOBS RUNNING IN GUN DRILL, HIDE FOR 4")
import test from "node:test";import assert from "node:assert";import fs from "node:fs";
const app=fs.readFileSync(new URL("../app.html",import.meta.url),"utf8");
test("Plant 1 tabs: job work plan, next to dispatch, machine load, from Jadhavwadi, running now",()=>{
  assert.ok(app.includes('const P1_PPL=["jwp","nxd","wkd","load","p2","run","rate"];'));
  assert.ok(app.includes('const p1Ppl=()=>!!me&&(curPlant===JWP_PL||(!curPlant&&userPlant()===JWP_PL&&!isRole("Admin","Director")));'));
  assert.ok(app.includes('if(p1Ppl()){if(jwpSee())T.push(["nxd","🚚 Next to dispatch"]);if(gdSee())T.push(["rate","₹ Rate master"]);T.forEach(x=>{if(x[0]==="wkd")x[1]="🚚 Week\'s dispatch · "+(plantName("P2")||"Plant 2")});for(let i=T.length-1;i>=0;i--)if(!P1_PPL.includes(T[i][0]))T.splice(i,1);T.sort((x,y)=>P1_PPL.indexOf(x[0])-P1_PPL.indexOf(y[0]))}'));
  assert.ok(app.includes('pplTab==="run"?(p1Ppl()?jwpRunHTML():jbRunHTML()):pplTab==="nxd"?jwpNxdHTML():'));
});
test("Next to dispatch: 15 jobs by promised date, no-date count; Running now: gun drill jobs + free machines",()=>{
  assert.ok(/function jwpNxd\(\)\{const g=DGEN\+"\|"\+today\(\)/.test(app));
  assert.ok(app.includes("N=15"));
  assert.ok(app.includes("have no promised date"));
  assert.ok(app.includes("No job is running on the gun drills now."));
  assert.ok(app.includes("Free now:"));
});
test("Machine load: no Tools / Urgent job / Print plan sheet for Plant 1",()=>{
  assert.ok(app.includes('const pplLoadTools=()=>p1Ppl()?"":pplLoadTools0();'));
  assert.ok(!app.includes('${p1Ppl()?"":`<button class="btn primary" type="button" id="ppl-dprint"'), "Print plan sheet is back for Plant 1 (gun drill day plan)");
  assert.ok(app.includes('if(p1Ppl())return pplGdPrint(d,SH);'));
});
test("Week's dispatch stays for Plant 1 in the ERP as Jadhavwadi's, view only; no MY ZT card for Plant 1 employees",()=>{
  assert.ok(app.includes('const wkdEd=()=>!!me&&(isRole("Admin","Director")||pplEd()&&!pplChkOff()&&!p1Ppl());'));
  const ess=fs.readFileSync(new URL("../netlify/ess.mjs",import.meta.url),"utf8");
  assert.ok(ess.includes('((e.plant || "P1") === "P1" ? Promise.resolve(null) : wkdFor(e))'));
});
test("Plant 1 Machine load lists only Talawade's usable machines (jwpMacs gun drills)",()=>{
  assert.ok(app.includes('const pplMlSee=ent=>{if(p1Ppl()){const K=pplP1Mk();ent=ent.filter(e=>K.has(key(e[0])))}'));
  assert.ok(app.includes('p1Ppl()?jwpMacs().map(pplMacN):[]'));
});
test("Plant 1 gun drill day plan sheet + machines numbered in machine No. order",()=>{
  assert.ok(app.includes("function pplGdSheet(d,shSel){const LD=pplLoad(d,1,false,1)"));
  assert.ok(app.includes("ent=pplP1Sort(pplMlSee([...by.entries()]))"));
  assert.ok(app.includes('<td class="c dsn">${R.sn=(R.sn||0)+1}</td>'),"job lines numbered in each machine box");
  assert.ok(app.includes("L:p1Ppl()?pplP1Sort(L):"));
  assert.ok(app.includes('const sr=p1Ppl()&&pplP1No(m)<999?`<span class="pplsr">${pplP1No(m)}</span>`:"";'));
});
