// 📌 Give today (owner 2026-12-27: Tool Room HOD put ZT2407 bench work planned 3 Jan at priority 4-11 for SANDIP SONWANE, the shop PC showed none)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stepWait } from "../netlify/ess.mjs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
// the HOD board button sets / takes back s.gt; the planned dates are not touched
const gt = app.slice(app.indexOf("function pplHodGt("), app.indexOf("function pplHodEdit("));
assert.match(gt, /s\.gt=\{d:today\(\),at:new Date\(\)\.toISOString\(\),by:me\.name\}/);
assert.ok(!/s\.(ps|pe|pri)=/.test(gt), "no date or priority change");
assert.match(app, /data-hodgt="\$\{id\}"/);
assert.match(app, /const gt=t\.closest\("\[data-hodgt\]"\)/);
// a given step stays in Department work (and in its priority list) whatever its date
assert.equal((app.match(/if\(!s\.opDone&&!s\.gt&&!\(s\.pe&&s\.pe<t\)&&!\(s\.ps&&s\.ps<=lim\)\)return/g) || []).length, 2);
// bench work: gun drilling done -> VMC finishing and its Finishing programming are not waited for (ZT2407 TOP PLATE)
const S = [{ id: "1", g: "op", plate: "TOP", op: "Finishing programming" }, { id: "2", g: "op", plate: "TOP", op: "VMC finishing" }, { id: "3", g: "op", plate: "TOP", op: "Gun drilling", done: "2026-12-26" }, { id: "4", g: "op", plate: "TOP", op: "Bench work" }];
assert.equal(stepWait(S, S[3]), "");
S[2].done = ""; assert.equal(stepWait(S, S[3]), "Finishing programming", "nothing done yet: still waits");
console.log("givetoday ok");
