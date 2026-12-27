// node test/plogleft.test.mjs : production log lines go to the working record, not an old "Left" record of the same name
// (owner 2026-12-27: Maruti Bhosale rejoined as code 332; his lines were saved on his Left record E011, so his MY ZT payout estimate stayed empty)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const i = app.indexOf("function plogNames("), j = app.indexOf("\n", app.indexOf("const plogWho=", i) + 1);
const src = app.slice(i, app.indexOf("\n", j + 1));
const key = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const emps = [
  { id: "old", name: "Maruti Bhosale", plant: "P1", status: "Left", dol: "2026-09-09" },
  { id: "old2", name: "Maruti Bhosale", plant: "P1", status: "Left", dol: "2026-09-09" },
  { id: "new", name: "Maruti Bhosale", plant: "P1", status: "Active" },
  { id: "gone", name: "Aman Patil", plant: "P1", status: "Left", dol: "2026-07-15" },
];
const { plogNames, plogWho } = new Function("emps", "key", `${src};return{plogNames,plogWho}`)(emps, key);
assert.equal(plogNames("P1").get(key("Maruti Bhosale")), "new", "a name goes to the working record first");
assert.equal(plogNames("P1").get(key("Aman Patil")), "gone", "a Left record still gets a name no working record has");
const who = plogWho("P1");
assert.equal(who({ op: "old", opn: "Maruti Bhosale" }, { date: "2026-12-26" }), "new", "line saved on the Left record after he left -> working record");
assert.equal(who({ op: "old", opn: "Maruti Bhosale" }, { date: "2026-09-08" }), "old", "a line from before he left stays on the old record");
assert.equal(who({ opn: "Maruti Bhosale" }, { date: "2026-12-26" }), "new", "no saved id: by name, working record");
assert.equal(who({ op: "gone", opn: "Aman Patil" }, { date: "2026-12-01" }), "gone", "no working record of that name: stays as saved");
console.log("plogleft ok");
