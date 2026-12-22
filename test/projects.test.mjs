// node test/projects.test.mjs : Projects page (owner 2026-12-07): one list of ZT numbers joined to sales orders, Part A / Part B rights, new / repeat window, sheet import
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('views.push("pj")') && app.includes('<section id="view-pj"') && app.includes('<button id="tab-pj" data-view="pj">'), "Projects page is registered");
assert.ok(app.includes('["Sales","pja","Project list – Part A","vced"],["Sales","pjb","Project list – Part B","vce"]'), "Part A and Part B rights rows next to each other");
assert.ok(/function pjState\(v,A\)\{const cd=A\?v\.pa\.cdue:""/.test(app), "customer dispatch date only counts for Part A viewers");
assert.ok(!/sum=\[[^\]]*cdue/.test(app), "production summary leaves out customer dispatch date");
assert.ok(app.includes('const can=v=>v==="mast"&&mastHodOff()?false:(v==="home"||(v==="pj"?pjSee():v==="pjd"?pjSee()&&has("dbpj.view"):false)'), "page opens for Part A or Part B viewers");
assert.ok(app.includes('function pjSee(){'), "pjSee is hoisted (can() may run before the block)");
assert.ok(/function zNext\(\)\{[^]*?M\.projects[^]*?jobs[^]*?sorders[^]*?gsData/.test(app), "next ZT counts Masters > Projects, job cards, sales orders and the sheet");
assert.ok(app.includes('renum:j=>!!(j&&j.zNew)') && app.includes("jobs:()=>zNext()"), "two people making a project at once get different ZT numbers");
assert.ok(app.includes("function pjFillSO(j,s)"), "picking the sales order fills Part A");
assert.ok(app.includes('id="pn-rep"') && app.includes("Repeat an old project"), "repeat is a small link in the new project window");
assert.ok(app.includes("if(aRO){j.pa=was.pa;j.cust=was.cust;j.so=was.so}if(bRO){j.pb=was.pb;j.ops=was.ops;j.status=was.status;if(was.hold)j.hold=was.hold;else delete j.hold;if(was.holds)j.holds=was.holds}}"), "each part is saved only with its own right");
assert.ok(app.includes("function gsTabs(R){return (R||gsRecs())") && app.includes("function gsPick(T,all)"), "the Excel import reads tabs like the live sheet link");
assert.ok(app.includes("try{pjSheetAuto()}catch(e)"), "during the overlap new sheet moulds come in");
// Production users do not see prices in the list
assert.ok(/const cols=\[\["Project No\.","no"\],\.\.\.\(CU\?\[\["Customer · project"\]\]:\[\]\),\.\.\.\(A\?\[\["Sales order"\],\["Value ₹","num"\]\]:\[\]\)/.test(app), "value and SO columns only with Part A");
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
assert.ok(app.includes('const BUD_CAP0={A:38,B:45,C:50,D:50};') && app.includes('const budPLim0=j=>Math.floor(budVal(j)*budCap(j));'), "budget limit by mould class (A 38, B 45, C/D 50%)");
console.log("budget limit ok");
assert.ok(app.includes('const budTot=j=>Object.values(j.bud||{})') && app.includes('id="bud-addx"'), "extra in-house lines can be added and stay outside the purchase limit");
console.log("budget extra lines ok");
assert.ok(app.includes('<th>Item / Service</th>') && app.includes('function budKind0(h)'), "every budget line is marked Item or Service");
console.log("budget item/service ok");
assert.ok(app.includes('data-pncls="${c}"') && !app.includes('budCanEdit(j,true)?budNewHTML(j):""') && app.includes("delete j.bud;delete j.budX;delete j.budK;"), "class in the New project window, no budget there (owner 2026-12-08)");
assert.ok(app.includes('hd.set(o.k,budItemHead(o.k,o.desc));cell(o.job,hd.get(o.k)).st+=') && app.includes('n.reason!=="Rejected at GRN"'), "store issues counted, debit notes taken off");
console.log("budget lock/store/dn ok");
assert.ok(app.includes('if(l.pm)return l.pm.k==="m"?"Pre-machining (excluding grinding)":"Surface grinding"') && app.includes('"Surface grinding":/pre.?mach|milling/'), "pre-machining and receive-back service POs get their heading");
assert.ok(app.includes('po.budA=(po.budA||[])') && app.includes('add(n,"Project budget alerts"'), "90% / over alerts kept on the PO and shown in the ERP");
assert.ok(app.includes('function budCloseHTML(j)') && app.includes('j.close=Object.assign({at:j.pb.actual'), "closing summary at dispatch kept on the project");
assert.ok(app.includes('id="btn-pj-bud"') && app.includes('Project-budget-vs-actual-'), "budget Excel report");
console.log("budget additions ok");
assert.ok(app.includes('id="sd-mkpj"') && app.includes('if(id==="sd-mkpj"){pjNew(false,x);return}') && app.includes('if(so&&!rep)soPick(so);'), "+ Make project from the sales order");
assert.ok(app.includes('<details class="mpw" id="pn-more"') && app.includes('if(!pb.mode&&!pa.mode){const o=jobs.filter'), "fewer fields: more details folded, delivery mode from the last project");
console.log("simpler new project ok");
assert.ok(app.includes('function budAuto(j)') && app.includes('if(T[h])return;') && app.includes('if(j._bt)j._bt[el.dataset.bud]=1;') && app.includes('data-bsp="${c}"'), "budget filled from the % split per class (Masters), every figure stays editable");
console.log("budget split ok");
assert.ok(app.includes('["Transportation","Others"]') && app.includes('cell(docJobs(g)[0],BUD_TR,g.date).ap+=ocCalc(g).sub') && app.includes('cell(j.no,BUD_TR).ap+=+j.pb.tcost') && app.includes('h===BUD_TR?"Service"'), "Transportation heading: PO freight, GRN other charges and dispatch transit cost; a service");
assert.ok(app.includes("V={A:[20,0,3.5,5,2,1,2,0.8,0.5,0.3,2,0.9]") && app.includes("||BUD_SPLIT0[c]||{}") && app.includes("H=budHeadsO(),C=budCaps()"), "owner's % split per class is the default, Other heading included; Masters can change it");
assert.ok(app.includes('["Surface grinding","Job work"]') && app.includes('"Pre-machining (excluding grinding)":"Surface grinding";') && app.includes('/surface\\s*grind/.test(t)?"Surface grinding"'), "surface grinding lines from the Pre-machining button and job work get their own heading");
assert.ok(app.includes("function budFillAll()") && app.includes("!budTot(j)&&Object.keys(budSplit(budCls(j))).length") && app.includes('isRole("Admin","Director")') && app.includes('id="btn-pj-fill"') && app.includes('what:"Filled from the class % (existing project)"'), "existing open projects without a budget can be filled from the class % by Director/Admin, logged");
assert.ok(app.includes("function budSheetOut()") && app.includes("async function budImportFile(f)") && app.includes('XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(R,{header:budSheetCols()}),"Budgets")') && app.includes("if(ov)over.push(") && app.includes('what:"Put in from the Excel budget sheet"'), "budgets for older projects can go out and come back as Excel, limit checked");
assert.ok(app.includes("isNew||!budTot(jobs.find(x=>key(x.no)===key(j&&j.no))||j)?pjCan(\"a\",\"create\")"), "a project with no budget yet can be given one by Sales; changing one already made stays Director/Admin");
assert.ok(app.includes("function pjUsedBy(no)") && app.includes('id="pj-del"') && app.includes("cannot be deleted: it is used by") && app.includes("jobs.splice(i,1);saveJobs()"), "Admin/Director can delete a project when nothing is linked to it");
assert.ok(app.includes('id="pj-tabs"') && app.includes('<div data-pjp="d">') && app.includes("x.hidden=x.dataset.pjp!==b.dataset.pjt"), "the project window has tabs, so the budget is not below a long scroll");
assert.ok(app.includes('const BUD_IH=["Design","VMC","Grinding","Child parts suiting","Assembly","Bench work","Radial drilling","QC","CMM","Overheads","Profit"]') && app.includes("function budAutoX(j)") && app.includes("const amt=v?Math.floor(v*pc/100/100)*100:\"\";auto.push({h,k:\"Service\",hrs:\"\",amt,a:1})") && app.includes('id="budIHRow"'), "in-house lines come ready from the hours per class in Masters, outside the purchase limit");
assert.ok(app.includes('(pjF==="late"||pjF==="soon"?String(') && app.includes("/* newest project on top (owner 2026-12-07)"), "projects list: newest on top");
assert.ok(app.includes("V={A:[1.25,18.25,8,2,1,1,1,1,1,15,12.5]") && app.includes("function budOPFill(j)"), "owner's in-house % (of the order) loaded; Overheads and Profit = half each of what is left (owner 2026-12-13)");
assert.ok(app.includes('id="btn-pj-jc"') && app.includes('J.onclick=()=>{show("rep");repTabSet("jc")}'), "Projects has a Job costing button that opens the Job costing tab");
assert.ok(app.includes('id="rep-tabs"') && app.includes('data-rpp="jc"') && app.includes("function repTabSet(t)") && app.includes('repTabSet(repTab)}'), "Reports page is in tabs, one report at a time");
assert.ok(app.includes(".sort((a,b)=>(jcNum(b.no)-jcNum(a.no))||") , "job costing: newest job on top");
assert.ok(app.includes("function repFilt()") && app.includes('id="rep-q"') && app.includes('id="per-rep"') && app.includes('id="rep-st"') && app.includes('id="rep-show"') && app.includes('id="rep-cust"') && app.includes('T0=trackRows(),T=T0.filter(t=>inPer(t.p.date,"rep"))') && app.includes("PER_RENDER.rep="), "Reports have search and filters (period, status, loss/no order/not billed, customer)");
assert.ok(app.includes('views.push("pjd")') && app.includes('<section id="view-pjd"') && app.includes('<button id="tab-pjd" data-view="pjd">') && app.includes("function renderPjd()") && app.includes('["pjdP","📊","Projects dashboard"]'), "Projects dashboard page is registered (Sales, and Production for Part-B-only people)");
assert.ok(app.includes("...(M?[tile(pjdL(open.reduce((a,r)=>a+val(r),0)),\"Open order value\"") && app.includes("...(BC?[tile(") && app.includes('let money="";if(M){const mt=') && app.includes("const due=r=>(A&&r.v.pa.cdue)||r.v.pb.plan"), "dashboard: values, budget and customer dates only for Part A / budget viewers");
assert.ok(app.includes("const A=pjCan(\"a\",\"view\"),M=A&&pjdMoneyOk(),CU=pjCustOk(),BS=M&&budSee()") && app.includes('const pjdMoneyOk=()=>!!me&&has("dbpjm.view");') && app.includes('on("dbpjm",J.some(x=>/^(sales|accounts?)\\b/.test(x)))') && !app.includes("${A?\" · \"+pjdL(dispM"), "dashboard money (order value, budget, margin, ₹ column) only for Sales/Accounts/Admin/Director, not shopfloor with Part A view");
assert.ok(app.includes("const sp=P=>P.flatMap(r=>{const J=gsJobs(r.job);return J.length>1?J.map(j=>({job:j,amt:r.amt/J.length})):[r]})"), "job costing: a line naming two jobs is split equally");
assert.ok(app.includes('const jcFixOk=()=>isRole("Admin","Director")') && app.includes("function jcFix(no)") && app.includes("(x.d.jobLog=x.d.jobLog||[]).push(") && app.includes('data-jcfix="${esc(r.no)}"'), "Job costing: Admin/Director can move a sales order / invoice line to the right ZT, logged");
assert.ok(!/const PA_F=[^\n]*"mode"/.test(app) && app.includes('["actual","Actual dispatch","date"],["mode","Delivery mode"]') && app.includes("if(!pb.mode&&pa.mode)pb.mode=pa.mode;"), "Delivery mode is in Part B; old projects read it from Part A");
assert.ok(!app.includes('pjIn("pa-cls"') && app.includes('["cls","Mould class"]'), "Mould class stays in Part B (owner 2026-12-07)");
assert.ok(!app.includes('const partP=') && !app.includes('"Planning and dispatch"') && app.includes('bRO=aRO;') && app.includes('B=pjCan("b","view")||A,'), "project window is only Part A and Part B, both filled by sales / Admin");
assert.ok(!app.includes('pjIn("pb-head"'), "no Project head box in the project window (owner 2026-12-07)");
assert.ok(app.includes("function pjSoIdx()") && app.includes("const zt=key(r.no).replace(/\\s+/g,\"\"),SOj=pjSoIdx().get(zt)||[]"), "project links to its sales order by the ZT on the order or any line");
assert.ok(app.includes('"Handed over to planning and project"') && app.includes('if(!v.done&&v.st==="Cancelled")return{k:"cx"'), "project status has Handed over / Cancelled; cancelled leaves the open list");
assert.ok(app.includes("function pjCustOk()") && app.includes('...(CU?[["Customer · project"]]:[])') && app.includes('${CU?"<th>Customer</th>":""}') && app.includes('j.cust&&pjCustOk()') && app.includes("const sum=[pjCustOk()?j.cust:\"\",pjCustOk()?pa.proj||j.desc:\"\","), "customer name on projects only for Sales, Accounts, Admin, Director (owner 2026-12-07)");
assert.ok(app.includes("function pjNoChoices(j,cur)") && app.includes('<select id="pn-no"') && app.includes("const c=pjNoChoices(j).find(x=>x.so);j.no=c?c.no:zNext()") && !app.includes('<span class="chip sugg">Gets ${esc(no)}</span>'), "New project: pick the number, first free ZT on the sales order by default (owner 2026-12-07)");
assert.ok(app.includes("const bad=pjNoBad(j.no,j);if(bad){toast(bad)") && app.includes("if(zAuto)j.zNew=1;else delete j.zNew;"), "a picked number is checked at save and never silently renumbered");
assert.ok(app.includes("function pjRenum(j,done)") && app.includes('id="pj-renum"') && app.includes("const pjNoMoveOk=()=>isRole(\"Admin\",\"Director\");") && app.includes("x.jobLog=(x.jobLog||[]).concat([{at,by:me.name,from:a,to:b,why}])"), "Change number for Admin/Director moves the project and Job No. tags, logged");
assert.ok(app.includes('id="bud-fill1"') && app.includes('const first=!budTot(w0),why=first?"First budget set"'), "budget set later in the project window: Fill from class %, no reason asked for the first budget");
assert.ok(app.includes("budCanEdit(j,false)){budAuto(j);j._pre=1}") && app.includes('if(id==="pj-save"){delete j._pre;'), "project with no budget opens prefilled from class % + in-house operations (owner 2026-12-08)");
assert.ok(app.includes('<div class="mpgrid"><label class="f mpw">Sales order<select id="pa-so"') && app.includes('<h3 class="rg" style="margin:0">Sales details</h3><span style="flex:1"></span>${!j.so&&has("so.create")&&exists?`<button class="btn" type="button" id="pj-mkso">'), "Part A sales order picker full width at the top (owner 2026-12-08)");
assert.ok(app.includes("function pjNewFull(so)") && app.includes("function pjNew(rep,so){if(!rep)return pjNewFull(so);") && app.includes('if(NW){pa.proj=String(pa.proj||"").trim();') && app.includes('${NW?`<h2 class="sec" style="margin:0">New project</h2>${pjNoSel(j)}'), "New project opens the full window: Part A and Part B filled in one go (owner 2026-12-08)");

/* customer project description follows the customer-name setting (owner 2026-12-08) */
{
  assert.ok(app.includes('key([r.no,CU?r.v.cust:"",CU?r.v.proj:"",A?soLbl'), "project list search skips the description for others");
  assert.ok(app.includes('${(pjCustOk()&&(pa.proj||j.desc))?" · "+esc(pa.proj||j.desc):""}'), "project window heading hides the description");
  assert.ok(app.includes('key([r.no,CU?r.v.cust:"",CU?r.v.proj:"",r.v.pb.size'), "dashboard search");
  assert.equal(app.split('[CU?v.cust:"",CU?v.proj:""].filter(Boolean)').length - 1, 2, "planning board, copy and sheet-load lists");
  assert.ok(!/\[CU\?v\.cust:"",v\.proj\]/.test(app) && app.includes('${(CU&&v.proj)?" · "+esc(v.proj):""}</h2>'), "plan window heading");
  assert.ok(app.includes('key([x.r.no,CU?x.r.v.proj:"",CU?x.r.v.cust:""]') && app.includes('key([o.x.id,CU?v.proj:"",CU?v.cust:""'), "planning searches");
  assert.ok(app.includes('<option value="${esc(p.no)}">${pjCustOk()?esc(p.desc):""}</option>') && app.includes('esc(pr&&pjCustOk()?pr.desc:"")'), "Job No. pick list and project cost table");
  assert.ok(app.includes('<th>Project No.</th><th title="Priority of the whole project. On every machine and person, waiting jobs of a higher priority project go first.">Priority</th>${CU?"<th>Project</th>":""}<th>Class</th>'), "planning board drops the project column for others");
  console.log("project description hidden like customer name ok");
}
/* job cards follow the customer-name setting too (owner 2026-12-08 "Yes should be hidden") */
{
  assert.ok(app.includes('<b>${esc(j.no)}</b>${CU&&j.cust?" · "+esc(j.cust):""}') && app.includes('<span>${CU?esc(j.desc||""):""}</span>') && app.includes('[j.no,CU?j.cust:"",CU?j.desc:""'), "job card board hides customer and part (card + hover text)");
  assert.ok(app.includes('${pjCustOk()?`<label class="f">Customer<input id="jb-cust"'), "job card form hides customer and part");
  assert.equal(app.split('${pjCustOk()?`<br><b>Customer:</b>').length - 1, 1, "printed job card");
  assert.ok(app.includes('REPORT")+`<div class="two"><div>${pjCustOk()?`<b>Customer:</b>'), "printed QC report");
  assert.ok(app.includes('const st=gsStatus(),CU=pjCustOk();'), "sheet block on the job card");
  console.log("job card customer + part hidden ok");
}
/* ZT-2415 (owner 2026-12-08): Balance, Used, footer and header follow a typed Budget figure at once; in-house actuals from job card hours, Director/Admin correction */
assert.ok(app.includes("function budLive(j,q)") && app.includes('const n=q("#bud-lim");if(n)n.innerHTML=budLimTxt(j);budLive(j,q);return true}') && app.includes('data-bbal="${esc(r.h)}"') && app.includes('id="bud-ftbal"'), "typing a budget redraws balance, used, totals and header");
assert.ok(app.includes("n.innerHTML=budLimTxt(j);budLive(j,q)}return true}") && app.includes('id="bud-xft"') && app.includes("Total in-house, overheads and profit"), "in-house lines have their own live total, apart from Total purchases");
assert.ok(app.includes('const budXNoAct=x=>["OVERHEADS","OVERHEAD","PROFIT"].includes(') && app.includes("const budXFixOk=()=>isRole(\"Admin\",\"Director\")") && app.includes("function budXFix(j,i)") && app.includes("mRate(o.machine)||lr"), "overheads/profit have no actual; job card hours, line rate fallback, Director/Admin correction logged");
console.log("budget live balance ok");
// Projects dashboard redesign (owner 2026-12-13 picked "B · Neat grid"): one row of tiles, equal boxes, top 5 each, live stage from the plan
assert.ok(app.includes('<div class="pjdks">') && app.includes('<div class="pjdg">') && app.includes(".pjdbox{height:262px") && app.includes('if(!P||$("#view-pjd").hidden)return'), "projects dashboard: tile row + equal box grid, drawn only when shown");
assert.ok(app.includes("cur.set(key(r.no),o.cur)") && app.includes("const stg=r=>{const c=PL&&PL.cur.get(key(r.no));") && app.includes('id="pjd-upd"'), "projects dashboard: stage from the live planning step, updated time shown");
console.log("projects dashboard B ok");
