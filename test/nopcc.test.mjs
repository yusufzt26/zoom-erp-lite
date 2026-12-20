// node test/nopcc.test.mjs : owner 2026-12-19 "remove program cross checking step, for running and future planning project steps, we do not require it ...
// remove it from master and for future project we should not be able to see this step in planning".
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const i = app.indexOf("const pplPccOp="), j = app.indexOf("const pplSet=()=>", i);
assert.ok(i > 0 && j > i, "cross check filter before pplSet");
assert.ok(app.includes("const pplSet=()=>pplVmcSet(pplVfSet(pplNoPcc(pplSet0())));"), "saved masters are read without it");
const log = [];
const f = new Function("key", "PPL_OPAFTER0", "pplLog", "pplStepName", app.slice(i, j) + "\nreturn{pplPccOp,pplNoPcc,pplPccDrop};")(
  x => String(x ?? "").trim().toUpperCase(), "Colour coding data release", (p, w) => log.push(w), s => s.plate ? s.op + " · " + s.plate : s.op);
// masters saved with the step
const ops = [["Finishing programming", "Programmer", "prog", ""], ["Program cross checking", "Programmer", "pchk", ""], ["VMC finishing", "VMC", "", "VMC"]];
const after = { "Program cross checking": "Finishing programming", "VMC finishing": "Rough grinding + Program cross checking", "Finishing programming": "Roughing programming" };
const T = f.pplNoPcc({ pre: [], ops, post: [], tt: { "Program cross checking": { d: 0 }, BOM: { d: 1 } }, opTeam: { "Program cross checking": ["Binay"], CMM: ["Nilesh"] }, after, plNo: { "Top Plate": ["Program cross checking"], Spacer: ["CMM", "Program cross checking"] }, opAfter: "Program cross checking" });
assert.deepEqual(T.ops.map(a => a[0]), ["Finishing programming", "VMC finishing"], "operation gone from masters");
assert.equal(T.after["VMC finishing"], "Rough grinding + Finishing programming", "VMC finishing now waits for the finishing program");
assert.ok(!("Program cross checking" in T.after) && !("Program cross checking" in T.tt) && !("Program cross checking" in T.opTeam), "time to close / links / people rows gone");
assert.deepEqual(T.plNo, { Spacer: ["CMM"] }, "not-needed lists cleaned");
assert.equal(T.opAfter, "Colour coding data release");
// speed: same saved lists -> same answer objects (pplSet runs many times a click)
const T2 = f.pplNoPcc({ pre: [], ops, post: [], tt: {}, opTeam: {}, after, plNo: {}, opAfter: "" });
assert.equal(T2.ops, T.ops, "kept per saved list"); assert.equal(T2.after, T.after);
const clean = [["VMC finishing"]]; assert.equal(f.pplNoPcc({ ops: clean, pre: [], post: [], after: {}, tt: {}, opTeam: {}, plNo: {} }).ops, clean, "untouched when not there");
// running plans: open steps go, done steps stay as a record
const p = { steps: [{ id: 1, op: "Program cross checking", plate: "Core Plate" }, { id: 2, op: "Program cross checking", plate: "Cavity Plate", done: "2026-12-18" }, { id: 3, op: "Program cross checking", plate: "Spacer", st: "2026-12-19" }, { id: 4, op: "VMC finishing", plate: "Core Plate" }] };
const x = f.pplPccDrop(p);
assert.deepEqual(x.map(s => s.id), [1, 3]); assert.deepEqual(p.steps.map(s => s.id), [2, 4]);
assert.ok(log[0].startsWith("Removed step Program cross checking · Core Plate"), "logged in plan history");
assert.equal(f.pplPccDrop(p).length, 0, "once");
// wired in: every save and once for open plans
assert.ok(app.includes("function pplPut(p,o){try{pplPdiAdd(p)}catch(e){console.error(e)}try{pplPccDrop(p)}"), "dropped on every plan save");
assert.ok(app.includes("setTimeout(()=>{try{pplPccFill()}catch(e){console.error(e)}try{pplVfFill()}catch(e){console.error(e)}},3800);"), "open plans cleaned once after start");
assert.ok(!/\["pchk",/.test(app) && !app.includes('"Program cross checking":["Binay"'), "no Stage 1 Program checking person, no cross check team");
console.log("nopcc ok");
