// node test/deptpick.test.mjs : planning person pick lists show only the step's department (owner 2026-12-19: "when we are alloting some person
// in cam or vmc or grinding, total company employee name is coming for selction, where as it should come from their departs members only").
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const grab = name => { const i = app.indexOf(`function ${name}(`); assert.ok(i >= 0, name); let d = 0, j = app.indexOf("{", i);
  for (; j < app.length; j++) { if (app[j] === "{") d++; else if (app[j] === "}" && --d === 0) break } return app.slice(i, j + 1) };
// every person box of the plan window, the step window and Reassign uses the department list
for (const k of ['{list:dlReg(pplS1Names(k,p.plant)),ro:!ED,w:"100%"}', 'pplIn("",s.who,{list:dlOf(s),ro:!ED,w:"120px"})', '<input id="qf-who" list="${dlAny(L)}"',
  '<td><input data-sf="who" list="${s.out?"ppl-names":dlOf(s)}"', 'list:L.length?dlAny(L):"ppl-names"', '${(s.out?pplPeople(p.plant):(pplWhoNames(s,p.plant).L||pplPeople(p.plant))).map(', 'q("#re-from").addEventListener("change",toL)'])
  assert.ok(app.includes(k), k);
assert.ok(!app.includes('"ppl-cam"'), "old CAM-only list gone");
// behaviour: VMC step -> VMC people, Grinding -> Grinding, programming -> CAM, unknown department -> everyone
const ctx = { emps: [{ name: "Vishwas", dept: "VMC" }, { name: "Raju", dept: "VMC" }, { name: "Pramesh", dept: "CAM" }, { name: "Shubham", dept: "Purchase" },
  { name: "Ganesh", dept: "Grinding" }, { name: "Old", dept: "Grinding", dol: "2020-01-01" }],
  today: () => "2026-12-19", key: x => String(x || "").trim().toUpperCase(), idx: (n, a, b) => b(a), PPL_CAM_S1: ["prog", "pchk"],
  pplProgStep: s => /program/i.test(String(s.op || "")), pplCamDept: d => /\bcam\b/i.test(String(d || "")), pplSet: () => ({ pre: [["Steel order", "Purchase", "mord"]], ops: [], post: [] }),
  pplStepDept: s => String(s.dept || ""), pplDrillD: () => false, pplDeptKeys: d => { const k = String(d || "").trim(); return !k || /program/i.test(k) ? null : k },
  pplInDept: (a, b) => String(a || "").toLowerCase().startsWith(String(b || "").toLowerCase().slice(0, 4)) };
vm.createContext(ctx);
vm.runInContext(["pplCamPeople", "pplDeptPeople", "pplDeptPeople0", "pplRoleDept", "pplWhoNames", "pplS1Names"].map(grab).join("\n") + ";this.W=pplWhoNames;this.S=pplS1Names", ctx);
assert.deepEqual([...ctx.W({ op: "VMC roughing", dept: "VMC" }, "").L], ["Raju", "Vishwas"]);
assert.deepEqual([...ctx.W({ op: "Surface grinding", dept: "Grinding" }, "").L], ["Ganesh"], "left employees out");
assert.deepEqual([...ctx.W({ op: "Roughing programming", dept: "Programmer" }, "").L], ["Pramesh"]);
assert.equal(ctx.W({ op: "Polish", dept: "Polishing" }, "").L, null, "nobody in that department: everyone");
assert.deepEqual([...ctx.S("mord", "").L], ["Shubham"]);
assert.equal(ctx.S("oth", "").L, null);
console.log("deptpick ok");
