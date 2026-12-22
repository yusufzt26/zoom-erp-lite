// node test/benchshare.test.mjs : least busy person counted per Employee master person, not per first name (owner 2026-12-22 "Only sandip sonwane work
// is not getting displayed in tool room login"): P2 has SANDIP SONWANE (bench) and Sandip Suryawanshi (VMC), so every bench step went to Mustakim.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const grab = name => { const i = app.indexOf(`function ${name}(`); assert.ok(i >= 0, name); let d = 0, j = app.indexOf("{", i);
  for (; j < app.length; j++) { if (app[j] === "{") d++; else if (app[j] === "}" && --d === 0) break } return app.slice(i, j + 1) };
const line = (a, b) => { const i = app.indexOf(a); assert.ok(i >= 0, a); return app.slice(i, app.indexOf(b, i)) };
const key = x => String(x || "").trim().toUpperCase();
const emps = [{ name: "Mustakim Ansari", plant: "P2" }, { name: "SANDIP SONWANE", plant: "P2" }, { name: "Sandip Suryawanshi", plant: "P2" }, { name: "Ravi", plant: "P2" }];
const W1 = s => key(String(s || "").trim().split(/\s+/)[0]);
const ctx = { key, today: () => "2026-12-22", pplW1: W1, PPL_DRILL: "Drilling", plans: [],
  pplEmpBy: () => ({}), pplSet: () => ({ opTeam: {} }), pplVmcWork: () => false, pplProgStep: () => false, pplStepDept: s => /bench/i.test(s.op) ? "Drilling" : "VMC",
  pplDeptPeople: d => d === "Drilling" ? ["Mustakim Ansari", "SANDIP SONWANE"] : ["Sandip Suryawanshi"], pplInDeptOk: () => true,
  pplBenchOp: op => /^\s*bench\s*work/i.test(String(op || "")),
  pplWho: n => { const F = emps.filter(e => key(e.name) === key(n)); if (F.length) return { k: "ok", e: F[0] }; const L = emps.filter(e => W1(e.name) === W1(n)); return L.length === 1 ? { k: "ok", e: L[0] } : L.length ? { k: "many", L } : { k: "miss" } } };
ctx.pplLive = () => ctx.plans;
vm.createContext(ctx);
vm.runInContext(line("const pplCntK=", "function pplOpWho(") + grab("pplOpWho") + grab("pplBenchShare") + ";this.K=pplCntK;this.CNT=pplOpCnt;this.OW=pplOpWho;this.SH=pplBenchShare", ctx);
assert.equal(ctx.K("SANDIP SONWANE", "P2"), "e:SANDIP SONWANE");
assert.notEqual(ctx.K("Sandip Suryawanshi", "P2"), ctx.K("SANDIP SONWANE", "P2"), "two Sandips are two people");
assert.equal(ctx.K("Sandip", "P2"), "1:SANDIP", "first name alone that fits two people stays a first-name count");
assert.equal(ctx.K("Ravi", "P2"), "e:RAVI");
// the VMC Sandip has 10 open steps; bench work must still be shared between Mustakim and SANDIP SONWANE
const vmc = Array.from({ length: 10 }, (_, i) => ({ id: "v" + i, op: "VMC roughing", who: "Sandip Suryawanshi" }));
const bench = (n, who, x = {}) => Array.from({ length: n }, (_, i) => ({ id: "b" + i + who, op: "Bench work", who, ps: "2026-12-2" + i, ...x }));
ctx.plans = [{ id: "ZT1", plant: "P2", steps: [...vmc] }];
const S = [{ op: "Bench work", who: "" }, { op: "Bench work", who: "" }, { op: "Bench work", who: "" }, { op: "Bench work", who: "" }];
ctx.OW(S, "P2", "ZTX");
assert.deepEqual(S.map(s => s.who).sort(), ["Mustakim Ansari", "Mustakim Ansari", "SANDIP SONWANE", "SANDIP SONWANE"], "shared, not all on Mustakim");
// already given to Mustakim by the first run: shared again once; started / held / done stay
const p1 = { id: "ZT2422", plant: "P2", steps: [...vmc, ...bench(6, "Mustakim Ansari"), { id: "st", op: "Bench work", who: "Mustakim Ansari", st: "x" }, { id: "h", op: "Bench work", who: "Mustakim Ansari", hold: { why: "x" } }] };
const p2 = { id: "ZT2403", plant: "P2", steps: bench(4, "Mustakim Ansari") };
ctx.plans = [p1, p2];
const mv = ctx.SH([p1, p2], ctx.CNT(), {});
const all = [...p1.steps, ...p2.steps].filter(s => /bench/i.test(s.op) && !s.st && !s.hold);
const by = n => all.filter(s => s.who === n).length;
assert.equal(by("SANDIP SONWANE"), 6, "Sandip gets the 6 that even out 12 open bench steps (Mustakim keeps his started + held one)");
assert.equal(by("Mustakim Ansari"), 4);
assert.equal(mv.length, 6); assert.ok(mv.every(x => x.w0 === "Mustakim Ansari" && x.s.who === "SANDIP SONWANE"));
assert.equal(p1.steps.find(s => s.id === "st").who, "Mustakim Ansari"); assert.equal(p1.steps.find(s => s.id === "h").who, "Mustakim Ansari");
assert.ok(p1.steps.filter(s => s.op === "VMC roughing").every(s => s.who === "Sandip Suryawanshi"), "other steps untouched");
// wiring: run once per plan (bnc 2) after the bench fix
assert.ok(app.includes("pplLive().forEach(p=>{if((+p.bnc||0)>=2)return;") && app.includes("const mv=pplBenchShare(R,cnt,EB)"), "share runs once per plan");
console.log("benchshare ok");
