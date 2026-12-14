// node test/vmcperson.test.mjs : VMC work goes to the VMC department, programming to CAM (owner 2026-12-13 "still right person is not selected for programming")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('["VMC roughing","VMC","","VMC",') && app.includes('["VMC finishing","VMC","","VMC",'), "VMC ops: department VMC, no Stage 1 Planning person");
assert.ok(app.includes('const PPL_OCC=["Outer clean cut","VMC",""]'), "outer clean cut is VMC work");
assert.ok(app.includes("const pplSet=()=>pplVmcSet(pplSet0());"), "saved masters read with VMC department");
assert.ok(app.includes('id="ppl-vmcfix"') && app.includes('if(t.id==="ppl-vmcfix"){pplVmcFixAll();return}'), "Data check correct button");
assert.ok(app.includes("if(pplVmcWork(s)){s.dept=pplStepDept(s);if(pplVmcWrong(s.who,pl,EB)){s.who=\"\";VW.push(s)}}"), "sheet import: VMC rows not on programmer / planner");
// masters normalising
const grab = (a, b) => app.slice(app.indexOf(a), app.indexOf(b));
const src = grab("const pplVmcOpN=", "/* a saved step that is VMC machine work");
const f = new Function(`const key=x=>String(x||"").toUpperCase().trim(),pplOccOp=op=>/outer clean cut/i.test(String(op||""));${src};return pplVmcSet`)();
const T = f({ pre: [["VMC child part order", "Purchase", "mord"]], post: [["Outer clean cut", "Programmer", "plan"]],
  ops: [["Roughing programming", "Programmer", "prog", ""], ["VMC roughing", "Programmer", "plan", "VMC", "x"], ["Gun drilling", "Projects", "plan", "Gun drilling"]],
  cproute: [["Hardened", "p", "VMC finishing", "Programmer", "", 1], ["Hardened", "p", "Programming", "Programmer", ""]] });
assert.deepEqual(T.ops.map(a => a.slice(0, 3)), [["Roughing programming", "Programmer", "prog"], ["VMC roughing", "VMC", ""], ["Gun drilling", "Projects", "plan"]]);
assert.deepEqual(T.ops[1][4], "x");
assert.deepEqual(T.post[0], ["Outer clean cut", "VMC", ""]);
assert.deepEqual(T.pre[0], ["VMC child part order", "Purchase", "mord"], "VMC child part order stays Purchase");
assert.deepEqual(T.cproute.map(a => a[3]), ["VMC", "Programmer"]);
console.log("ok");
