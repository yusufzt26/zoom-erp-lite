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
  assert.ok(/function budHeadOf\(p,l\)\{let c=String\(\(l&&\(l\.head\|\|budSvcHead\(l\)\|\|l\.cat\)\)/.test(app), "line heading from the line, then the request, then the PO");
  assert.ok(app.includes('budPoChip(s0)'), "approval list marks over-budget POs");
  assert.ok(!/budCalc[^]*?recordPO\("Approved"/.test(app.slice(app.indexOf("function budCalc"), app.indexOf("function budCalc") + 3000)), "budget never blocks approval");
  assert.ok(app.includes('if(!budCanEdit(j,false)){if(was.budLog)j.budLog=was.budLog;if(was.bud)j.bud=was.bud;else delete j.bud;') && app.includes('const budCanEdit=(j,isNew)=>budSee()&&(isNew||!budTot('), "budget made with the project, then locked: only Director/Admin change it");
  assert.ok(app.includes('[["ob","Over budget"]]'), "Over budget filter");
}
console.log("budget ok");
assert.ok(app.includes('const BUD_CAP0={A:38,B:45,C:50,D:50};') && app.includes('if(t>m)return') && app.includes('m=Math.floor(v*budCap(j))'), "budget limit by mould class (A/B 40%, C/D 50%), checked on save");
console.log("budget limit ok");
assert.ok(app.includes('const budTot=j=>Object.values(j.bud||{})') && app.includes('id="bud-addx"'), "extra in-house lines can be added and stay outside the purchase limit");
console.log("budget extra lines ok");
assert.ok(app.includes('<th>Item / Service</th>') && app.includes('function budKind0(h)'), "every budget line is marked Item or Service");
console.log("budget item/service ok");
assert.ok(app.includes('data-pncls="${c}"') && app.includes('budCanEdit(j,true)?budNewHTML(j):""'), "class and budget in the New project window");
assert.ok(app.includes('cell(o.job,budItemHead(o.k,o.desc)).st+=') && app.includes('n.reason!=="Rejected at GRN"'), "store issues counted, debit notes taken off");
console.log("budget lock/store/dn ok");
assert.ok(app.includes('if(l.pm)return l.pm.k==="m"?"Pre-machining (excluding grinding)":"Surface grinding"') && app.includes('"Surface grinding":/pre.?mach|milling/'), "pre-machining and receive-back service POs get their heading");
assert.ok(app.includes('po.budA=(po.budA||[])') && app.includes('add(n,"Project budget alerts"'), "90% / over alerts kept on the PO and shown in the ERP");
assert.ok(app.includes('function budCloseHTML(j)') && app.includes('j.close=Object.assign({at:j.pb.actual'), "closing summary at dispatch kept on the project");
assert.ok(app.includes('id="btn-pj-bud"') && app.includes('Project-budget-vs-actual-'), "budget Excel report");
console.log("budget additions ok");
assert.ok(app.includes('id="sd-mkpj"') && app.includes('if(id==="sd-mkpj"){pjNew(false,x);return}') && app.includes('if(so&&!rep)pjFillSO(j,so);'), "+ Make project from the sales order");
assert.ok(app.includes('<details class="mpw" id="pn-more"') && app.includes('if(!pa.mode){const o=jobs.filter'), "fewer fields: more details folded, delivery mode from the last project");
console.log("simpler new project ok");
assert.ok(app.includes('function budAuto(j)') && app.includes('if(T[h])return;') && app.includes('if(j._bt)j._bt[el.dataset.bud]=1;') && app.includes('data-bsp="${c}"'), "budget filled from the % split per class (Masters), every figure stays editable");
console.log("budget split ok");
assert.ok(app.includes('["Transportation","Others"]') && app.includes('cell(docJobs(g)[0],BUD_TR).ap+=ocCalc(g).sub') && app.includes('cell(j.no,BUD_TR).ap+=+j.pb.tcost') && app.includes('h===BUD_TR?"Service"'), "Transportation heading: PO freight, GRN other charges and dispatch transit cost; a service");
assert.ok(app.includes("V={A:[20,0,3.5,5,2,1,2,0.8,0.5,0.3,2,0.9]") && app.includes("||BUD_SPLIT0[c]||{}") && app.includes("H=budHeadsO(),C=budCaps()"), "owner's % split per class is the default, Other heading included; Masters can change it");
assert.ok(app.includes('["Surface grinding","Job work"]') && app.includes('"Pre-machining (excluding grinding)":"Surface grinding";') && app.includes('/surface\\s*grind/.test(t)?"Surface grinding"'), "surface grinding lines from the Pre-machining button and job work get their own heading");
assert.ok(app.includes("function budFillAll()") && app.includes("!budTot(j)&&Object.keys(budSplit(budCls(j))).length") && app.includes('isRole("Admin","Director")') && app.includes('id="btn-pj-fill"') && app.includes('what:"Filled from the class % (existing project)"'), "existing open projects without a budget can be filled from the class % by Director/Admin, logged");
assert.ok(app.includes("function budSheetOut()") && app.includes("async function budImportFile(f)") && app.includes('XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(R,{header:budSheetCols()}),"Budgets")') && app.includes("if(t>m){bad.push(") && app.includes('what:"Put in from the Excel budget sheet"'), "budgets for older projects can go out and come back as Excel, limit checked");
assert.ok(app.includes("isNew||!budTot(jobs.find(x=>key(x.no)===key(j&&j.no))||j)?pjCan(\"a\",\"create\")"), "a project with no budget yet can be given one by Sales; changing one already made stays Director/Admin");
assert.ok(app.includes("function pjUsedBy(no)") && app.includes('id="pj-del"') && app.includes("cannot be deleted: it is used by") && app.includes("jobs.splice(i,1);saveJobs()"), "Admin/Director can delete a project when nothing is linked to it");
assert.ok(app.includes('id="pj-tabs"') && app.includes('<div data-pjp="d">') && app.includes("x.hidden=x.dataset.pjp!==b.dataset.pjt"), "the project window has tabs, so the budget is not below a long scroll");
assert.ok(app.includes('const BUD_IH=["Design","VMC","Grinding","Child parts suiting","Assembly","Bench work","Radial drilling","QC","CMM"]') && app.includes("function budAutoX(j)") && app.includes("auto.push({h,k:\"Service\",hrs,amt:Math.round(hrs*ihRate(h)),a:1})") && app.includes('id="budIHRow"'), "in-house lines come ready from the hours per class in Masters, outside the purchase limit");
