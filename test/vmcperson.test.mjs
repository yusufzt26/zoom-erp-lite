// node test/vmcperson.test.mjs : VMC work goes to the VMC department, programming to CAM (owner 2026-12-13 "still right person is not selected for programming")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('["VMC roughing","VMC","","VMC",') && app.includes('["VMC finishing","VMC","","VMC",'), "VMC ops: department VMC, no Stage 1 Planning person");
assert.ok(app.includes('const PPL_OCC=["Outer clean cut","VMC",""]'), "outer clean cut is VMC work");
assert.ok(app.includes("const pplSet=()=>pplVmcSet(pplVfSet(pplNoPcc(pplSet0())));"), "saved masters read with VMC department");
assert.ok(app.includes('id="ppl-vmcfix"') && app.includes('if(t.id==="ppl-vmcfix"){pplVmcFixAll();return}'), "Data check correct button");
assert.ok(app.includes("if(pplVmcWork(s)){s.dept=pplStepDept(s);if(pplVmcWrong(s.who,pl,EB)){s.who=\"\";VW.push(s)}}"), "sheet import: VMC rows not on programmer / planner");
// masters normalising
const grab = (a, b) => app.slice(app.indexOf(a), app.indexOf(b));
const src = grab("const pplVmcOpN=", "/* a saved step that is VMC machine work");
const f = new Function(`const key=x=>String(x||"").toUpperCase().trim(),pplOccOp=op=>/outer clean cut/i.test(String(op||"")),pplBenchOp=op=>/^\s*bench\s*work/i.test(String(op||""));${src};return pplVmcSet`)();
const T = f({ pre: [["VMC child part order", "Purchase", "mord"]], post: [["Outer clean cut", "Programmer", "plan"]],
  ops: [["Roughing programming", "Programmer", "prog", ""], ["VMC roughing", "Programmer", "plan", "VMC", "x"], ["Gun drilling", "Projects", "plan", "Gun drilling"]],
  cproute: [["Hardened", "p", "VMC finishing", "Programmer", "", 1], ["Hardened", "p", "Programming", "Programmer", ""]] });
assert.deepEqual(T.ops.map(a => a.slice(0, 3)), [["Roughing programming", "Programmer", "prog"], ["VMC roughing", "VMC", ""], ["Gun drilling", "Projects", "plan"]]);
assert.deepEqual(T.ops[1][4], "x");
assert.deepEqual(T.post[0], ["Outer clean cut", "VMC", ""]);
assert.deepEqual(T.pre[0], ["VMC child part order", "Purchase", "mord"], "VMC child part order stays Purchase");
assert.deepEqual(T.cproute.map(a => a[3]), ["VMC", "Programmer"]);
// side setting / angular is VMC work (owner 2026-12-16): old saved masters (Tool Room, Tool room person, VTM/01) read as VMC
assert.ok(app.includes('["Side setting / Angular","VMC","","VMC",""]]'), "default: side setting is a VMC machine job");
assert.ok(!/"Side setting \/ Angular":\["Deepu"/.test(app), "no tool room people on side setting by default");
const T2 = f({ pre: [], post: [], cproute: [], ops: [["Side setting / Angular", "Tool Room", "tre", "", "M1TR 4KS (VTM/01)"], ["Bench work", "Tool Room", "tre", "", "CORMAX Z3040X13 (RD/01)"]] });
assert.deepEqual(T2.ops[0], ["Side setting / Angular", "VMC", "", "VMC", ""]);
assert.deepEqual(T2.ops[1], ["Bench work", "Tool Room", "tre", "", "CORMAX Z3040X13 (RD/01)"], "bench work stays Tool Room");
const T3 = f({ pre: [], post: [], cproute: [], ops: [["Side setting / Angular", "VMC", "", "VMC", "MAKINO PS105 (VMC/10), M1TR 4KS (VTM/01)"]] });
assert.deepEqual(T3.ops[0][4], "MAKINO PS105 (VMC/10)", "VMC machine picks kept, turret mill dropped");
const T4in = [["Side setting / Angular", "VMC", "", "VMC", ""]], T4 = f({ pre: [], post: [], cproute: [], ops: T4in });
assert.equal(T4.ops, T4in, "already right: same list (no new array each call)");
const dep = new Function(`const key=x=>String(x||"").toUpperCase().trim(),pplOccOp=op=>/outer clean cut/i.test(String(op||"")),pplIsVmcOp=()=>false;${src};${grab("const pplVmcWork=", "const pplSet=()=>")};return pplStepDept`)();
assert.equal(dep({ g: "op", op: "Side setting / Angular", dept: "Tool Room" }), "VMC", "saved side setting step -> VMC department");
assert.equal(dep({ g: "op", op: "Bench work", dept: "Tool Room" }), "Drilling", "bench work = drilling people (owner 2026-12-22)");
assert.equal(dep({ g: "op", op: "Final grinding", dept: "Grinding" }), "Grinding");
// VMC machine steps go to the VMC HOD, not an operator (owner 2026-12-16)
const hodSrc = grab("function pplVmcHod(pl){", "function pplS1For(");
const mkHod = (emps, users, hod) => new Function("emps", "M", "hodOf", `const key=x=>String(x||"").toUpperCase().trim(),today=()=>"2026-12-16",idx=(n,a,b)=>b(a),pplW1=s=>key(String(s||"").trim().split(/\\s+/)[0]),pplDeptIs=(a,b)=>key(a)===key(b),pplInDept=pplDeptIs;${hodSrc};return pplVmcHod`)(emps, { users }, () => hod);
const E = [{ name: "Anil Tengale", dept: "VMC", plant: "P2", desig: "Operator" }, { name: "Vishwas Sale", dept: "VMC", plant: "P2", desig: "HOD" }, { name: "Old Hod", dept: "VMC", plant: "P2", desig: "HOD", dol: "2026-01-01" }];
assert.equal(mkHod(E, [], "")("P2"), "Vishwas Sale", "designation HOD");
assert.equal(mkHod(E, [], "")("P1"), "", "no VMC HOD in P1: old rule");
const E2 = E.map(e => Object.assign({}, e, { desig: "Operator" }));
assert.equal(mkHod(E2, [{ name: "VISHWAS", role: "Department head", dept: "VMC", plant: "P2" }], "")("P2"), "Vishwas Sale", "Department head user matched by first name");
assert.ok(app.includes("if(pplVmcWork(s,T)){const h=pplVmcHod(pl);if(h){s.who=h;return}}"), "new steps: VMC HOD");
assert.ok(app.includes("bad=h?!pplSame(s.who,h):pplVmcWrong(s.who,pl,EB)"), "Data check corrects VMC steps to the HOD");
console.log("ok");
