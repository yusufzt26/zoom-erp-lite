// node test/jwinvwork.test.mjs : Plant 1 job work invoice shows the work content, without rates (owner 2027-01-01:
// "for plant 1 , job work invoice should display work content also , without rates")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const fn = app.match(/function jwInvWork\([^\n]*/)[0];
const JWP_W = new Function(app.match(/const JWP_W=[^\n]*?\];/)[0] + ";return JWP_W")();
const jwpWTxt = new Function("JWP_W", app.match(/const jwpWTxt=[^\n]*/)[0] + ";return jwpWTxt")(JWP_W);
const jwInvWork = new Function("JWP_PL", "jwpWTxt", "jwpWork", fn + ";return jwInvWork")("P1", jwpWTxt, r => r.jp.w || null);
const w = { s: 1813, c: 2, t: 4 };
const t = jwInvWork({ plant: "P1" }, { jp: { w, rt: { s: 1.8 } } }, 0);
assert.match(t, /^\nPer piece: .*1813 mm.*2 Nos.*4 Nos/);
assert.doesNotMatch(t, /₹|Rs|rate|1\.8/i, "no rate on the invoice text");
assert.equal(jwInvWork({ plant: "P2" }, { jp: { w } }, 0), "", "Plant 2 unchanged");
assert.equal(jwInvWork({ plant: "P1" }, {}, 0), "", "no work content, nothing added");
assert.match(jwInvWork({ plant: "P1" }, { jp: { w, sm: "D2" } }, 0), /\nSpecial material: D2$/);
// every way of making the invoice adds it: plan window, Job work desk, inward list, invoice form (From inward / add balance)
const inv = app.slice(app.indexOf("function invFromJW("), app.indexOf("function invJwBalance("));
assert.match(inv, /on \$\{l\.desc\}\$\{jwInvWork\(c,l,i\)\}`/);
assert.doesNotMatch(inv, /o&&o\.work/, "not only from the plan window any more");
const bal = app.slice(app.indexOf("function invJwBalance("), app.indexOf("function invJwBalance(") + 1500);
assert.match(bal, /on \$\{l\.desc\}\$\{jwInvWork\(c,l,i\)\}`/);
console.log("ok");
