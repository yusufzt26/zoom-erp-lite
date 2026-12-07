// node test/projects.test.mjs : Projects page (owner 2026-12-07): one list of ZT numbers joined to sales orders, Part A / Part B rights, new / repeat window, sheet import
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('views.push("pj")') && app.includes('<section id="view-pj"') && app.includes('<button id="tab-pj" data-view="pj">'), "Projects page is registered");
assert.ok(app.includes('["Sales","pja","Project list – Part A","vced"],["Sales","pjb","Project list – Part B","vce"]'), "Part A and Part B rights rows next to each other");
assert.ok(/function pjState\(v,A\)\{const cd=A\?v\.pa\.cdue:""/.test(app), "customer dispatch date only counts for Part A viewers");
assert.ok(!/sum=\[[^\]]*cdue/.test(app), "production summary leaves out customer dispatch date");
assert.ok(app.includes('const can=v=>v==="home"||(v==="pj"?pjSee():false)'), "page opens for Part A or Part B viewers");
assert.ok(app.includes('function pjSee(){'), "pjSee is hoisted (can() may run before the block)");
assert.ok(/function zNext\(\)\{[^]*?M\.projects[^]*?jobs[^]*?sorders[^]*?gsData/.test(app), "next ZT counts Masters > Projects, job cards, sales orders and the sheet");
assert.ok(app.includes('renum:j=>!!(j&&j.zNew)') && app.includes("jobs:()=>zNext()"), "two people making a project at once get different ZT numbers");
assert.ok(app.includes("function pjFillSO(j,s)"), "picking the sales order fills Part A");
assert.ok(app.includes('id="pn-rep"') && app.includes("Repeat an old project"), "repeat is a small link in the new project window");
assert.ok(app.includes("if(aRO){j.pa=was.pa;j.cust=was.cust;j.so=was.so}if(bRO){j.pb=was.pb;j.ops=was.ops;j.status=was.status}}"), "each part is saved only with its own right");
assert.ok(app.includes("function gsTabs(R){return (R||gsRecs())") && app.includes("function gsPick(T,all)"), "the Excel import reads tabs like the live sheet link");
assert.ok(app.includes("try{pjSheetAuto()}catch(e)"), "during the overlap new sheet moulds come in");
// Production users do not see prices in the list
assert.ok(/const cols=\[\["Project No\.","no"\],\["Customer · project"\],\.\.\.\(A\?\[\["Sales order"\],\["Value ₹","num"\]\]:\[\]\)/.test(app), "value and SO columns only with Part A");
console.log("projects ok");
/* purchase budget (owner 2026-12-07): Part A budget by heading, Sales/Directors/Admin only, no extra approval, over-budget mark */
{
  assert.ok(/function budSee\(\)\{return pjCan\("a","view"\)&&isRole\("Admin","Director","Sales"\)\}/.test(app), "only Sales, Directors and Admin see budgets");
  for (const h of ["Round parts with grinding","Round parts without grinding","VMC child parts raw material","Pre-machining (excluding grinding)","Insulation sheet","Hardening","Wooden box"]) assert.ok(app.includes(`["${h}",`), "budget heading " + h);
  assert.ok(/function budHeadOf\(p,l\)\{let c=String\(\(l&&\(l\.head\|\|l\.cat\)\)/.test(app), "line heading from the line, then the request, then the PO");
  assert.ok(app.includes('budPoChip(s0)'), "approval list marks over-budget POs");
  assert.ok(!/budCalc[^]*?recordPO\("Approved"/.test(app.slice(app.indexOf("function budCalc"), app.indexOf("function budCalc") + 3000)), "budget never blocks approval");
  assert.ok(app.includes('if(aRO||!budSee()){if(was.bud)j.bud=was.bud;else delete j.bud;if(was.budX)j.budX=was.budX;else delete j.budX;if(was.budK)j.budK=was.budK;else delete j.budK}'), "budget saved only by Part A editors who may see it");
  assert.ok(app.includes('[["ob","Over budget"]]'), "Over budget filter");
}
console.log("budget ok");
assert.ok(app.includes('const BUD_CAP0={A:40,B:40,C:50,D:50};') && app.includes('ch&&budTot(j)>m') && app.includes('m=Math.floor(v*budCap(j))'), "budget limit by mould class (A/B 40%, C/D 50%), checked on save");
console.log("budget limit ok");
assert.ok(app.includes('const budTot=j=>Object.values(j.bud||{})') && app.includes('id="bud-addx"'), "extra in-house lines can be added and stay outside the purchase limit");
console.log("budget extra lines ok");
assert.ok(app.includes('<th>Item / Service</th>') && app.includes('function budKind0(h)'), "every budget line is marked Item or Service");
console.log("budget item/service ok");
