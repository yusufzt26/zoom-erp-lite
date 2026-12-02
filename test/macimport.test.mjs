// node test/macimport.test.mjs : Maintenance > Machine master upload of the maintenance team's MACHINE ASSET LIST as it is,
// and re-uploading it without undoing changes made in the app
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const blk = app.slice(app.indexOf("const MACI_FIELDS="), app.indexOf("/* MACI_END */"));
const itg = app.slice(app.indexOf("function itGuess("), app.indexOf("function itParse("));
const key = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
let n = 0;
const { maciParse, maciMerge, maciInst, maciCrit, maciType } = new Function("key", "itId",
  `const itNorm=s=>String(s??"").toLowerCase().replace(/[^a-z0-9]+/g,"");const IT_FIELDS=[];${itg}${blk};return{maciParse,maciMerge,maciInst,maciCrit,maciType}`)(key, () => "id" + ++n);

// the sheet as the maintenance team keeps it: empty first row, headings with their own spellings, "SL NO" row count first
const H = ["SL NO", "ASSET ID", "ASSET MAKE", "ASSET /EQUIPMENT NAMES", "MODEL", "SL NO MACHIN MAKE ", "L0CATION", "DEPARMENT", "INSTALATION DATE",
  "CRITICALITY(CRITICAL/KEY/ GENERAL)", "WIDTH", "LENGTH", "CAPACITY", "TRAVALING ", "ELECTRICAL RATING(Kw/kva)", "ASSET CONDITION", "PM FREQUENCY", "OPERATIONAL STATUS", "REMARK"];
const row = (...a) => a.concat(Array(19 - a.length).fill(""));
const rows = [[], H,
  row(1, "VTM/01", "M1TR", "VERTICAL TURRET MILLING MACHINE", "4KS", "RO 1040", "MLG", "BENCH", "20.07.2004", "KEY", 254, 1270, "", "", "", "VERY GOOD", "BIMONTHLY", "RUNNING"),
  row(6, "SG/03", "FREE PORT", "SURFACE GRINDER", "SGS1512 AHD", 211952, "SG", "SG", 2008, "CR", "", "", "", "", "", "VERY GOOD", "BIMONTHLY", "RUNNING"),
  row(10, "SG/07", "OKAMOTO", "", "", "", "SG", "SG", "", "CR"),
  row(18, "VMC/01", "BFW", "VMC", " BMV 65+", 65214, "VMC", "VMC", 2018, "CR", 1700, 650, "15000KG"),
  row(27, "VMC/10", "MAKINO", "VMC", "PS105", "", "VMC", "VMC", 2026, "CR"),
  row(29, "VMC/10", "ACCURATE", "CMM", "CNC", 1329, "CMM", "QA", 2021, "CR"),
  row(32, "", "", "DEBERING MC", "", "", "BENCH", "BENCH", "", "CR"),
  row(35, "BG/01", "FUSION STAR", "BENCH GRINDER", "", "36721E", "MLG", "ENS", 2021, "GENARAL"),
  row(41)];
const P = maciParse([{ sn: "MC HISTORY CARD", rows: [["M"]] }, { sn: "ASSET LIST", rows }]);
assert.equal(P.sn, "ASSET LIST"); assert.equal(P.hr, 1);
assert.equal(P.map.code, 1); assert.equal(P.map.name, 3); assert.equal(P.map.make, 2); assert.equal(P.map.serial, 5, "SL NO MACHIN MAKE is the serial, not the row count");
assert.equal(P.map.loc, 6); assert.equal(P.map.dept, 7); assert.equal(P.map.inst, 8); assert.equal(P.map.crit, 9); assert.equal(P.map.travel, 13); assert.equal(P.map.power, 14); assert.equal(P.map.status, 17); assert.equal(P.map.note, 18);
assert.equal(P.recs.length, 8, "the empty last row (only a SL NO) is left out");
const [vtm, sg3, sg7, vmc1, , cmm, deb, bg] = P.recs;
assert.deepEqual([vtm.code, vtm.name, vtm.make, vtm.model, vtm.serial, vtm.loc, vtm.dept, vtm.inst, vtm.crit, vtm.width, vtm.length, vtm.cond, vtm.pmf, vtm.status, vtm.type],
  ["VTM/01", "VERTICAL TURRET MILLING MACHINE", "M1TR", "4KS", "RO 1040", "MLG", "BENCH", "20-07-2004", "Key", "254", "1270", "VERY GOOD", "BIMONTHLY", "Working", "Milling"]);
assert.equal(sg3.inst, "2008"); assert.equal(sg3.serial, "211952"); assert.equal(sg3.crit, "Critical"); assert.equal(sg3.type, "Surface grinder");
assert.equal(sg7.name, "OKAMOTO", "no name: the make is used");
assert.equal(vmc1.model, "BMV 65+"); assert.equal(vmc1.cap, "15000KG"); assert.equal(vmc1.type, "VMC");
assert.equal(cmm.type, "Measuring / QC instrument"); assert.equal(deb.code, ""); assert.equal(deb.type, "Deburring"); assert.equal(bg.crit, "General"); assert.equal(bg.type, "Bench grinder");
assert.deepEqual(P.dups, [{ code: "VMC/10", names: ["VMC", "CMM"] }]);
assert.equal(maciInst(new Date(2021, 2, 5)), "05-03-2021"); assert.equal(maciInst("2019-11-02"), "02-11-2019"); assert.equal(maciCrit("cr"), "Critical"); assert.equal(maciType("UPS120KVA"), "Electrical (UPS, stabiliser, transformer)");

// first upload: one machine typed in the app earlier with the same Asset ID is matched, not doubled; its own name is kept
const macs = [{ id: "a1", code: "VMC/01", name: "VMC 1 BFW", plant: "P2", loc: "", incharge: "Raju", status: "Working" }];
let k = 0; const next = () => "M0" + ++k;
let R = maciMerge(macs, P.recs, { apply: true, plant: "P2", who: "Owner", at: "t1", fname: "MACHINE ASSET LIST.xlsx", nextNo: next, deptFix: (d) => (d === "QA" ? "Quality" : d) });
assert.equal(macs.length, 8, "7 new + the one already there");
assert.deepEqual(R.map((x) => x.act), ["new", "new", "new", "upd", "new", "new", "new", "new"]);
const m1 = macs[0]; assert.equal(m1.name, "VMC 1 BFW"); assert.equal(m1.loc, "VMC"); assert.equal(m1.make, "BFW"); assert.equal(m1.incharge, "Raju"); assert.deepEqual(R[3].kept, ["name"]);
const two = macs.filter((m) => m.code === "VMC/10"); assert.equal(two.length, 2, "both machines with the same Asset ID come in");
const d = macs.find((m) => m.name === "DEBERING MC"); assert.equal(d.code, "M01"); assert.equal(d.plant, "P2");
assert.equal(macs.find((m) => m.name === "CMM").dept, "Quality", "department spelled as in the Department master");

// changes in the app: these must survive the next upload
const sg = macs.find((m) => m.code === "SG/03"); sg.loc = "SG bay 2"; sg.crit = "Key"; sg.incharge = "Suresh";
const c = macs.find((m) => m.name === "CMM"); c.code = "CMM/01";
d.code = "DB/01";
// the file changes too: SG/03 condition, a new compressor
const rows2 = rows.map((r) => r.slice()); rows2[3][15] = "GOOD"; rows2[3][6] = "SG"; rows2.push(row(30, "UTL/01", "NXSERA", "SCREW AIR COMPRESSOR", "DBVX-30"));
const P2 = maciParse([{ sn: "ASSET LIST", rows: rows2 }]);
R = maciMerge(macs, P2.recs, { apply: true, plant: "P2", who: "Raju", at: "t2", nextNo: next, deptFix: (x) => (x === "QA" ? "Quality" : x) });
assert.equal(macs.length, 9, "only the compressor is new; nothing doubled, nothing deleted");
assert.equal(sg.loc, "SG bay 2"); assert.equal(sg.crit, "Key"); assert.equal(sg.incharge, "Suresh"); assert.equal(sg.cond, "GOOD", "a change in the file still comes in");
assert.deepEqual(R[1].ch, ["cond"]); assert.deepEqual(R[1].kept.sort(), ["crit", "loc"]);
assert.equal(c.code, "CMM/01", "renamed Asset ID kept, matched by what the file said"); assert.equal(macs.filter((m) => m.code === "VMC/10").length, 1);
assert.equal(d.code, "DB/01");
assert.equal(R.filter((x) => x.act === "new").length, 1); assert.equal(R.at(-1).m.code, "UTL/01"); assert.equal(R.at(-1).m.type, "Compressor");
// a third upload of the same file changes nothing
R = maciMerge(macs, P2.recs, { apply: true, plant: "P2", nextNo: next, deptFix: (x) => (x === "QA" ? "Quality" : x) });
assert.ok(R.every((x) => x.act === "same")); assert.equal(macs.length, 9);
// without the edit right (only add), existing machines are not changed
const L2 = [{ id: "z", code: "SG/03", name: "SURFACE GRINDER", plant: "P2" }];
R = maciMerge(L2, P.recs.slice(1, 2), { apply: true, plant: "P2", canUpd: false });
assert.equal(R[0].act, "same"); assert.equal(L2[0].make, undefined);

// Plant 1 and Plant 2 both number machines VMC/01, SG/03 ...: the Plant 2 list must not touch Plant 1 machines
const both = [{ id: "p1a", code: "VMC/01", name: "VMC", plant: "P1", make: "HAAS", src: { code: "VMC/01", name: "VMC", make: "HAAS" } },
  { id: "p1b", code: "SG/03", name: "SURFACE GRINDER", plant: "P1" }];
R = maciMerge(both, P.recs, { apply: true, plant: "P2", nextNo: next });
assert.ok(R.every((x) => x.act === "new"), "every Plant 2 row is new, none matched with Plant 1");
assert.equal(both.length, 10); assert.equal(both[0].make, "HAAS", "Plant 1 VMC/01 untouched"); assert.equal(both[1].make, undefined);
assert.ok(both.slice(2).every((m) => m.plant === "P2"));
// a Plant column in the file wins over the picked plant
R = maciMerge([], [Object.assign({}, P.recs[0], { plant: "P1" })], { plant: "P2", nextNo: next });
assert.equal(R[0].m.plant, "P1");

// the Plant 2 list uploaded into Plant 1 by mistake: uploading it again for Plant 2 offers to move those machines, keeping their history
const wrong = [];
maciMerge(wrong, P.recs, { apply: true, plant: "P1", nextNo: next, deptFix: (x) => x });
const ids = wrong.map((m) => m.id); wrong[0].loc = "Bay 1";
R = maciMerge(wrong, P.recs, { plant: "P2", nextNo: next });
assert.ok(R.every((x) => x.act === "new" && x.elsewhere === "P1"), "not moved unless asked; preview says they are in Plant 1");
assert.ok(wrong.every((m) => m.plant === "P1"), "preview changes nothing");
R = maciMerge(wrong, P.recs, { apply: true, plant: "P2", move: true, nextNo: next, deptFix: (x) => x });
assert.ok(R.every((x) => x.act === "move" && x.from === "P1")); assert.equal(wrong.length, 8, "moved, not doubled");
assert.ok(wrong.every((m) => m.plant === "P2")); assert.deepEqual(wrong.map((m) => m.id), ids, "same machines (breakdowns stay linked)");
assert.equal(wrong[0].loc, "Bay 1", "app edits kept on move");
R = maciMerge(wrong, P.recs, { apply: true, plant: "P2", move: true, nextNo: next, deptFix: (x) => x });
assert.ok(R.every((x) => x.act === "same"));
// the tidied list (new Asset IDs for duplicates, spelling fixed, Plant column) still finds the machines put into Plant 1 by mistake
const w3 = []; maciMerge(w3, P.recs, { apply: true, plant: "P1", nextNo: () => "M01" });
const T = P.recs.map((r) => Object.assign({}, r, { plant: "P2" }));
T[5] = Object.assign({}, T[5], { code: "CMM/01" }); T[6] = Object.assign({}, T[6], { code: "DBR/01", name: "DEBURRING MACHINE" });
T[2] = Object.assign({}, T[2], { name: "SURFACE GRINDER", type: "Surface grinder" });
R = maciMerge(w3, T, { apply: true, plant: "P1", move: true, nextNo: next });
assert.deepEqual(R.map((x) => x.act), Array(8).fill("move")); assert.equal(w3.length, 8); assert.ok(w3.every((m) => m.plant === "P2"));
assert.equal(w3.find((m) => m.name === "CMM").code, "CMM/01"); assert.equal(w3.find((m) => m.type === "Deburring").code, "DBR/01", "auto M-number replaced by the new Asset ID");
// without the edit right nothing is moved
const w2 = []; maciMerge(w2, P.recs.slice(0, 1), { apply: true, plant: "P1", nextNo: next });
R = maciMerge(w2, P.recs.slice(0, 1), { apply: true, plant: "P2", move: true, canUpd: false, nextNo: next });
assert.equal(R[0].act, "new"); assert.equal(w2[0].plant, "P1");

// app wiring: upload button for Admin / maintenance, form keeps every field editable, duplicate Asset IDs still save
assert.ok(app.includes('$("#btn-mac-imp").hidden=!has("mnt.create")&&!has("mnt.edit")'));
assert.ok(app.includes('<b>This list is for</b><select id="maci-plant">'), "plant picked for every upload, not only when there are new machines");
assert.ok(app.includes('move:!!maciPv.move'));
assert.ok(app.includes('if((!m.id||key(o.code)!==key(m.code||""))&&macs.some('));
["crit", "width", "length", "cap", "travel", "power", "cond", "pmf"].forEach((f) => assert.ok(app.includes(`["${f}",`), f));
console.log("macimport ok");
