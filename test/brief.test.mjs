// node test/brief.test.mjs : Home > Today (director and admin) shows one day's sales, purchases, payments, POs, GRNs, quotations, sales orders and job work
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i > 0 && j > i, "missing " + a); return app.slice(i, j) };
const code = cut("const dayOf=", "function briefData(");
const mk = new Function("d10", "inPlant", "curPlant", "saved", "grns", "obills", "sum", code.replace("const payIn=", "var payIn=") + "return{dayOf,qtSentDay,payIn}");
const d10 = s => String(s || "").slice(0, 10), sum = a => a.reduce((x, y) => x + (+y || 0), 0);

// dates and UTC log times become the local day
const F = mk(d10, () => true, "", [], [], [], sum);
assert.equal(F.dayOf("2026-11-30"), "2026-11-30");
const local = new Date(2026, 10, 30, 1, 30).toISOString();
assert.equal(F.dayOf(local), "2026-11-30");
// quotation sent: the day its stage moved to Quotation sent; otherwise its date once past Enquiry; never while still an enquiry
assert.equal(F.qtSentDay({ date: "2026-11-20", stage: "Quotation sent", log: [{ at: new Date(2026, 10, 29, 12).toISOString(), text: "Stage changed from Enquiry to Quotation sent" }] }), "2026-11-29");
assert.equal(F.qtSentDay({ date: "2026-11-20", stage: "Quotation sent", log: [{ at: new Date(2026, 10, 21, 12).toISOString(), text: "Enquiry created (Quotation sent)" }] }), "2026-11-21");
assert.equal(F.qtSentDay({ date: "2026-11-20", stage: "Negotiation", log: [] }), "2026-11-20");
assert.equal(F.qtSentDay({ date: "2026-11-20", stage: "Enquiry", log: [] }), "");

// a vendor payment counts in the plant of the GRNs it pays
const G = [{ no: 1, plant: "P1" }, { no: 2, plant: "P2" }];
const inP = pl => x => (x.plant || "P1") === pl;
const pay = { amount: 100, alloc: [{ grn: 1, amt: 30 }, { grn: 2, amt: 70 }] };
assert.equal(mk(d10, inP("P1"), "P1", [], G, [], sum).payIn(pay), 30);
assert.equal(mk(d10, inP("P2"), "P2", [], G, [], sum).payIn(pay), 70);
assert.equal(mk(d10, inP("P2"), "", [], G, [], sum).payIn(pay), 100);
// an advance goes with its PO's plant
assert.equal(mk(d10, inP("P2"), "P2", [{ no: 9, plant: "P2" }], G, [], sum).payIn({ amount: 50, alloc: [], adv: true, po: 9 }), 50);
assert.equal(mk(d10, inP("P1"), "P1", [{ no: 9, plant: "P2" }], G, [], sum).payIn({ amount: 50, alloc: [], adv: true, po: 9 }), 0);

// every user gets the tab with the boxes their rights open; director and admin land on it after login
assert.ok(app.includes('if(k==="day")return briefHtml();'));
for (const t of ["Sales", "Purchases", "Payment received", "Payment made", "POs released", "Material received", "Quotations sent", "Sales orders", "Job work inward", "Job work outward"])
  assert.ok(app.includes(`,["${t}",`) || app.includes(`"${t}",`), "tile " + t);
console.log("brief ok");
// the Today tab can be hidden and shown again, per person
assert.ok(app.includes('["day","📅","Today",!!hodSh()||!briefOff()&&homeSee("day")&&Object.keys(BRIEF_SEE).some(briefSees)]'));
assert.ok(app.includes('if(!homeInit){homeInit=true;if((isBoss()||kfFor(me)||salSimple())&&!briefOff()&&homeSee("day"))homeTab="day"}'));
assert.ok(app.includes("data-bhide") && app.includes("data-bshow"));
// boxes and rows follow page rights
const see = cut("const BRIEF_SEE=", "const BRIEF_ORDER=");
const S = new Function("isBoss", "can", see + "return briefSees");
const store = S(() => false, v => ["grn", "stock", "jw"].includes(v));
assert.ok(store("GRN") && store("Job work inward") && store("Returnable challan"));
assert.ok(!store("Sales invoice") && !store("Payment made") && !store("Quotation sent"));
assert.ok(S(() => true, () => false)("Sales invoice"));
console.log("brief hide ok");
