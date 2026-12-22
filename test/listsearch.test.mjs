// node test/listsearch.test.mjs : every long list has a search box (owner 2026-12-22 "every list should have search option")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes("function lqDom(id,P)") && app.includes("const lqHit=(id,...a)=>") && app.includes("const lqBox=(id,ph,st)=>"), "shared search box helpers");
// one box per list (static HTML data-lq="..." or lqBox("..."))
const boxes = {
  slips: "Store > Issue and return slips", pcost: "Store > Material cost by project", vend: "Accounts > Vendors", acctDone: "Accounts > Booked & paid",
  "nt-dn": "Accounts > Debit notes", "nt-cn": "Credit notes", pled: "Party ledger", fin: "Final accounts", gst: "GST > HSN / TDS", fup: "Sales > Follow-ups",
  cash: "HR > Cash book", adv: "Salary advances", run: "Planning > Running now", mmon: "Planning > Machine load month", ppeo: "Planning > People",
  eff: "Dashboard > Efficiency", team: "Dashboard > Team performance", st: "Dashboard > Special tasks", pm: "Maintenance > Full PM plan", cost: "Rates & costing",
};
for (const [id, where] of Object.entries(boxes)) assert.ok(app.includes(`data-lq="${id}"`) || app.includes(`lqBox("${id}"`), "search box missing: " + where);
// long lists filter their records before drawing the newest rows
for (const f of ['lqHit("slips"', 'lqHit("acctDone"', 'lqHit("nt-"+t', 'lqHit("adv"', 'lqHit("run"', 'lqHit("fup"', 'lqHit("lv"'])
  assert.ok(app.includes(f), "filters all records: " + f);
// Leave and Kaizen: the search row shows on every tab
assert.ok(app.includes('$("#lvFilt").hidden=false;') && app.includes('$("#kzFilt").hidden=false;'), "leave + kaizen search on every tab");
// the search keeps working rows (totals, opening) visible and hides the opening line while searching
assert.ok(app.includes('<tr class="lqk"><td></td><td><b>Total of the period</b>') && app.includes('<tr class="lqx"><td></td><td><i>Opening cash in hand</i>'), "totals stay, opening line goes");
// a new empty rate row is not hidden by the search
assert.ok(app.includes('if(d.cadd!=null){LQ.cost="";'), "Add row clears the rates search");
console.log("listsearch ok");
