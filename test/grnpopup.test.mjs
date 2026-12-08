// node test/grnpopup.test.mjs : GRN opens as a pop-up and shows rate, GST, amount and the PO money line
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
for (const f of ["../app.html", "../public/index.html"]) {
  const app = readFileSync(new URL(f, import.meta.url), "utf8");
  assert.ok(app.includes('id="grnForm" role="dialog"') && app.includes('class="panel stack gpop" id="grnForm"'), f + ": GRN form is the pop-up");
  assert.ok(app.includes("#grnForm.gpop{position:fixed"), f + ": pop-up style");
  assert.ok(app.includes("#grnForm.gpop>*{flex-shrink:0}"), f + ": lines table does not squash to nothing on a phone");
  assert.ok(app.includes('<th class="num">Rate ₹</th><th class="num">GST %</th><th class="num">Amount ₹</th>'), f + ": cost columns");
  assert.ok(app.includes("PO value <b>") && app.includes("Still to come <b>"), f + ": money line");
}
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const lineNet = l => (+l.rate || 0) * (1 - (+l.dis || 0) / 100);
const blk = app.slice(app.indexOf("function grnMoney("), app.indexOf("function renderGRNForm("));
const P = { no: "J/1", total: 1180, lines: [{ qty: 10, rate: 100, tax: 18 }] };
const fmt = n => String(Math.round((+n || 0) * 100) / 100);
const { grnMoney, grnSubTax } = new Function("poByNo", "acceptedSoFar", "lineNet", "fmt", "grnCalc", `${blk};return{grnMoney,grnSubTax}`)(
  () => P, () => 4, lineNet, fmt, g => ({ sub: 300, tax: 54, total: 354 }));
const m = grnMoney({ poNo: "J/1" });
assert.ok(m.includes("Received before <b>₹ 472</b>"), "4 of 10 already accepted = 472 incl GST: " + m);
assert.ok(m.includes("This GRN <b>₹ 354</b>") && m.includes("Still to come <b>₹ 354</b>"), m);
assert.equal(grnSubTax({}), "Items ₹ 300 + GST ₹ 54");
console.log("grnpopup ok");
