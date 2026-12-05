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
assert.ok(app.includes('const empColsAll=()=>EMP_COLS.filter(c=>!c[6]||empSalOk());'));
["dept", "desig", "plant", "etype", "grp", "miss"].forEach((k) => assert.ok(app.includes(`data-empfl="${k}"`), k));
assert.ok(app.includes('id="btn-emp-cols"') && app.includes('id="btn-emp-fx"'));
console.log("emplist ok");
