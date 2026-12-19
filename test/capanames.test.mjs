// node test/capanames.test.mjs : CAPA "What went wrong" warns when a typed name is not an employee of the CAPA's plant (owner 2026-12-19, CAPA-347/348 "Operator: Swapnil Suryawanshi")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const a = app.indexOf("const CAPA_NSTOP"), b = app.indexOf("function capaNameWarnHtml");
assert.ok(a > 0 && b > a);
const key = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const emps = [{ name: "Sandip Suryawanshi", plant: "P2" }, { name: "Pradnyaprabha Suryavanshi", plant: "P2" }, { name: "Hemant Gaikwad", plant: "P2" },
  { name: "Vishwas Patil", plant: "P2" }, { name: "Rahul More", plant: "P1" }, { name: "Swapnil Old", plant: "P2", status: "Left" }];
const capaPlEmps = (pl) => emps.filter((e) => (e.status || "Active") !== "Left" && (e.plant || "P1") === pl);
const IDX = {}, idx = (n, arr, f) => IDX[n] || (IDX[n] = f(arr));
const check = new Function("key", "idx", "emps", "capaPlEmps", "plantName", `${app.slice(a, b)};return capaNameCheck`)(key, idx, emps, capaPlEmps, (p) => (p === "P1" ? "Plant 1" : "Plant 2"));
const t = (s, pl = "P2") => check(s, pl).map((x) => [x.typed, x.sugg.join("/"), x.why]);
assert.deepEqual(t("Boring bar damaged on Takumi Machine. Operator: Swapnil Suryawanshi."), [["Swapnil Suryawanshi", "Sandip Suryawanshi", ""]]);
assert.deepEqual(t("Guide Pin Hole diameter increased on Takumi Machine Operator: Swapnil Suryawanshi.."), [["Swapnil Suryawanshi", "Sandip Suryawanshi", ""]]);
assert.deepEqual(t("Operator: Sandip Suryawanshi. Checked by Hemant Gaikwad"), [], "right names: no warning");
assert.deepEqual(t("sandip b. suryawanshi made an error"), [], "lower case and middle initial");
assert.deepEqual(t("One hole dia .40H7 mm found undersize on Core Plate, D'Andrea Boring Bar"), [], "no names, no warning");
assert.deepEqual(t("Sandip did wrong setting"), [], "first name alone is fine");
assert.deepEqual(t("operator - rahul more"), [["rahul more", "", "works in Plant 1"]], "other plant");
assert.deepEqual(t("Operator: Ramesh Kale"), [["Ramesh Kale", "", ""]], "unknown name after Operator:");
assert.deepEqual(t("Hemant Patil checked it"), [["Hemant Patil", "Vishwas Patil/Hemant Gaikwad", ""]]);
assert.deepEqual(t(""), []);
// the form shows it under the box, checks again on save, and a second press saves as typed (warning only)
assert.ok(app.includes('<div id="cp-probw"') && app.includes("if(capaNameOk&&!capaNameOk())return") && app.includes("press again to save as typed"));
assert.ok(app.includes('idx("emps:capanm:"'), "employee names looked up through an index");
console.log("capanames ok");
