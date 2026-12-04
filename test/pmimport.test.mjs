// node test/pmimport.test.mjs : Maintenance > PM plan > Upload PM schedule, the maintenance team's PM sheet as it is
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const blk = app.slice(app.indexOf("/* PMI_START"), app.indexOf("/* PMI_END */"));
const key = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const { pmiParse, pmiPlan, pmiFreq, pmiDue, pmiCode } = new Function("key", `${blk};return{pmiParse,pmiPlan,pmiFreq,pmiDue,pmiCode}`)(key);

// two sheets, one per month of the bimonthly cycle; headings on 3 rows; make and name columns swapped as in the sheet
const head = [["ZOOM TECHNOLOGY", "", "", "PM  SHEDUEL CUM RECORD OF CRITICAL & KEY MACHINE "], ["ENGINEERING"],
  ["SL NO", "DEPARTMENT", "LOCATION", "", "MACHINE MAKE", "", "MACHINE CATERGERY CR ,KY (CR-CRITICAL MACHINE, KY KEY MACHINE)", "PM FREQUENCY", "PM SHEDULED"],
  ["", "", "", "MACHINE NO", "", "MACHINE NAME "], ["", "", "", "MC NO", "", "MACHINE NAME ", "", "", "WEEK PLANNING"]];
const s1 = head.concat([
  ["", "", "", "MLG/01", "CONVERTION MILLING ", "M1TR", "CR", "BI", "1ST"],
  ["", "BENCH", "", "RD/01", "RADIAL DRILLING ", "CORMAX", "CR", "BI", "2ND"],
  ["", "", "", "VMC /02", "VERTICAK MACHINE CENTER", "BFW VIRAT 1520", "CR", "BI", "2ND"],
  ["", "", "", "VMC/07", "VERTICAK MACHINE CENTER", "BFW BMV PRO 1", "CR", "BI", "3RD"],
  ["", "ENS", "", "SC/01", "SCREW COMPRESSOR", "NEXCERA", "CR", "M", "1ST"],
  ["", "", "  PM  BIMONTHLY/ANNUALY"]]);
const s2 = head.slice(0, 4).concat([["", "", "", "", "", "MACHINE NAME ", "", "", "WEEK PLANNING"],
  ["", "BENCH", "", "RD/01", "RADIAL DRILLING ", "", "CR", "BI", "2ND"],
  ["", "", "", "SG/02", "SURFACE GRINDING ", "OKAMOTO PSG155", "CR", "BI", "1ST"],
  ["", "ENS", "", "SC/01", "SCREW COMPRESSOR", "NEXCERA", "CR", "M", "1ST"],
  ["", "", "", "", "", "", "", "", "", "", "", "", 2]]);
const P = pmiParse([{ sn: "1STM", rows: s1 }, { sn: "2NDM", rows: s2 }]);
assert.deepEqual(P.sheets.map((s) => s.sn), ["1STM", "2NDM"]);
assert.equal(P.recs.length, 8, "the MC NO heading row, the legend row and the stray number are not machines");
const [mlg, rd1, vmc2, vmc7, sc, rd1b, sg2, sc2] = P.recs;
assert.deepEqual([mlg.code, mlg.desc, mlg.freq, mlg.week, mlg.mo, mlg.row], ["MLG/01", "CONVERTION MILLING M1TR", { every: 2, unit: "month" }, 1, 0, 6]);
assert.deepEqual([vmc2.code, vmc2.week], ["VMC /02", 2]);
assert.deepEqual(sc.freq, { every: 1, unit: "month" });
assert.deepEqual([sg2.mo, sg2.week], [1, 1], "2NDM = month 2 of the cycle");

assert.deepEqual(pmiFreq("BIMONTHLY"), { every: 2, unit: "month" });
assert.deepEqual(pmiFreq("Every 2 months"), { every: 2, unit: "month" });
assert.deepEqual(pmiFreq("Q"), { every: 3, unit: "month" });
assert.deepEqual(pmiFreq("Yearly"), { every: 1, unit: "year" });
assert.deepEqual(pmiFreq("ANNUALY"), { every: 1, unit: "year" });
assert.deepEqual(pmiFreq("Weekly"), { every: 1, unit: "week" });
assert.equal(pmiFreq("xyz"), null);
assert.equal(pmiCode("VMC /02"), pmiCode("VMC/2"));
assert.equal(pmiDue({ mo: 1, week: 3 }, "2027-01"), "2027-02-15");
assert.equal(pmiDue({ mo: 0, week: 4 }, "2026-12"), "2026-12-22");
assert.equal(pmiDue({ date: "2027-03-05", mo: 0, week: 1 }, "2027-01"), "2027-03-05");

// Plant 1 and Plant 2 both have VMC/02: only the chosen plant's machine is used
const macs = [
  { id: "a", code: "VMC/02", plant: "P1", make: "HAAS" },
  { id: "b", code: "VMC/02", plant: "P2", make: "BFW", model: "DMC-1520" },
  { id: "c", code: "VMC/07", plant: "P2", make: "MACPOWER", model: "V-645" },
  { id: "d", code: "RD/01", plant: "P2", make: "CORMAX" },
  { id: "e", code: "SG/02", plant: "P2", make: "OKAMOTO" },
  { id: "f", code: "UTL/01", plant: "P2", make: "NXSERA" },
  { id: "g", code: "VTM/01", plant: "P2", make: "M1TR", src: { code: "MLG/01" } },
  { id: "h", code: "RD/02", plant: "P2", make: "KITCHEN WALKER" }];
const pms = [{ id: "x", mac: "e", task: "Preventive maintenance (PM) as per checklist", every: 2, unit: "month" }];
let R = pmiPlan(P.recs, macs, pms, { plant: "P2", start: "2027-01" });
const by = (i) => R[i];
assert.equal(by(0).mac.id, "g", "an old Asset ID kept from the machine list upload matches");
assert.equal(by(0).act, "new"); assert.equal(by(0).due, "2027-01-01");
assert.equal(by(2).mac.id, "b", "Plant 2's VMC/02, not Plant 1's"); assert.equal(by(2).check, "");
assert.match(by(3).check, /MACPOWER/, "VMC/07 is BFW in the sheet but MACPOWER in the master");
assert.equal(by(4).act, "none", "SC/01 is not in the master"); assert.equal(by(4).mac, null);
assert.equal(by(5).act, "twice", "RD/01 in both sheets"); assert.equal(by(5).first.sn, "1STM");
assert.equal(by(6).act, "same", "SG/02 already has this PM task"); assert.equal(by(6).due, "2027-02-01");
// picking a machine by hand: SC/01 -> UTL/01, second RD/01 -> RD/02, skip VMC/07
R = pmiPlan(P.recs, macs, pms, { plant: "P2", start: "2027-01", pick: { 4: "f", 5: "h", 3: "" } });
assert.deepEqual(R.map((x) => x.act), ["new", "new", "new", "skip", "new", "new", "same", "twice"]);
assert.equal(R[4].every, 1); assert.equal(R[4].unit, "month"); assert.equal(R[5].due, "2027-02-08");
assert.equal(R[7].act, "twice", "SC/01 monthly is in both sheets: added once");
// plant 1 chosen: only VMC/02 of Plant 1 matches
R = pmiPlan(P.recs, macs, pms, { plant: "P1", start: "2027-01" });
assert.deepEqual(R.filter((x) => x.mac).map((x) => x.mac.id), ["a"]);

// a tidied file: one sheet with Plant, Asset ID, Task, How often, PM month, Week columns
const T = pmiParse([{ sn: "PM SCHEDULE", rows: [["PLANT", "ASSET ID", "MACHINE", "MAKE", "TASK", "HOW OFTEN", "PM MONTH", "WEEK", "IN PM SHEET AS", "REMARK"],
  ["Plant 2 - Jadhavwadi", "VTM/01", "VERTICAL TURRET MILLING MACHINE", "M1TR", "", "Every 2 months", 1, 1, "MLG/01", ""],
  ["Plant 2 - Jadhavwadi", "RD/02", "RADIAL DRILLING MACHINE", "KITCHEN WALKER", "Oil level check", "Every 2 months", 2, 2, "RD/01 (2NDM)", ""]] }]);
assert.equal(T.recs.length, 2);
assert.deepEqual([T.recs[1].code, T.recs[1].mo, T.recs[1].week, T.recs[1].task, T.recs[1].plant, T.recs[1].desc], ["RD/02", 1, 2, "Oil level check", "Plant 2 - Jadhavwadi", "RADIAL DRILLING MACHINE KITCHEN WALKER"]);
console.log("pmimport: all checks passed");
// a notes sheet whose sentences mention "Asset ID" is not read as a schedule
const N = pmiParse([{ sn: "HOW TO READ", rows: [["PM MONTH 1 = sheet 1STM"], ["Yellow rows: please check the Asset ID or make before uploading."], ["After a PM is marked Done, the next one is due 2 months later."]] }]);
assert.equal(N.recs.length, 0); assert.equal(N.sheets.length, 0);
console.log("pmimport: notes sheet ignored");
