// node test/plogimport.test.mjs : Production > Daily production log import of the plants' Google Sheets as they are (sample rows only):
// gundrill "Data", VMC "Raw Data", CAM "Raw Data Programming"; the operator's name is compulsory; the biggest sheet wins a day another sheet repeats
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => { const i = app.indexOf(a); assert.ok(i >= 0, a); return app.slice(i, app.indexOf(b, i)); };
const src = [cut("function obDate(", "const OB_TPL="), cut("function plogNames(", "const plogWho="), cut("const plogVmcs=", "const macDodOf="), cut("const PLOG_COLS=", "let plogKind="), cut("const plogHas=", "function plogSaveDay("), cut("const PLOG_IMP=", "async function plogImport(")].join("\n");
const key = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const emps = [{ id: "a", name: "Sandip Kumar", plant: "P2" }, { id: "b", name: "Binay Bala", plant: "P2" }, { id: "c", name: "Sunil Rao", plant: "P2", alias: "Sunny" }, { id: "d", name: "Shiv Natekar", plant: "P1" }, { id: "e", name: "Sunil Pradhan", plant: "P1" }];
const macs = [{ id: "v1", code: "VMC/06", name: "TAKUMI H12E", type: "VMC", plant: "P2" }, { id: "v2", code: "VMC/07", name: "Macpower", type: "VMC", plant: "P2" }, { id: "v3", code: "VMC/09", name: "BFW CHACKRA", type: "VMC", plant: "P2" }, { id: "v4", code: "VMC/04", name: "BFW BMV PRO 1", type: "VMC", plant: "P2" }, { id: "v5", code: "VMC/05", name: "BFW BMV PRO 2", type: "VMC", plant: "P2" }, { id: "x", code: "ELC/02", name: "OIL COOLER UNIT", type: "Oil cooler / chiller", plant: "P2" }, { id: "g1", code: "M01", name: "ZONJET-15-1612", type: "Gun drilling", plant: "P1" }, { id: "g2", code: "M02", name: "ZONJET-10-1008", type: "Gun drilling", plant: "P1" }];
const { plogParse, plogMacOf } = new Function("emps", "key", "empById", "MON", "macs", `const itNorm=s=>String(s??"").toLowerCase().replace(/[^a-z0-9]+/g,"");${src};return{plogParse,plogMacOf}`)(emps, key, (id) => emps.find((e) => e.id === id), {}, macs);
// VMC machine text in the log -> the machine master's VMC (2026-12-12: "KAFO"/"Kafo" were two lines, machines not in last month were missing)
const MO = plogMacOf("P2"), nm = (t) => (MO(t) || {}).name || null;
assert.equal(nm("takumi"), "TAKUMI H12E");assert.equal(nm("MACKPOWER"), "Macpower", "one letter off");assert.equal(nm("Chakra"), "BFW CHACKRA");
assert.equal(nm("BFW Pro 1"), "BFW BMV PRO 1");assert.equal(nm("BFW PRO 2"), "BFW BMV PRO 2");assert.equal(nm("VMC/04"), "BFW BMV PRO 1");
assert.equal(nm("BFW"), null, "more than one machine fits: no guess");assert.equal(nm("Oil cooler"), null, "only VMC type");assert.equal(nm("Hwacheon"), null, "not in the master");
const vmcH = ["Sr. No", "Machine Name", "Shift", "Name of Employee", "Prog Hrs", "Setting Hrs", "2D", "Total Utilization", "Shift Hours", "Efficiency", "Date", "Month", "DOD"];
const raw = [vmcH, [], [1, "Takumi", "Day", "Sandip Kumar", 7, 1, 2, 8.5, 12, 0.7, new Date(2026, 10, 28), new Date(2026, 10, 30), 0.85], [2, "Mackpower", "Night", "Sunny", 6, 1, 0.5, 7.5, 12, 0.6, new Date(2026, 10, 28), "", 1],
  [3, "Hwacheon", "Day", "Operator", 5, 0, 0, 5, 12, 0.4, new Date(2026, 10, 28), "", 1], [4, "Takumi", "Day", "Ramesh", 2, 0, 0, 2, 12, 0.1, new Date(2026, 10, 27), "", 0.85], [5, "Takumi", "Day", "Sunil", 3, 0, 0, 3, 12, 0.1, new Date(2026, 10, 27), "", 0.85]];
const form = [[], ["", "Date", new Date(2026, 10, 28)], [], ["", "Machine Name", "Shift", "Name of Employee", "Prog Hrs", "Setting Hrs", "2D", "Total Utilization", "Shift Hours", "Efficiency", "Date", "Month", "DOD"], ["", "Takumi", "Day", "Binay Bala", 1, 0, 0, 1, 12, 0, new Date(2026, 10, 28)]];
const cam = [["Sr. No", "Date", "Mould Number", "Job Description", "No of Hours", "Name of the Employee", "Remarks", "DOD", "Weightage", "Month"], [], [1, new Date(2026, 10, 30), "ZT2337", "CORE REWORK", 3, "Binay Bala", "", 4, 12, ""]];
let P = plogParse([{ sn: "Macro", rows: form }, { sn: "Raw Data", rows: raw }, { sn: "Raw Data Programming", rows: cam }], "P2");
const day = (k, d) => P.days.find((x) => x.kind === k && x.date === d);
assert.equal(day("vmc", "2026-11-28").rows.length, 3, "the form's copy of 28 Nov is skipped: Raw Data (more rows) has that day; its 'Operator' line is kept as (no name)");
assert.equal(day("vmc", "2026-11-28").rows[2].opn, "(no name)", "a line typed just 'Operator' is kept as (no name): counted in the total, paid to no one (owner 2026-12-06)");
assert.deepEqual(day("vmc", "2026-11-28").rows[0], { sh: "Day", mac: "TAKUMI H12E", opn: "Sandip Kumar", prog: 7, sett: 1, d2: 2, dod: 0.85, op: "a" });
assert.equal(day("vmc", "2026-11-28").rows[1].op, "c", "other name on the Employee master");
assert.equal(day("vmc", "2026-11-28").rows[1].sh, "Night");
assert.equal(P.skipped, 1, "lines typed just 'Operator' are counted");
assert.deepEqual(P.un, { Ramesh: 1 }, "an unknown name is kept but not linked");
assert.equal(day("vmc", "2026-11-27").rows[1].op, "c", "first name alone when only one employee of the plant has it");
assert.deepEqual(P.fname, { Sunil: "Sunil Rao" });
assert.deepEqual(day("cam", "2026-11-30").rows[0], { mould: "ZT2337", job: "CORE REWORK", hrs: 3, opn: "Binay Bala", dod: 4, op: "b" });
// Plant 1 gundrill "Data" sheet
const gd = [["Date", "Shift", "Machine", "Operator", "Supervisor", "Straight", "Angular", "Availability", "Production", "Running Hours", "No of Settings", "Setting DOD", "Rejection (in Rs)", "Remarks"],
  [new Date(2026, 11, 2), "Day", 1, "Shiv Natekar", "", 4035, "", 11, 4035, 7.6, 8, 2, 150, ""], [new Date(2026, 11, 2), "Night", 2, "", "Supervisor A", 500, "", 11, 500, 7, 1, 1, "", ""], [new Date(2026, 11, 3), "Day", 1, "Shiv Natekar", "", "", "", 0, 0, 0, 0, 0, "", "no work"]];
P = plogParse([{ sn: "Data", rows: gd }], "P1");
assert.equal(P.days.length, 1, "a line with no production is not a line"); assert.equal(P.skipped, 1, "no operator name"); assert.equal(P.days[0].rows.length, 2);
assert.deepEqual(P.days[0].rows[0], { sh: "Day", mac: "ZONJET-15-1612", opn: "Shiv Natekar", str: 4035, set: 8, sdod: 2, rej: 150, op: "d" });
// gundrill: machine number = the code number (owner 2026-12-12: 1 = M01 … 5 = M05); VMC numbers are not gun drills
const G = plogMacOf("P1", "gd");assert.equal((G("1") || {}).name, "ZONJET-15-1612");assert.equal((G("02") || {}).name, "ZONJET-10-1008");assert.equal(G("7"), null);assert.equal(plogMacOf("P2", "gd")("1"), null, "Plant 2 has no gun drill");
console.log("plogimport ok");
