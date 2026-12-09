// node test/planautomac.test.mjs : automatic machine pick (owner 2026-12-09 "can you make it auto selection of machine, and further if required we can shift it")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
const AF = body("function pplAutoFill(p,v){", "function pplAutoMac(");
assert.ok(AF.includes('!s.mac&&+s.hrs>0&&!s.done&&!s.st&&!s.out&&!s.hold'), "only steps with hours and no machine, not started / outside / held");
assert.ok(AF.includes("s.mA=1"), "auto-picked machines are marked");
assert.ok(app.includes("function pplPut(p){try{pplDbomApply(p);if(p&&!p.hold)pplAutoFill(p)}"), "every save fills machines (Excel, BOM, hours sheet, quick fill)");
assert.ok(app.includes("const an=pplAutoFill(W.p,W.v)"), "plan window fills as soon as hours are typed");
// earliest free slot first, after the fit rules (bed size, big machine rule, preferred list)
const PK = body("function pplMacPick(p,s,v,busy,free){", "/* a machine's bed");
assert.ok(PK.includes("st:free?pplFreeAt(free,n,s)") && PK.includes("String(a.st).localeCompare(String(b.st))||a.h-b.h"), "earliest free machine first");
assert.ok(PK.indexOf("small?C.filter(c=>!c.big)") < PK.indexOf("C.sort("), "fit rules before the free-slot choice");
// hand-picked machines: never changed by auto, flag cleared when a person sets the machine
assert.ok(app.includes('if(el.dataset.sf==="mac"){const s=stepOf(el);if(s){s.mac=el.value;delete s.mA;') && app.includes('if(!s.out&&s.mac!==q("#pps-mac").value){s.mac=q("#pps-mac").value;delete s.mA}'), "hand pick clears auto flag");
assert.ok(app.includes("else{y.mac=to;delete y.mA}") && app.includes("if(s.mac!==o.mac)delete s.mA;"), "reassign and HOD move are hand picks");
console.log("planautomac ok");
