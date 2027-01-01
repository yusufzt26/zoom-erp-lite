// child parts: a programmer can be given (planner 2027-01-01 "child parts planning not able to allot programmer")
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
const key = x => String(x || "").trim().toUpperCase();
const R = new Function("key", body("const pplCpVk=", "\n/* open VMC roughing").replace(/^const /gm, "var ") + ";return{pplCpVk,pplCpRtPg}")(key);
// a route saved before the fix (Hardened without programming) gets Roughing / Finishing programming before its VMC steps, in gang when the VMC step is
const old = [["Hardened","b","VMC child parts material order","Purchase",""],["Hardened","p","Pre-machining","Purchase","outside"],["Hardened","p","VMC roughing","VMC",""],["Hardened","p","Pre grinding","Grinding",""],["Hardened","p","VMC finishing","VMC","","",1],
  ["Non-hardened","p","Programming","Programmer","","",1],["Non-hardened","p","VMC finishing","VMC","","",1]];
const n = R.pplCpRtPg(old);
assert.deepEqual(n.filter(a => a[0] === "Hardened").map(a => a[2]), ["VMC child parts material order","Pre-machining","Roughing programming","VMC roughing","Pre grinding","Finishing programming","VMC finishing"]);
assert.equal(n.find(a => a[2] === "Finishing programming")[6], 1, "finishing programming in gang like VMC finishing");
assert.equal(n.find(a => a[2] === "Roughing programming")[6], 0, "roughing programming per part");
assert.deepEqual(n.filter(a => a[0] === "Non-hardened").map(a => a[2]), ["Programming","VMC finishing"], "a plain Programming step is enough");
assert.equal(R.pplCpRtPg(n), n, "nothing added twice");
assert.equal(R.pplCpVk("VMC roughing"), "rough"); assert.equal(R.pplCpVk("Roughing programming"), ""); assert.equal(R.pplCpVk("Bench work"), "");
// saved routes read with it until Masters are saved again; open plans get a button to add the missing steps
assert.ok(app.includes("(s.cpPgV?s.cproute:pplCpRtPg(s.cproute))") && app.includes("return{cpPgV:1,"), "saved routes");
assert.ok(app.includes('id="ppl-cppg"') && app.includes('if(id==="ppl-cppg"){const L=pplCpPgMiss(p)'), "Add programming steps button");
assert.ok(/Removed step \(\.\*programming\)/.test(body("function pplCpPgMiss", "\n/* adds the missing")), "a programming step removed with × is not added back");
console.log("ok cpprog");
