// node test/budoverheads.test.mjs : budget overrun taken from Overheads (owner 2026-12-11). A purchase heading going over the class limit
// takes the extra from the project's Overheads line; lowering it gives Overheads back; still over after all Overheads: Save allowed, only marked.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => app.slice(app.indexOf(a), app.indexOf(b));
const code = [cut("function budXMax0(j)", "const BUD_OTHER="), cut("const budTot=j=>", "function budSee()"), cut("function budBad(j)", "const budXKey=")].join("\n");
const key = s => String(s || "").trim().toUpperCase(), fmt0 = n => String(Math.round(n));
const f = new Function("key", "fmt0", "budVal", "budCap", "budCls", "budIHLim", "budPct", "budXTot", "esc",
  code + "\nreturn {budShift,budPLim,budXMax,budOverTxt,budBad,budTot,budLimTxt};");
const J = { order: 100000 };
const B = f(key, fmt0, () => J.order, () => 0.45, () => "B", () => 100, () => "45% for class B",
  j => (j.budX || []).reduce((a, x) => a + (+x.amt || 0), 0), s => s);
const mk = () => ({ bud: { "Raw material": 30000, BOP: 15000 }, budX: [{ h: "VMC", amt: 20000 }, { h: "Overheads", amt: 10000, a: 1 }, { h: "Profit", amt: 25000 }] });
// within the limit: nothing moves
let j = mk(); B.budShift(j);
assert.equal(j.budX[1].amt, 10000); assert.equal(j.budOH, undefined); assert.equal(B.budOverTxt(j), "");
// raw material 4,000 over the 45,000 limit -> Overheads 10,000 -> 6,000, purchase limit 49,000, in-house room 51,000
j.bud["Raw material"] = 34000; B.budShift(j);
assert.equal(j.budX[1].amt, 6000); assert.equal(j.budOH, 4000); assert.equal(j.budOH0, 10000);
assert.equal(B.budPLim(j), 49000); assert.equal(B.budXMax(j), 51000); assert.equal(B.budOverTxt(j), ""); assert.equal(B.budBad(j), "");
assert.ok(B.budLimTxt(j).includes("taken from Overheads"));
// lowered again -> Overheads back
j.bud["Raw material"] = 31000; B.budShift(j);
assert.equal(j.budX[1].amt, 9000); assert.equal(j.budOH, 1000);
j.bud["Raw material"] = 30000; B.budShift(j);
assert.equal(j.budX[1].amt, 10000); assert.equal(j.budOH, undefined); assert.equal(j.budOH0, undefined);
// an in-house line over its part is taken from Overheads too
j.budX[0].amt = 23000; B.budShift(j);
assert.equal(j.budX[1].amt, 7000); assert.equal(j.budOH, undefined); assert.equal(B.budOverTxt(j), "");
j.budX[0].amt = 20000; B.budShift(j); assert.equal(j.budX[1].amt, 10000);
// more over than Overheads: all of it used, still over -> marked, but Save is not blocked
j.bud["Raw material"] = 50000; B.budShift(j);
assert.equal(j.budX[1].amt, 0); assert.equal(j.budOH, 10000);
assert.ok(/over the set limit ₹ 55000 by ₹ 10000, even after taking all of Overheads/.test(B.budOverTxt(j)));
assert.equal(B.budBad(j), "", "over the limit does not block Save");
assert.ok(B.budLimTxt(j).includes("Over the set limit") && B.budLimTxt(j).includes("You can still Save"));
// typing Overheads by hand keeps the typed figure
j = mk(); j.bud["Raw material"] = 34000; B.budShift(j); j.budX[1].amt = 5000; B.budShift(j, true);
assert.equal(j.budX[1].amt, 5000); assert.equal(j.budOH, 4000);
// no Overheads line: plain over-limit mark
j = mk(); j.budX.splice(1, 1); j.bud["Raw material"] = 34000; B.budShift(j);
assert.equal(j.budOH, undefined); assert.ok(/over the set limit ₹ 45000 by ₹ 4000$/.test(B.budOverTxt(j)));
// class / value still needed before Save
assert.ok(app.includes('if(!budCls(j))return"Pick the mould class first') && app.includes('return"Link the sales order or fill the value of mould base before the budget";return""}'));
assert.ok(app.includes('bad:s0?budBad(j)||budOverTxt(j):""}') && app.includes('const bad=bz.bad;add("bud"'), "efficiency still counts an over-limit budget");
console.log("budget overheads ok");
