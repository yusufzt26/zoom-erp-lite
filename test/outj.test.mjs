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
console.log("outj ok");
