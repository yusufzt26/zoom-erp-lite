// node test/discount.test.mjs : purchase discount % from the item master fills Pre-estimate (BOP, Consumables, Tools & cutters, Others) and PO lines, and stays editable
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const fns = app.slice(app.indexOf("const DIS_CATS="), app.indexOf("function itemByName(n){"));
const items = [{ name: "Ejector pin", dis: 12 }, { name: "Coolant 20 L", dis: "" }, { name: "Old cutter", dis: 10, active: "No" }, { name: "Bad", dis: 140 }];
const itemByName = (n) => items.find((i) => i.name.toLowerCase() === String(n).toLowerCase()) || null;
const { DIS_CATS, disOk, itDis } = new Function("itemByName", `${fns};return{DIS_CATS,disOk,itDis}`)(itemByName);
assert.deepEqual(DIS_CATS, ["BOP", "Consumables", "Tools & cutters", "Others"]);
assert.equal(itDis("Ejector pin"), 12);
assert.equal(itDis("Ejector pin - 6 x 200", "Ejector pin"), 12, "falls back to the plain name");
assert.equal(itDis("Coolant 20 L"), 0, "blank discount = none");
assert.equal(itDis("Old cutter"), 0, "inactive item gives no discount");
assert.equal(itDis("Bad"), 0, "100% or more is ignored");
assert.equal(itDis("Unknown"), 0);
assert.equal(disOk("7.456"), 7.46);
// item master: column, import / export, check on edit
for (const s of ['data-if="dis"', '["dis","Purchase discount %"', '["Purchase Discount (%)","dis"]', 'const IT_NUM=["gst","rate","dis",']) assert.ok(app.includes(s), "missing " + s);
// Pre-estimate: only the four types get the column; amount is after discount; the PO line carries it
assert.ok(app.includes("if(DIS_CATS.includes(cat)){o.dis=d.dis!=null?disOk(d.dis):itDis("), "buy line takes master discount unless typed");
assert.ok(app.includes("o.amt=o.amt*(1-o.dis/100)"), "buy amount after discount");
assert.ok(app.includes('inp("dis",c.dis||"","60px"'), "Dis % input on the buy sheet");
assert.ok(app.includes("rate:+c.rate,dis:disOk(c.dis),rq:x.i"), "PO line gets the discount");
// PO: picking a master item fills a blank Dis%; GST and totals are after discount
assert.ok(app.includes("function poDisFill(l,it){if(!(+l.dis>0)&&disOk(it&&it.dis))l.dis=disOk(it.dis)}"));
assert.ok(app.includes("const b=(+l.qty||0)*(+l.rate||0)*(1-(+l.dis||0)/100),t=+l.tax||0"), "PO GST on amount after discount");
console.log("discount ok");
