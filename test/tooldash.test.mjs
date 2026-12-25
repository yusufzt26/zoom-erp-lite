// node test/tooldash.test.mjs : Dashboard > Tools & cutters for the VMC HOD and CAM programmers (owner 2026-12-20): tools of their department
// issued to them (issue slips less returns) and available in store; a tick per person (dbtool), default VMC + CAM + store
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const start = app.indexOf("const MODS="), end = app.indexOf("const pRightsOn=");
const { baseRights, ALL_KEYS } = new Function("M", `${app.slice(start, end)};return{baseRights,ALL_KEYS}`)({ hods: [] });
assert.ok(ALL_KEYS.includes("dbtool.view"), "tick in Users & rights > Dashboard");
const tl = u => baseRights(u).includes("dbtool.view");
assert.ok(tl({ name: "V", role: "Department head", dept: "VMC" }), "VMC HOD");
assert.ok(tl({ name: "C", role: "Staff", dept: "CAM" }), "CAM programmer");
assert.ok(tl({ name: "S", role: "Store", dept: "Store" }), "store (issues them)");
assert.ok(tl({ name: "B", role: "Director" }), "boss");
assert.ok(!tl({ name: "D", role: "Staff", dept: "Design" }) && !tl({ name: "A", role: "Accounts", dept: "Accounts" }), "others not by default");
// rights saved before the tick existed (db1 / db2 marks) still get its default; saved with db3 = as ticked
assert.ok(tl({ name: "C", role: "Staff", dept: "CAM", rights: ["v2", "v3", "db1", "db2", "req.view", "mydash.view"] }));
assert.ok(tl({ name: "C", role: "Staff", dept: "CAM", rights: ["v2", "v3", "db1", "req.view"] }));
assert.ok(!tl({ name: "C", role: "Staff", dept: "CAM", rights: ["v2", "v3", "db1", "db2", "db3", "req.view"] }), "an untick sticks");
assert.ok(tl({ name: "X", role: "Staff", dept: "Design", rights: ["v2", "v3", "db1", "db2", "db3", "dbtool.view"] }), "a tick for anyone works");
assert.ok(app.includes('"v2","v3","db1","db2","db3",') && app.includes("u.prDb2=1;u.prDb3=1;"), "saving marks db3 / prDb3");
// the screen
assert.ok(app.includes('const toolSee=()=>!!me&&has("dbtool.view")&&hodSh()!=="gr";') && app.includes('data-dtab="tool"') && app.includes("otdSee()||toolSee()))"), "tab + page open on the tick");
assert.ok(app.includes('function toolData(){const g=DGEN+"|"+today()+"|"+(curPlant||"");'), "speed: worked out once per data change");
assert.ok(app.includes('ptLike(poLineCat(p,pl))==="Tools & cutters"'), "tools = bought under Tools & cutters");
assert.ok(app.includes('const LI=limN("tliss",50),LS=limN("tlst",50);') && app.includes('ltT([["Item"],["Issued to"]'), "speed: first 50 rows, Show all");
// TL_DK maps department spellings
const TL_DK = new Function("key", app.slice(app.indexOf("const TL_DK="), app.indexOf("const toolSee=")) + ";return TL_DK")(s => String(s || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim());
assert.equal(TL_DK("VMC "), "VMC"); assert.equal(TL_DK("vmc machining"), "VMC"); assert.equal(TL_DK("CAM"), "CAM"); assert.equal(TL_DK("Programming"), "CAM"); assert.equal(TL_DK("Tool Room"), "TOOL ROOM");
console.log("tooldash ok");
// owner 2026-12-22: average rate hidden from VMC HOD / CAM (only boss + stock-value tick)
assert.ok(app.includes('const toolCost=()=>!!me&&(isBoss()||has("dbstk.view"));') && app.includes('...(toolCost()?[["Avg rate","num"]]:[])') && app.includes("...(toolCost()?[fmt(t.avg)]:[])"), "avg rate only with the stock value tick");
assert.ok(!baseRights({ name: "V", role: "Department head", dept: "VMC" }).includes("dbstk.view") && !baseRights({ name: "C", role: "Staff", dept: "CAM" }).includes("dbstk.view"), "VMC HOD / CAM have no stock value tick by default");
console.log("tooldash cost ok");
// owner 2026-12-23: RAJA.N (Plant 1 only) saw Issue-1004/1005, made by ANUPMA (Plant 2 store) to MOSIN (VMC, Plant 2). Only the plant at the top counts.
{
  const src = app.slice(app.indexOf("function toolData0(){"), app.indexOf("const toolMyDept="));
  const run = (curPlant, users) => new Function("curPlant", "M", "slips", "slipPl", "inPlant", "key", "idx", "items", "grns", "saved", "reqs", "emps", "ptLike", "poLineCat", "poReqNos", "SLIP", "stockItems", "TL_DK",
    src + ";return toolData0()")(curPlant, { users }, SL, s => { if (s.plant) return s.plant; const u = users.find(x => x.name === s.by); return u && u.plant ? u.plant : "P1" },
    g => !curPlant || (g.plant || "P1") === curPlant, K, (n, a, b) => b(a), [{ name: "MPHW 060308 INSERT", cat: "Tools & cutters" }], [], [], [], [],
    () => "", () => "", () => [], { Issue: { pre: "Issue-" } }, () => [], s => K(s));
  const K = s => String(s || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
  const users = [{ name: "ANUPMA", dept: "Store", plant: "P2" }, { name: "SIDDHU", dept: "Store", plant: "P1" }, { name: "MOSIN", dept: "VMC", plant: "P2" }];
  const SL = [{ type: "Issue", no: 1004, by: "ANUPMA", to: "MOSIN", date: "2026-12-15", lines: [{ k: K("MPHW 060308 INSERT"), qty: 10 }] },
    { type: "Issue", no: 2001, by: "SIDDHU", to: "VMC", date: "2026-12-16", lines: [{ k: K("MPHW 060308 INSERT"), qty: 2 }] },
    { type: "Issue", no: 2002, by: "ANUPMA", plant: "P1", to: "VMC", date: "2026-12-17", lines: [{ k: K("MPHW 060308 INSERT"), qty: 1 }] }];
  const nos = pl => run(pl, users).iss.map(x => x.slip).sort();
  assert.deepEqual(nos("P1"), ["Issue-2002"], "Plant 1: slips of Plant 1 only (old slip by Plant 2 store = Plant 2)");
  assert.deepEqual(run("P2", users).iss.map(x => x.slip), ["Issue-1004"], "Plant 2: its own");
  assert.equal(run("", users).iss.length, 2, "All plants: every plant (VMC dept row adds up both plants' slips to VMC)");
  assert.ok(app.includes('if(tlPl&&slipPl(s)!==tlPl)return;') && app.includes('!Array.isArray(g.lines)||!inPlant(g))return;'), "slips and GRNs by plant");
  console.log("tooldash plant ok");
}
