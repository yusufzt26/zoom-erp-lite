// node test/celebrate.test.mjs : target hit celebration in MY ZT + ERP Home (owner 2026-12-31: balloons and crackers when the week's dispatch
// or the monthly payout sales target is hit; Plant 1 only the sales target; every user sees it at least once in both apps)
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { saleHit, wkdA } from "../netlify/ess.mjs";
import { estLite } from "../netlify/functions/api.mjs";
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8"), app = readFileSync(new URL("../app.html", import.meta.url), "utf8"), ess = readFileSync(new URL("../netlify/ess.mjs", import.meta.url), "utf8");
assert.equal(saleHit({ m: "2026-12", tgt: 100, sold: 100 }, "2026-12"), "2026-12", "sales reached the target");
assert.equal(saleHit({ m: "2026-12", tgt: 100, sold: 99 }, "2026-12"), "", "not yet");
assert.equal(saleHit({ m: "2026-12", tgt: 0, sold: 99 }, "2026-12"), "", "no target typed");
assert.equal(saleHit({ m: "2026-11", tgt: 1, sold: 9 }, "2026-12"), "", "other month's record");
assert.equal(wkdA("2026-12-31"), "2026-12-25"); assert.equal(wkdA("2026-12-25"), "2026-12-25"); assert.equal(wkdA("2026-12-31", -7), "2026-12-18");
// others than Admin/Director get only the month the target was hit, never sales, target or anyone's payout
const L = estLite({ id: "est-P2-2026-12", data: { plant: "P2", m: "2026-12", tgt: 5e7, sold: 6e7, be: 1, per: { e1: { now: 9 } }, hist: {} } });
assert.deepEqual(L, { plant: "P2", m: "2026-12", hit: "2026-12" });
assert.deepEqual(estLite({ id: "est-P1-2026-12", data: { m: "2026-12", tgt: 5e7, sold: 1 } }), { plant: "P1", m: "2026-12", hit: "" });
assert.ok(ess.includes("hit: await hitsFor(e)") && ess.includes('pl === "P1" ? null : wkdHitFor('), "MY ZT gets hit months + last week (Plant 2 only)");
for (const [n, s] of [["MY ZT", my], ["ERP", app]]) {
  assert.ok(s.includes("function celShow(H,nm){") && s.includes('class="bl"') && s.includes("rocket()") && s.includes("prefers-reduced-motion: reduce"), n + ": balloons + crackers, still for reduced motion");
  assert.ok(s.includes("const nw=H.filter(h=>!seen[h.k])"), n + ": each target once per device, also opened days later");
  assert.ok(s.includes("requestAnimationFrame(()=>setTimeout(celCheck,"), n + ": after the first screen");
}
assert.ok(!/celHits[\s\S]{0,1500}(\.tgt|\.sold)[\s\S]{0,10}rs\(/.test(my), "MY ZT shows no amounts");
console.log("celebrate ok");
