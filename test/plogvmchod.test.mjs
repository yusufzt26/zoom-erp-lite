// node test/plogvmchod.test.mjs : VMC HOD sees no Gundrill production tab and no Import from the Google Sheet on the Daily production log
// (owner 2027-01-01 "for vmc hod ... REMOVE GUN DRILLING BUTTON AND REMOVE IMPORT FROM GOOGLE SHEET")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const i = app.indexOf("const plogVmcHod="), src = app.slice(i, app.indexOf("\n", app.indexOf("const plogKinds=", i)));
const run = (hod) => new Function("hodOfAny", "plogSeeK", "pgmOnly", `${src};return{plogVmcHod,plogKinds}`)(
  (re) => hod.some((d) => re.test(d)), () => true, () => false);
let f = run(["VMC"]);
assert.ok(f.plogVmcHod());
assert.deepEqual(f.plogKinds("P2"), ["vmc", "cam"], "VMC HOD: no gundrill tab");
f = run(["GUN DRILLING"]);
assert.deepEqual(f.plogKinds("P2"), ["vmc", "cam", "gd"], "others keep all three");
assert.deepEqual(f.plogKinds("P1"), ["gd"]);
f = run([]);
assert.ok(!f.plogVmcHod());
assert.match(app, /\$\("#btn-plog-imp"\)\.hidden=plogVmcHod\(\)\|\|/, "Import button hidden for VMC HOD");
console.log("plogvmchod ok");
