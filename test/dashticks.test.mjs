// node test/dashticks.test.mjs : which dashboards and Home tiles a person sees is a tick per person in Users & rights > Dashboard (owner 2026-12-14, option A);
// people whose rights were saved before keep the old job / department rules until the Admin changes a tick
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const start = app.indexOf("const MODS="), end = app.indexOf("const pRightsOn=");
const { baseRights, ALL_KEYS } = new Function("M", `${app.slice(start, end)};return{baseRights,ALL_KEYS}`)({ hods: [] });
const DB = ["dbday", "dbsal", "dbpay", "dbpur", "dbstk", "dbprd", "dbhqm", "dbflow", "dbco", "dbemp", "dbpj", "dbpjm"].map(k => k + ".view");
DB.forEach(k => assert.ok(ALL_KEYS.includes(k), k + " is a right"));
const db = u => baseRights(u).filter(k => DB.includes(k)).sort();

// Director / Admin: everything, as before (isBoss saw every tile)
assert.deepEqual(db({ name: "B", role: "Director" }), DB.slice().sort());
assert.deepEqual(db({ name: "A", role: "Admin" }), DB.slice().sort());
// Accounts by job: To pay + Purchases, no company or HR box
const ac = db({ name: "Acc", role: "Accounts" });
assert.ok(ac.includes("dbpay.view") && ac.includes("dbpur.view") && ac.includes("dbpjm.view"));
assert.ok(!ac.includes("dbco.view") && !ac.includes("dbhqm.view"));
// planner (Department head, Design) holding acct.view + stock.view for their work: still no money tiles (PR #502 rule)
const pl = db({ name: "Sarvesh", role: "Department head", dept: "Design", rights: ["v2", "v3", "acct.view", "stock.view", "req.view", "req.create", "req.check", "mydash.view", "eff.view", "eff.team"] });
assert.ok(!pl.includes("dbpay.view") && !pl.includes("dbstk.view") && !pl.includes("dbpur.view"));
assert.ok(pl.includes("dbemp.view"), "an HOD sees Employees (own team)");
// Staff: no money tiles
const st = db({ name: "S", role: "Staff" });
["dbpay.view", "dbpur.view", "dbstk.view", "dbsal.view", "dbco.view"].forEach(k => assert.ok(!st.includes(k), k));
// once the Admin saves ticks (db1 mark), the ticks are used as they are: an untick sticks, a tick for someone outside the job works
const saved = { name: "X", role: "Staff", rights: ["v2", "v3", "db1", "req.view", "dbpay.view"] };
assert.deepEqual(db(saved), ["dbpay.view"]);
const un = { name: "Acc2", role: "Accounts", rights: ["v2", "v3", "db1", "acct.view", "acct.create"] };
assert.ok(!db(un).includes("dbpay.view"));

// the screens follow the ticks
assert.ok(app.includes('const homeSee=k=>!!me&&(!HOME_DB[k]||has(HOME_DB[k]));'));
assert.ok(app.includes('if(homeSee("pay"))K.push(kpi("To pay"') && app.includes('$("#homeFlow").hidden=!homeSee("flow");'));
assert.ok(app.includes('function hqmHtml(dash){if(!homeSee("hqm"))return"";'));
assert.ok(app.includes('const edSee=()=>!!me&&has("dbemp.view");') && app.includes('if(b.dataset.dtab==="co")b.hidden=!coD;'));
assert.ok(app.includes('u.rights=[...arr,"v2","v3","db1",') && app.includes("u.prV3=1;u.prDb=1;"), "saving marks db1 / prDb");
console.log("dashticks ok");
