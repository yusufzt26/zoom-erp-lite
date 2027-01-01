// VMC HOD (owner 2027-01-01): no Board tab in Project planning ("FROM THIS REMOVE BOARD"), Gantt view only ("MAKE GANT CHART TAB ONLY VIEW").
import assert from "node:assert";import fs from "node:fs";
const app=fs.readFileSync(new URL("../app.html",import.meta.url),"utf8");
assert.ok(app.includes('const pplBoardOff=()=>pplVmcHodMe();') && app.includes('const pplVmcHodMe=()=>hodOfAny(/^vmc$/i);'), "VMC HOD only (hodOfAny leaves out Admin/Director)");
assert.ok(app.includes('if(pplBoardOff())for(let i=T.length-1;i>=0;i--)if(T[i][0]==="board")T.splice(i,1);'), "Board tab taken out");
assert.ok(app.includes('pplBoardOff()?"hod":'), "VMC HOD opens on the HOD board");
assert.ok(app.includes('const ro=tab==="g"&&pplBoardOff(),hv=ro||pplHodOnly();'), "plan opened from the Gantt is read only");
assert.ok(app.includes('W.ro?["g","📊 Gantt (view only)"]:["our",pplOurTab(p)]'), "no Our steps tab from the Gantt");
assert.ok(app.includes('OK=pplDoneOk(s)&&!(opt.pw&&(pgmOnly()||pplRoOn()))'), "step windows from that plan are view only");
assert.ok(app.includes('const pplLdFix=()=>{if(pplBoardOff()){if(pplCalV==="m")pplCalV="w";pplDense=true}};') && app.includes('if(pplTab==="load")pplLdFix();'), "Machine load: no Month, always Compact for the VMC HOD");
assert.ok(app.includes('${pplOpV||pplBoardOff()?"":`<span class="dseg" role="group" aria-label="How much to show"') && app.includes('[["d","Day"],["w","Week"],["m","Month"]].filter(x=>x[0]!=="m"||!pplBoardOff())'), "Month and Compact/Detailed buttons hidden");
assert.ok(app.includes("pplPriSel(p,'id=\"ppl-prio\"',!pplPriOk()||!!W.ro)"), "priority locked in the view-only plan");
console.log("vmchodgantt ok");
