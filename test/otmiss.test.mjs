// node test/otmiss.test.mjs : overtime when the employee forgot to punch out (owner 2026-12-12): HR types the time the HOD confirms on Overtime check
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../public/hr-calc.js";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes("const OT_MISS=/^No (out|in) punch(:|$)|^No punch on this day$/;"), "rows with a missing punch are found");
assert.ok(app.includes('${mine&&OT_MISS.test(c.why||"")?otMissBox(a,c):""}'), "missing-punch box in the row, only for who may fix it");
assert.ok(app.includes('data-otmiss="${no}"') && app.includes('data-otatt="${no}" checked'), "Use this time + also put on attendance");
assert.ok(app.includes("if(ms&&!n){toast(") && app.includes("miss:{in:ms.in||\"\",out:ms.out||\"\"}"), "note needed, typed time kept on fin.miss");
assert.ok(app.includes('if(f.miss)w.push("punch missed: "'), "shown as corrected by HR");
assert.ok(app.includes('src:"hand",by:me.name,note:n}));saveAtt();onAtt=true'), "attendance day gets HR's hand entry");
assert.ok(app.includes("function attOtNote(e,dt,x,cx)") && app.includes('data-acot="1"'), "attendance day box shows the overtime + link");
assert.ok(/@media \(max-width:640px\)\{\.otbox\{[^\n]*table\.otcards thead\{display:none\}/.test(app), "phone: one block per overtime, final box not off screen");
// the overtime worked out from the typed out time, as if punched
const H = globalThis.HRC;
const R = { shift: { s: "09:00", e: "17:30" }, days: [{ date: "2026-12-10", st: "P", in: "08:02", out: "" }] };
const a = { kind: "ot", from: "2026-12-10", tFrom: "17:30", tTo: "22:00" };
assert.match(H.otCheck(a, R).why, /No out punch/);
const c = H.otCheck(a, { ...R, days: [{ ...R.days[0], out: "22:00" }] });
assert.equal(c.suggest, 270, "17:30-22:00 covered by the typed out time");
console.log("otmiss ok");
