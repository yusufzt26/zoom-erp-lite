// node test/attlate.test.mjs : HR > Attendance sheet shows the late coming working like MY ZT (owner 2027-01-02):
// short leaves that covered a late day (SL cover) and the half days cut for late marks (Late cut), ✂½ / SL under the day
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
new Function(readFileSync(new URL("../public/hr-calc.js", import.meta.url), "utf8"))();
const H = globalThis.HRC;
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const attHalf = new Function("return " + /const attHalf=(n=>[^;]+);/.exec(app)[1])();
const attLateTd = new Function("esc", "attHalf", /const attLateTd=[\s\S]+?`\};\n/.exec(app)[0] + "return attLateTd")(esc, attHalf);
assert.equal(attHalf(0), ""); assert.equal(attHalf(0.5), "½"); assert.equal(attHalf(1), "1"); assert.equal(attHalf(1.5), "1½");
// 8 late days, short leave on 2 of them: 6 late marks -> 2 half days cut = 1 day
const d = {};
["02", "03", "04", "05", "07", "08", "09", "10"].forEach(k => d[k] = { st: "P", in: "09:30", out: "17:30" });
const lv = [{ kind: "short", from: "2026-12-02", status: "Approved" }, { kind: "short", from: "2026-12-03", status: "Approved" }];
const R = H.month("2026-12", { emp: { code: "1" }, rec: { d }, leaves: lv, hols: [], upto: "2026-12-31", set: { wo: [0] } });
assert.equal(R.sum.lateExcused, 2); assert.equal(R.sum.late, 6); assert.equal(R.sum.lateCutDays, 1);
const td = attLateTd(R.sum, R);
assert.match(td, /<b style="color:var\(--ok\)">2<\/b>/, "SL cover 2");
assert.match(td, /<b style="color:var\(--danger\)">1<\/b>/, "Late cut 1 day");
assert.match(td, /every 3 late marks cut half a day = 2 half days = 1 day pay cut/);
// the day with the cut and the covered day are marked under the day
assert.ok(app.includes('x.lateCut?`<span class="att-x" style="color:var(--danger);font-weight:800">✂½</span>`'));
assert.equal(R.days.filter(x => x.lateCut).length, 2);
assert.equal(R.days.filter(x => x.lateMin && !x.late && !x.soft).length, 2);
console.log("attlate ok");
