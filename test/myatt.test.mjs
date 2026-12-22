// node test/myatt.test.mjs : own department's attendance today on Home + My dashboard for every user and HOD (owner 2026-12-20, "only for their own department")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('<div id="homeMyAtt" hidden></div>'), "Home box under the tiles");
assert.ok(app.includes('if(!isBoss())try{a=myAttTile("myh")}'), "Home tile for everyone but Director/Admin (they have every department on Today)");
assert.ok(app.includes('a=myAttTile("mine")') && app.includes("return dsecJoin([cs,dd2,"), "My dashboard shows it first (first tile of the Today row since 2026-12-22)");
assert.ok(app.includes('emps.filter(e=>inPlant(e)&&(!f||f(e))&&empWorkingIn(e,m))'), "only that department's people are worked out");
// scope: own dept, departments they head, people who report to an HOD; no dept = employee with the same name
const src = app.match(/function attScope\(u\)\{[\s\S]*?\n  return\{f,depts:DL,id:u\.name\+"\|"\+DL\.join\(","\)\}\}/)[0];
const pplK = s => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const pplDeptIs = eval("(" + app.match(/const pplDeptIs=(\(a,b\)=>\{[^\n]*?\});/)[1] + ")");
const key = s => String(s || "").trim().toLowerCase(), sameName = (a, b) => !!a && key(a) === key(b);
let M = { depts: [{ name: "Tool Room", hod: "Ravi" }, { name: "VMC", hod: "Sunil" }] }, emps = [{ name: "Asha", dept: "Design" }];
const hods = new Set(["Ravi"]), effIsHod = u => hods.has(u.name);
const attScope = eval("(" + src.replace(/^function attScope/, "function") + ")");
const E = [{ name: "a", dept: "VMC" }, { name: "b", dept: "Tool room" }, { name: "c", dept: "Design" }, { name: "d", dept: "Store", rep: "Ravi" }, { name: "e", dept: "Store" }];
const who = u => { const s = attScope(u); return s ? E.filter(s.f).map(e => e.name).join("") : null };
assert.equal(who({ name: "Sunil", dept: "" }), "a", "HOD of VMC (Masters > Departments) with no own dept");
assert.equal(who({ name: "Ravi", dept: "Tool Room" }), "bd", "HOD: own department + people who report to him");
assert.equal(who({ name: "Asha", dept: "" }), "c", "no dept in rights: employee record's dept");
assert.equal(who({ name: "Moin", dept: "VMC" }), "a", "staff: own department only");
assert.equal(who({ name: "Nobody", dept: "" }), null, "no department: no tile");
console.log("my dept attendance ok");
