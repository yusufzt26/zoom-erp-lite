// node test/pgmmytasks.test.mjs : programmers' My tasks show only programming steps (owner 2026-12-27, from the CAM programmers:
// "only the tasks of all programming operations should be visible ... machining tasks should not be there")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const m = app.match(/const pplIsPgm=s=>[^\n]*;/);
assert.ok(m, "pplIsPgm");
const pplIsPgm = eval(m[0].replace("const pplIsPgm=", "(") .replace(/;$/, ")"));
for (const op of ["Roughing programming", "Finishing programming", "Program cross checking"]) assert.equal(pplIsPgm({ g: "op", op }), true, op);
assert.equal(pplIsPgm({ g: "pg", op: "Program for VMC roughing" }), true);
for (const op of ["VMC roughing", "VMC finishing", "Side setting", "Bench work", "Final grinding"]) assert.equal(pplIsPgm({ g: "op", op, dept: "Programmer" }), false, op);
// a CAM programmer's login (pgmOnly) keeps only programming steps in My tasks
assert.ok(app.includes("if(pgmOnly()){const P=out.filter(x=>pplIsPgm(x.s));out.length=0;out.push(...P)}"));
// others with both kinds get Programming | Machining | All, kept on the device, default All
assert.ok(app.includes('localStorage.getItem("zt-pplmyk")||"all"') && app.includes("KS=!PO&&nP>0&&nP<L0.length"));
assert.ok(app.includes('data-pplmyk="${k}"') && app.includes('localStorage.setItem("zt-pplmyk",pplMyK)'));
console.log("ok pgmmytasks");
