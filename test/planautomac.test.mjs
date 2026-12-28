// node test/planautomac.test.mjs : automatic machine pick (owner 2026-12-09 "can you make it auto selection of machine, and further if required we can shift it")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
const AF = body("function pplAutoFill(p,v){", "function pplAutoMac(");
assert.ok(AF.includes('!s.mac&&!s.mNo&&+s.hrs>0&&!s.done&&!s.st&&!s.out&&!s.hold'), "only steps with hours and no machine, not started / outside / held");
assert.ok(AF.includes("s.mA=1"), "auto-picked machines are marked");
assert.ok(app.includes("function pplPut(p,o){try{pplPdiAdd(p)}catch(e){console.error(e)}try{pplPccDrop(p)}catch(e){console.error(e)}try{pplDbomApply(p);if(p&&!p.hold&&!(o&&o.noAuto))pplAutoFill(p)}"), "every save fills machines (Excel, BOM, hours sheet, quick fill)");
assert.ok(app.includes("const an=pplAutoFill(W.p,W.v)"), "plan window fills as soon as hours are typed");
// earliest free slot first, after the fit rules (bed size, big machine rule, preferred list)
const PK = body("function pplMacPick(p,s,v,busy,free){", "/* a machine's bed");
assert.ok(PK.includes("st:free?pplFreeAt(free,n,s)") && PK.includes("String(a.st).localeCompare(String(b.st))||a.h-b.h"), "earliest free machine first");
assert.ok(PK.indexOf("small?C.filter(c=>!c.big)") < PK.indexOf("C.sort("), "fit rules before the free-slot choice");
// hand-picked machines: never changed by auto, flag cleared when a person sets the machine
assert.ok(app.includes('if(el.dataset.sf==="mac"){const s=stepOf(el);if(s&&pplXGok(p,s)){s.mac=el.value;delete s.mA;') && app.includes('if(!s.out&&s.mac!==q("#pps-mac").value&&pplXGok(p,s)){s.mac=q("#pps-mac").value;delete s.mA}'), "hand pick clears auto flag");
assert.ok(app.includes("else if(pplXGok(c,y)){y.mac=to;delete y.mA}") && app.includes("if(s.mac!==o.mac)delete s.mA;"), "reassign and HOD move are hand picks");
console.log("planautomac ok");
// more auto fill (owner picked 1-4) and hours typed in the grid
const more = () => {
  assert.ok(app.includes("function pplHrsSug(p,s){") && app.includes('id="ppl-hsug"') && app.includes("if(r<0.5||r>2)return;"), "hours suggestion from similar plates, planner accepts");
  assert.ok(app.includes("function pplStepOp(s){") && app.includes("pplShOps([s.ps],[s.mac],SH,T)"), "operator from the shift operator plan");
  assert.ok(app.includes("function pplOutSugs(p,v){") && app.includes("data-posg=") && app.includes("x.d>=3||late"), "send outside suggestion");
  assert.ok(app.includes("pplDbomFromReq(r.job||r.proj||job,lines)") && app.includes("function pplDbomApply(p){"), "design BOM fills plate size / steel / qty");
  assert.ok(app.includes('<input class="pplhin" data-sf="hrs"') && app.includes("function pplHinKeys(d){") && app.includes('d.addEventListener("paste"'), "hours typed in the grid, keys, paste from Excel");
  assert.ok(app.includes("pplHinKeys(d);"), "grid keys wired");
};
more();
console.log("planautomac more ok");
