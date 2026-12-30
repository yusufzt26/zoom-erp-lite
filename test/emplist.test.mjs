// node test/emplist.test.mjs : Employee master list columns, masking, missing details and filters (owner 2026-12-05)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const src = app.slice(app.indexOf("const empMask="), app.indexOf("const empNarrow="));
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const env = { esc, dmy: (d) => (d ? d.split("-").reverse().join("/") : ""), today: () => "2026-12-05", empPic: () => "", plantName: () => "Talwade", empHod: (e) => e.rep || "",
  shGroups: () => [{ id: "g1", name: "VMC A" }], essL: null, essChip: () => "", essSt: () => "", salFor: () => null, salRec: () => null, has: () => true, PBY: [["", "Weightage"]] };
const { empMask, empYrs, empMissOf, EMP_COLS } = new Function(...Object.keys(env), `${src};return{empMask,empYrs,empMissOf,EMP_COLS}`)(...Object.values(env));
assert.equal(empMask("1234 5678 9012"), "••••9012");
assert.equal(empMask("ABCPS1234K"), "••••234K");
assert.equal(empMask(""), "");
assert.equal(empYrs("2024-03-18", "2026-12-05"), "2 yrs 8 mo");
assert.equal(empYrs("2026-10-01", "2026-12-05"), "2 mo");
assert.deepEqual(empMissOf({ mobile: "", bank: "1", ifsc: "", pan: "X", aadhaar: "1", uan: "1", doj: "2026-01-01" }), ["Mobile", "Bank / IFSC"]);
// full Aadhaar / PAN / bank never drawn in the list
const e = { code: "E1", name: "A", pan: "ABCPS1234K", aadhaar: "123412341234", bank: "50100012345678" };
const html = EMP_COLS.map((c) => c[2](e)).join("|");
assert.ok(!html.includes("123412341234") && !html.includes("ABCPS1234K") && !html.includes("50100012345678"));
assert.ok(["pan", "aadhaar", "bank"].every((k) => EMP_COLS.find((c) => c[0] === k)[3] === null), "masked columns are not sort keys");
// salary columns only for salary rights; filters and column chooser are on the page
assert.ok(EMP_COLS.filter((c) => c[6]).map((c) => c[0]).join() === "salt,pfesi");
assert.ok(app.includes('const empColsAll=()=>EMP_COLS.filter(c=>(!c[6]||empSalOk())&&(c[0]!=="pay"||empPoutEd()));'));
["dept", "desig", "plant", "etype", "grp", "miss"].forEach((k) => assert.ok(app.includes(`data-empfl="${k}"`), k));
assert.ok(app.includes('id="btn-emp-cols"') && app.includes('id="btn-emp-fx"'));
console.log("emplist ok");

// Full-details Excel (HR, Director, Admin): numbers in full, import headings first, and the file uploads back unchanged
{
  assert.ok(app.includes('const empXlOk=()=>isRole("Admin","Director")||has("emp.edit");'));
  assert.ok(app.includes('$("#btn-emp-xl").hidden=!empXlOk();'));
  const cut = (a, b) => app.slice(app.indexOf(a), app.indexOf(b));
  const obDate = (v) => { const m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(String(v)); return m ? `${m[3]}-${m[2]}-${m[1]}` : ""; }; // the export writes dd/mm/yyyy (same as the template)
  const itNorm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  const itGuess = new Function("itNorm", "IT_FIELDS", `${app.slice(app.indexOf("function itGuess("), app.indexOf("function itParse("))};return itGuess`)(itNorm, []);
  const key2 = (x) => String(x || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
  const plants = () => [{ id: "P1", name: "Plant 1 - Talwade", short: "Talwade" }, { id: "P2", name: "Plant 2 - Jadhavwadi", short: "Jadhavwadi" }];
  const TYPES = ["Permanent", "Probation", "Contract", "Trainee / apprentice", "Casual"];
  const PBY = [["", "Weightage"], ["prod", "Production log (operator)"], ["vmc", "VMC machine hours"], ["cam", "CAM programming hours"]];
  const pbyOf = new Function("PBY", `${app.slice(app.indexOf("const pbyOf="), app.indexOf("const EMP_TYPES="))};return pbyOf`)(PBY);
  const ei = cut("const EMPI_FIELDS=", "async function empImport(");
  const { empParse, EMPI_FIELDS, EMPI_ALL } = new Function("key", "obDate", "plants", "defPlant", "EMP_TYPES", "pbyOf", `${ei};return{empParse,EMPI_FIELDS,EMPI_ALL}`)(key2, obDate, plants, () => "P1", TYPES, pbyOf);
  const xs = cut("const empXlOk=", "async function empXlDown(");
  const empXlRows = new Function("EMPI_FIELDS", "today", "empSalOk", "dmy", "plantName", "PBY", "empHod", "empGrp", "empYrs", "empMissOf", "essL", "essSt", "salFor", "salRec", "isRole", "has", `${xs};return empXlRows`)(
    EMPI_FIELDS, () => "2026-12-05", () => false, (d) => (d ? d.split("-").reverse().join("/") : ""), (id) => ({ P1: "Talwade", P2: "Jadhavwadi" })[id], PBY, (e) => e.rep || "", () => "", () => "", () => [], {}, () => "none", () => null, () => null, () => true, () => true);
  const E = { id: "x1", code: "E021", name: "Test Person", father: "Father Name", dept: "VMC", desig: "VMC operator", plant: "P2", etype: "Contract", doj: "2024-03-18", dob: "1999-01-31", gender: "Female", mobile: "9800000044", email: "t@example.com", addr: "Pune", emerg: "Mother 9800000000", pan: "ABCPS1234K", aadhaar: "012312341234", uan: "100200300403", esic: "3100456789", bank: "00112233445566", ifsc: "ICIC0000111", status: "Left", dol: "2026-09-30", pw: "1.5", pby: "vmc", psup: "1", note: "Sample", rep: "Vikram Rao", bio: "77" };
  const [row] = empXlRows([E]);
  assert.equal(row["Aadhaar No"], "012312341234", "full Aadhaar with leading zero");
  assert.equal(row["Bank account No"], "00112233445566");
  assert.equal(row["Reports to (HOD) as set"], "Vikram Rao");
  const H = Object.keys(row), rows = [H, H.map((h) => row[h])];
  const map = itGuess(H, EMPI_ALL);
  EMPI_FIELDS.forEach(([k, l]) => assert.equal(map[k], H.indexOf(l), `heading ${l} is read back as ${k}`));
  const R = empParse(rows, 0, map, new Set(), []);
  assert.equal(R.recs.length, 1);
  const back = R.recs[0];
  ["code", "name", "father", "dept", "desig", "plant", "etype", "doj", "dob", "gender", "mobile", "email", "addr", "emerg", "pan", "aadhaar", "uan", "esic", "bank", "ifsc", "status", "dol", "pw", "pby", "psup", "note"]
    .forEach((k) => assert.equal(String(back[k] ?? ""), String(E[k]), `${k} round trip`));
}
console.log("emplist excel ok");
