// node test/rcmakepo.test.mjs : Receive back without a service PO: rate suggestion and auto-approval (owner, 2026-12-04)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const blk = app.slice(app.indexOf("const RC_TOL="), app.indexOf("/* the PO the challan already points at"));
const key = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const mk = (costing, jp, saved) => new Function("key", "costing", "jpList", "saved", "dmy", `${blk};return{rcRate,rcAuto,rcDesc,rcFit,rcToks}`)(key, costing, () => jp, saved, (d) => d);

const costing = { ops: [{ op: "Vacuum hardening", unit: "kg", rate: 160 }, { op: "Gun drill retipping Dia 8 mm", unit: "nos", rate: 1450 }, { op: "Gun drill retipping Dia 18 mm", unit: "nos", rate: 2600 }] };
const jp = [{ name: "Nitriding", unit: "NOS", rate: 300, active: true }];
const saved = [{ no: "Z/0009/26-27", status: "Approved", sup: "Manar Tools", date: "2026-11-01", lines: [{ desc: "Polishing of Core", unit: "nos", rate: 900 }] }];
const R = mk(costing, jp, saved);
const c = { party: "Manar Tools", purpose: "Retipping", lines: [] };

assert.equal(R.rcRate(c, { desc: "GUN DRILL DIA 8MM", unit: "NOS" }).rate, 1450, "words of the rate list name all found, 8MM split");
assert.equal(R.rcRate(c, { desc: "Gun drill dia 18 mm", unit: "pcs" }).rate, 2600, "Dia 18 never matches Dia 8; pcs = nos");
assert.equal(R.rcRate({ ...c, purpose: "Vacuum hardening" }, { desc: "Core insert", unit: "NOS" }), null, "kg rate is not used for nos");
assert.equal(R.rcRate({ ...c, purpose: "Vacuum hardening" }, { desc: "Core insert", unit: "kg" }).rate, 160);
assert.match(R.rcRate({ ...c, purpose: "Nitriding" }, { desc: "Pin", unit: "nos" }).src, /Job work processes/);
const lp = R.rcRate({ ...c, purpose: "Polishing" }, { desc: "Core", unit: "NOS" });
assert.equal(lp.rate, 900); assert.match(lp.src, /Last paid: PO Z\/0009/);
assert.equal(R.rcRate({ ...c, party: "Other vendor", purpose: "Polishing" }, { desc: "Core", unit: "NOS" }), null, "last paid is per vendor");
assert.equal(R.rcDesc(c, { desc: "Gun drill dia 8" }), "Retipping of Gun drill dia 8");
assert.equal(R.rcDesc({ purpose: "Retipping" }, { desc: "Retipping gun drill" }), "Retipping gun drill");

const c2 = { ...c, lines: [{ desc: "Gun drill dia 8 mm", unit: "NOS" }, { desc: "Unknown part", unit: "NOS" }] };
assert.equal(R.rcAuto(c2, [1500, 0], [1, 0]), true, "within 5%; a line not received now does not count");
assert.equal(R.rcAuto(c2, [1530, 0], [1, 0]), false, "above 5% goes for approval");
assert.equal(R.rcAuto(c2, [1450, 500], [1, 1]), false, "a line with no list rate goes for approval");

// wiring
assert.ok(app.includes('id="rr-mkpo"'), "Make service PO tick on Receive back");
assert.ok(app.includes("mk=rcMakePO(c,qs,rs,"), "save makes the PO");
assert.ok(app.includes('po.approvedBy="Auto (rate list)"'), "auto-approval is named on the PO");
assert.ok(app.includes("if(p.atInward&&p.rgp!=null"), "GRN from an approved inward PO carries their challan and the RC");
console.log("rcmakepo ok");
