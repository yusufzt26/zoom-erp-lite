// node test/budoverheads.test.mjs : owner 2026-12-13: the class % is only the auto-fill guide, the typed budget is the limit.
// Nothing is taken from Overheads, nothing is marked over the set limit; Overheads moved by the old rule (PR #436) are given back.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => app.slice(app.indexOf(a), app.indexOf(b));
const code = [app.slice(app.indexOf("const budXNoAct="), app.indexOf("\n", app.indexOf("const budXNoAct="))), cut("function budXMax0(j)", "const BUD_OTHER="), cut("const budTot=j=>", "function budSee()"), cut("function budBad(j)", "const budXKey=")].join("\n");
const key = s => String(s || "").trim().toUpperCase(), fmt0 = n => String(Math.round(n));
const f = new Function("key", "fmt0", "budVal", "budCap", "budCls", "budIHLim", "budPct", "budXTot", "esc",
  code + "\nreturn {budOld,budShift,budRest,budPLim,budXMax,budOverTxt,budBad,budTot,budLimTxt};");
const J = { order: 100000 };
const B = f(key, fmt0, () => J.order, () => 0.45, () => "B", () => 100, () => "45% for class B",
  j => (j.budX || []).reduce((a, x) => a + (+x.amt || 0), 0), s => s);
const mk = () => ({ bud: { "Raw material": 30000, BOP: 15000 }, budX: [{ h: "VMC", amt: 20000 }, { h: "Overheads", amt: 10000, a: 1 }, { h: "Profit", amt: 25000 }] });
// raw material far above the class 45%: nothing is marked, Save is not blocked; Overheads and Profit = Profit 60%, Overheads 40% of what is left
let j = mk(); j.bud["Raw material"] = 50000; B.budShift(j);
assert.equal(j.budX[1].amt, 6000); assert.equal(j.budX[2].amt, 9000); assert.equal(j.budOH, undefined); assert.equal(B.budOverTxt(j), ""); assert.equal(B.budBad(j), "");
{const L = B.budLimTxt(j).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
 assert.ok(L.includes("Purchase budget ₹ 65000 = 65% of the order ₹ 100000") && L.includes("auto-fill for class B uses 45% (a guide, not a limit)") && L.includes("Left for Overheads and Profit: ₹ 15000 (Profit 60%, Overheads 40%)"), L);
 assert.ok(!/over the set limit|taken from Overheads/i.test(L), L)}
// more than the order: both below zero, said in words
j.bud["Raw material"] = 70000; B.budShift(j); assert.equal(j.budX[1].amt, -2000); assert.equal(j.budX[2].amt, -3000);
assert.ok(B.budLimTxt(j).includes("₹ 5000 more than the order, so Overheads and Profit are below zero"));
// rounding remainder goes to Overheads; in-house line change moves both
j = mk(); j.budX[0].amt = 20001; B.budShift(j); assert.equal(j.budX[1].amt, 14000); assert.equal(j.budX[2].amt, 20999);
// lines added when missing; no budget yet = nothing filled
j = mk(); j.budX = [{ h: "VMC", amt: 20000 }]; B.budShift(j); assert.deepEqual(j.budX.map(x => [x.h, x.amt]), [["VMC", 20000], ["Overheads", 14000], ["Profit", 21000]]);
j = { budX: [{ h: "Overheads", amt: 9 }] }; B.budShift(j); assert.equal(j.budX[0].amt, 9);
// a project saved under the old rule (budOH / budOH0) is put right on open; budOld copies
j = mk(); j.budX[1].amt = 0; j.budOH = 10000; j.budOH0 = 10000;
const o = B.budOld(j); assert.equal(o.budX[1].amt, 14000); assert.equal(o.budOH, undefined); assert.equal(j.budX[1].amt, 0, "budOld copies");
assert.ok(app.includes("if(j.bud)budShift(j);const isNew="), "opening a project fills Overheads and Profit");
assert.ok(app.includes("sig(budOld(w0))!==sig(j)"), "Overheads and Profit moving alone asks no reason");
assert.ok(app.includes('<b data-bxamt="${i}"'), "Overheads and Profit are shown, not typed");
// class / value still needed before Save
assert.ok(app.includes('if(!budCls(j))return"Pick the mould class first') && app.includes('return"Link the sales order or fill the value of mould base before the budget";return""}'));
assert.ok(!app.includes("▲ Over the set limit"), "no over-the-set-limit chip");
console.log("budget overheads ok");
