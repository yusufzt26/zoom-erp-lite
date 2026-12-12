// node test/wkd.test.mjs : Week's dispatch (owner 2026-12-12): list fixed in the Friday 9:30 meeting, week Friday to Thursday,
// met = Part B actual dispatch on or before the committed day, extras count only when met, taken off = missed unless the Director's customer hold
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
const ess = readFileSync(new URL("../netlify/ess.mjs", import.meta.url), "utf8");
const api = readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8");
const cut = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i > 0 && j > i, "missing " + a); return app.slice(i, j) };
const code = cut('let wkds=store.get("wkd"', "function wkdLog(").replace("function wkdPj(no){", "function wkdPj0(no){");
const pplAdd = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const pplDiff = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5);
const PJ = {};
const mk = (list) => new Function("store", "wkdPj", "pplAdd", "pplDiff", "dmy", "today", "curPlant", code + "return{wkdA,wkdSt,wkdScore,wkdPeriod,wkdExempt,get wkds(){return wkds}}")(
  { get: () => list, set: () => {} }, (no) => PJ[no] || { no, act: "", plant: "" }, pplAdd, pplDiff, (d) => d, () => "2026-12-12", "");
const F = mk([]);
// week = Friday to Thursday
assert.equal(F.wkdA("2026-12-11"), "2026-12-11"); // Friday
assert.equal(F.wkdA("2026-12-12"), "2026-12-11"); // Saturday
assert.equal(F.wkdA("2026-12-17"), "2026-12-11"); // Thursday
assert.equal(F.wkdA("2026-12-18"), "2026-12-18"); // next Friday
// states on Saturday 12 Dec
const t = "2026-12-12";
PJ.ZT1 = { no: "ZT1", act: "2026-12-11" }; PJ.ZT2 = { no: "ZT2", act: "2026-12-14" }; PJ.ZT3 = { no: "ZT3", act: "" }; PJ.ZT4 = { no: "ZT4", act: "" }; PJ.ZT5 = { no: "ZT5", act: "" }; PJ.ZT6 = { no: "ZT6", act: "" }; PJ.ZT7 = { no: "ZT7", act: "2026-12-12" };
assert.equal(F.wkdSt({ no: "ZT1", day: "2026-12-11" }, t), "ok");
assert.equal(F.wkdSt({ no: "ZT2", day: "2026-12-12" }, t), "late"); // out after its day
assert.equal(F.wkdSt({ no: "ZT3", day: "2026-12-11" }, t), "late"); // day passed, not out
assert.equal(F.wkdSt({ no: "ZT3", day: "2026-12-12" }, t), "due"); // today, not decided yet
assert.equal(F.wkdSt({ no: "ZT4", day: "2026-12-17" }, t), "plan");
assert.equal(F.wkdSt({ no: "ZT5", day: "2026-12-14", rm: { kind: "Other" } }, t), "rm");
assert.equal(F.wkdSt({ no: "ZT6", day: "2026-12-14", rm: { kind: "Customer hold", boss: true } }, t), "ex");
assert.equal(F.wkdSt({ no: "ZT6", day: "2026-12-14", rm: { kind: "Customer hold", boss: false } }, t), "rm", "only the Director's customer hold is not counted");
// score: 2 on time (1 committed + 1 extra), 1 late, 1 taken off; still due, later, extra not out and exempt are left out
const rec = { id: "2026-12-11", a: "2026-12-11", b: "2026-12-17", lock: { by: "D", at: "2026-12-11T05:00:00Z" }, items: [
  { no: "ZT1", day: "2026-12-11" }, { no: "ZT3", day: "2026-12-11" }, { no: "ZT4", day: "2026-12-17" }, { no: "ZT5", day: "2026-12-14", rm: { kind: "Other", why: "x" } },
  { no: "ZT6", day: "2026-12-14", rm: { kind: "Customer hold", boss: true } }, { no: "ZT7", day: "2026-12-12", add: { by: "D" } }, { no: "ZT2", day: "2026-12-13", add: { by: "D" } }] };
const s = F.wkdScore(rec, t, false);
assert.equal(s.n, 4); assert.equal(s.ok, 2); assert.equal(s.v, 50); assert.equal(s.all, 5, "listed and counted: committed (not exempt) + extras out on time"); assert.equal(s.out, 2);
// efficiency period: only locked lists, by committed day
const G = mk([rec, { id: "2026-12-04", a: "2026-12-04", b: "2026-12-10", items: [{ no: "ZT3", day: "2026-12-05" }] }]);
const p = G.wkdPeriod("2026-12-07", "2026-12-13", t); assert.equal(p.n, 3); assert.equal(p.ok, 2, "ZT1 + extra ZT7 on time, ZT3 late; late extra ZT2 and the unlocked week before are not counted");
assert.equal(G.wkdPeriod("2026-12-14", "2026-12-20", t).n, 1, "taken off ZT5 counts as missed on its day");
// wiring
assert.ok(app.includes("wkd:{id:x=>String(x.id)}") && api.includes('"wkd"'), "synced and stored on the server");
assert.ok(app.includes('<div id="homeWkd"></div>') && app.includes('W.innerHTML=h'), "strip at the top of Home for every user");
assert.ok(app.includes('const T=[["wkd","🚚 Week\'s dispatch"]]'), "Planning tab for everyone");
assert.ok(ess.includes("async function wkdFor(e)") && ess.includes("wkd, //") && my.includes("wkdCard()+NT"), "MY ZT card");
// never customer names or values on the strip, the page or the MY ZT card
const mod = cut('let wkds=store.get("wkd"', "/* Owner's Project Plan sheet");
assert.ok(!/\bcust\b|\.pa\b|pa\.value|budSum|fmt0|₹/.test(mod), "no customer or money in the week's dispatch code");
assert.ok(!/cust|value/.test(ess.slice(ess.indexOf("async function wkdFor"), ess.indexOf("async function me("))), "MY ZT gets project numbers only");
console.log("wkd ok");
// owner 2026-12-12 "only for planner (sarvesh) it is 40% of weightage"
{ const W = JSON.parse(app.match(/const EFF_WD0=(\{[^}]+\})/)[1].replace(/(\w+):/g, '"$1":')); assert.deepEqual(W, { pln: 40 }, "only the planner is scored on it, 40%") }
// owner 2026-12-12: "or auto hide after scrolling down", then "minimise is not required": folds by itself when scrolled down, opens at the top, no button
assert.ok(app.includes("if(wkdAuto)return") && /addEventListener\("scroll",[^]*?window\.scrollY<=4[^]*?wkdAuto=true[^]*?\{passive:true\}/.test(app), "folds when scrolled past, opens back at the top");
assert.ok(!app.includes("data-wkdmin") && !my.includes("wkdMin"), "no minimise button");
