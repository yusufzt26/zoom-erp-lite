import test from "node:test";import assert from "node:assert";import fs from "node:fs";
const app=fs.readFileSync(new URL("../app.html",import.meta.url),"utf8");
test("VMC HOD board in 3 tabs + gun drill board look (owner 2027-01-01)",()=>{
  assert.ok(app.includes('const VH=hodSh()==="vmc"'),"only the VMC HOD");
  assert.ok(app.includes('data-hodtab="${k}"')&&app.includes('const ht=t.closest("[data-hodtab]")'),"tab strip + click");
  assert.ok(app.includes('["prog","💾 Programs to hand over"')&&app.includes('["mac","⚙ Machines this shift"')&&app.includes('["dept","👥 Department work"]'),"3 tabs");
  assert.ok(app.includes('if(VH&&tb==="dept")return top+tabs+pplHodDeptHTML(0);')&&app.includes('if(VH&&tb==="prog")return top+tabs+sec1;'),"only the picked tab is built");
  assert.ok(app.includes("return VH?top+tabs+sec2:top+sec1+sec2+pplHodDeptHTML(3)}"),"others keep the long page");
  const i=app.indexOf("const card=(m,dd,[j,h,ov],n,L,lab,kk)=>"),v=app.slice(i,app.indexOf("else var cols=",i));
  for(const h of ["data-hodal=","data-hoddn=","data-hodmv=","data-hodout=","data-hodor=","data-hodun=","data-hodall=","pplStHoldBtns(","data-hodop=","pplAalTick(","opjChip("])assert.ok(v.includes(h),"same button "+h);
  assert.ok(v.includes('class="p1bh ')&&v.includes("▶ RUNNING NOW"),"Plant 1 board look");
  assert.ok(v.includes('["Today","Tomorrow","Day after tomorrow"]')&&v.includes('data-hodfold="L"')&&v.includes("data-hodor=\"${esc(m)}|${id}|-1|${dd}\""),"rows by day + Later, ▲▼ on that day");
  assert.ok(app.includes("pplHodOrd(a[0],a[1],a[2],+a[3],a[4])")&&app.includes("function pplHodOrd(mac,pid,sid,dir,dd){const d=dd||pplHodD,"),"order on the row's day");
  assert.ok(app.includes('return new Set(["1","2","L"])')&&app.includes('shOpen=kk=>(kk===k)!==FO.has("s"+kk)')&&v.includes('data-hodfold="s${kk}"'),"only the picked shift open, other days folded (less scrolling)");
  assert.ok(v.includes('<details class="pplhmore">')&&app.includes(".pplhbrd{max-height:calc(100vh - 150px);overflow:auto"),"short cards, sticky machine headings");
  assert.ok(v.includes('id="pplhrest"')&&v.includes("requestAnimationFrame"),"Today first, the other days after first paint");
});

test("VMC HOD: Operators say done + Operators at work fold to one line with counts", () => {
  const app = fs.readFileSync(new URL("../app.html", import.meta.url), "utf8");
  assert.ok(app.includes('pplHodOdHTML(OD,VH?pplHodFO().has("od"):undefined)'));
  assert.ok(app.includes('OP,VH?pplHodFO().has("atw"):undefined)'));
  assert.ok(app.includes('data-hodfold="od"') && app.includes('to confirm</b>'));
  assert.ok(app.includes('data-hodfold="atw"') && app.includes('of ${L.length} at work</span>'));
});

test("VMC HOD board: drag and drop like Machine load, folded day opens on drag, allotment moves with the job", () => {
  const app = fs.readFileSync(new URL("../app.html", import.meta.url), "utf8");
  assert.ok(app.includes('pplDgOk=pplMlOn();pplHodBx=i2=>'), "drag on for the board");
  assert.ok(app.includes('${VH&&m&&SH[kk]?pplDgA(j)+pplDgT(m,dd,SH[kk][0]):""}'), "cards draggable + drop zone");
  assert.ok(app.includes('<div class="pplhsh${cur?" cur":""}${op?"":" fold"}"${pplDgT(m,dd,SH[kk][0])}>'), "shift block drop zone (folded too)");
  assert.ok(app.includes('f.parentElement.insertAdjacentHTML("afterend",pplHodBx(i2))'), "folded day opens while dragging");
  assert.ok(app.includes('if(dx)b.scrollLeft+=dx*28'), "scrolls sideways near the edge");
  assert.ok(app.includes('s.allot={...s.allot,mac:o.mac,mv:me.name}') && app.includes('"qw","allot"]'), "allotment follows + undo");
  assert.ok(app.includes('${VH?pmuBtn():""}'), "Undo button");
});

test("Undo puts jobs back exactly: no re-flow of linked steps on the undo save (Machine load + HOD board + Plant 1)", () => {
  const app = fs.readFileSync(new URL("../app.html", import.meta.url), "utf8");
  const n = app.split('ch.forEach(p=>{pplSigTake(p);pplLog(p,"Undo in Machine load: "+U.lbl);pplPut(p,{noAuto:1})});').length - 1;
  assert.equal(n, 2, "pmuUndo and jwuUndo");
});

test("Undo only the user's last change in the ERP (owner 2027-01-01)", () => {
  const app = fs.readFileSync(new URL("../app.html", import.meta.url), "utf8");
  assert.ok(app.includes("if(!UBG)UACT++;return store0.set(k,v)"), "user saves counted");
  assert.ok(app.includes("UBG++;try{savePlans()}finally{UBG--}"), "queue re-dating not counted");
  assert.ok(app.includes("U.by===me.name&&(U.n==null||U.n===UACT)"), "Machine load: same user, last change");
  assert.ok(app.includes("U0.by===me.name&&(U0.n==null||U0.n===UACT)?U0:null;JWU.length=0;"), "Plant 1: same user, last change, one step");
  assert.ok(app.includes("const U=pmuLast(),U0=PMU.length;PMU.length=0;"), "one step");
  assert.ok(app.includes("pmuMark(`${pid} ${A.s?pplStepName(A.s):\"\"} ${dir<0?\"▲ up\":\"▼ down\"}"), "▲▼ on Machines this shift can be undone");
  assert.ok(!app.includes("PMU.length} more to undo") && !app.includes("JWU.length} more to undo"));
});
