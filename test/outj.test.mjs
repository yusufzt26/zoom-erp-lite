// node test/outj.test.mjs : Outside jobs page (owner 2026-12-23 "OUT SIDE JOB, OUTSOURCE JOB NOT REQUIRED IN MACHINE LOAD PAGE, MAKE IT SEPERATE PAGE,
// AND VISIBLE TO PLANNER, PROJECT AND ADMIN STORES AND TOOL ROOM HOD, AND QC HOD", then "Add vmc hod also").
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
assert.ok(app.includes('<section id="view-outj"') && app.includes('<button id="tab-outj" data-view="outj">'), "own page");
assert.ok(app.includes('views.push("outj")') && app.includes('["outj","🚚","Outside jobs"]'), "in the left menu under Production");
assert.ok(app.includes('(v==="outj"?outjCan():false)'), "page rule");
const C = body("function outjCan(){", "\nlet outjF");
assert.ok(C.includes('isRole("Admin","Store")') && !C.includes('"Director"') && C.includes("/^stores?$/i") && C.includes('pplHas("ppl.create")'), "Admin, Store, planner (not Director)");
assert.ok(C.includes("projects?|tool\\s*room|vmc|quality|qc"), "Projects, Tool Room, VMC and QC HODs");
const R = body("function renderOutj(){", "views.push(\"outj\")");
assert.ok(R.includes('$("#view-outj").hidden)return'), "drawn only when shown");
assert.ok(R.includes("ltT(cols,rows"), "long list through ltT");
assert.ok(R.includes("pplOV(s)") && R.includes("VO?\"\":x.s.out.v"), "vendor hidden where venOff (not even searchable)");
assert.ok(body("function outjRows(){", "\n}").includes('idx("plans:outj"'), "rows built once per data change");
const L = body("function pplLoadHTML(){", "/* BOM upload");
assert.ok(!L.includes("pplout") && !L.includes("Outside today") && !L.includes("Outside rows"), "Machine load has no outside jobs");
// tick boxes: set vendor / back in-house for many (owner 2026-12-23 "3,4 YES")
assert.ok(app.includes('id="outj-setv"') && app.includes('id="outj-in"') && app.includes('id="outj-all"'), "tick-box buttons");
const BK = body("async function outjBulk(kind){", "\n$(");
assert.ok(BK.includes("zAsk(") && BK.includes("pplOutSet(p,s,null)") && BK.includes("outjVOk(p,s)") && BK.includes("pplPut(p)"), "asks first, rights per row, one save per plan");
assert.ok(app.includes("const outjVOk=(p,s)=>!venOff()&&pplOutVOk(p,s)"), "vendor only by who may choose it and sees names");
// programming never sent outside
assert.ok(app.includes("const pplNoOut=op=>/programm/i.test("), "programming rule");
assert.ok(body("function pplOutSet(p,s,o,opt){", "\n").includes("if(o&&!was&&pplNoOut(s.op))"), "pplOutSet refuses a new programming step (already outside ones can still come back)");
assert.ok(app.includes("const pplOutOf=(op,T)=>{if(pplNoOut(op))return null;"), "no Masters always-outside / suggestion for programming");
console.log("outj ok");
