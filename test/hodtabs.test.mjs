import test from "node:test";import assert from "node:assert";import fs from "node:fs";
const app=fs.readFileSync(new URL("../app.html",import.meta.url),"utf8");
test("VMC HOD board in 3 tabs + gun drill board look (owner 2027-01-01)",()=>{
  assert.ok(app.includes('const VH=hodSh()==="vmc"'),"only the VMC HOD");
  assert.ok(app.includes('data-hodtab="${k}"')&&app.includes('const ht=t.closest("[data-hodtab]")'),"tab strip + click");
  assert.ok(app.includes('["prog","💾 Programs to hand over"')&&app.includes('["mac","⚙ Machines this shift"')&&app.includes('["dept","👥 Department work"]'),"3 tabs");
  assert.ok(app.includes('if(VH&&tb==="dept")return top+tabs+pplHodDeptHTML(0);')&&app.includes('if(VH&&tb==="prog")return top+tabs+sec1;'),"only the picked tab is built");
  assert.ok(app.includes("return VH?top+tabs+sec2:top+sec1+sec2+pplHodDeptHTML(3)}"),"others keep the long page");
  const i=app.indexOf("const card=(m,dd,[j,h,ov],n,L,lab)=>"),v=app.slice(i,app.indexOf("else var cols=",i));
  for(const h of ["data-hodal=","data-hoddn=","data-hodmv=","data-hodout=","data-hodor=","data-hodun=","data-hodall=","pplStHoldBtns(","data-hodop=","pplAalTick(","opjChip("])assert.ok(v.includes(h),"same button "+h);
  assert.ok(v.includes('class="p1bh ')&&v.includes("▶ RUNNING NOW"),"Plant 1 board look");
  assert.ok(v.includes('["Today","Tomorrow","Day after tomorrow"]')&&v.includes('data-hodfold="L"')&&v.includes("data-hodor=\"${esc(m)}|${id}|-1|${dd}\""),"rows by day + Later, ▲▼ on that day");
  assert.ok(app.includes("pplHodOrd(a[0],a[1],a[2],+a[3],a[4])")&&app.includes("function pplHodOrd(mac,pid,sid,dir,dd){const d=dd||pplHodD,"),"order on the row's day");
  assert.ok(app.includes('return new Set(["1","2","L"])')&&app.includes('shOpen=kk=>(kk===k)!==FO.has("s"+kk)')&&v.includes('data-hodfold="s${kk}"'),"only the picked shift open, other days folded (less scrolling)");
  assert.ok(v.includes('<details class="pplhmore">')&&app.includes(".pplhbrd{max-height:calc(100vh - 150px);overflow:auto"),"short cards, sticky machine headings");
  assert.ok(v.includes('id="pplhrest"')&&v.includes("requestAnimationFrame"),"Today first, the other days after first paint");
});
