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
assert.ok(app.includes('const toolSee=()=>!!me&&has("dbtool.view");') && app.includes('data-dtab="tool"') && app.includes("otdSee()||toolSee()))"), "tab + page open on the tick");
assert.ok(app.includes('function toolData(){const g=DGEN+"|"+today();'), "speed: worked out once per data change");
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
