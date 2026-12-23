// node test/invtabs.test.mjs : Sales > Tax invoices with less scrolling (owner 2026-12-23 "REDUCE SCROLLING BY ADDING TABS")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const view = app.slice(app.indexOf('<section id="view-inv"'), app.indexOf("</section>", app.indexOf('<section id="view-inv"')));

// one tool row: e-invoice / IRN / e-way / Tally buttons in one menu (same ids, so their handlers keep working), help behind (i)
assert.match(view, /<span class="am invgst"><button type="button" class="btn am-tog"/);
for (const id of ["btn-einv-bulk", "btn-irn-imp", "btn-ewb", "btn-inv-tally"]) assert.match(view, new RegExp(`role="menuitem" id="${id}"`), id);
assert.match(view, /id="inv-info"/);
assert.match(view, /class="note" id="inv-help" hidden>/);
assert.match(app, /\$\("#inv-info"\)\.addEventListener\("click"/);
// slim tiles row; the long figures note moved into the help
assert.match(view, /class="ptiles invtiles" id="inv-tiles"/);
assert.match(app, /\$\("#inv-scope"\)\.textContent=/);

// tabs: All | Unpaid | IRN pending | Customer outstanding; the ageing table only on its tab
assert.match(view, /class="htabs gtabs" id="invTabs" role="tablist"/);
for (const k of ['""', '"unp"', '"irn"', '"age"']) assert.ok(app.includes(`[${k},`), k + " tab");
assert.match(view, /id="agePanel" hidden><\/div>/);
assert.ok(!app.includes('if(v==="inv")renderAgeing();'), "show() no longer draws the ageing table under the list");
assert.match(app, /if\(age\)renderAgeing\(\);else \$\("#agePanel"\)\.innerHTML=""/);
assert.match(app, /localStorage\.setItem\("zpo:invTab",invTab\)/);
// old-ERP invoices count as settled: never Unpaid or IRN pending
assert.match(app, /const invLive=x=>!x\.old&&!x\.cancelled&&!invVoid\(x\)/);
// list follows the tab; phone shows 30 cards then Show all
assert.match(app, /L=INV_QF\[invTab\]\?A\.filter\(INV_QF\[invTab\]\):A;if\(matchMedia\("\(max-width:760px\)"\)\.matches\)lim=30/);
assert.match(app, /ltT\(COLS,L\.slice\(0,limN\("sd-"\+t,lim\)\)/);
console.log("invtabs ok");

// Over 60 days never more than To collect (owner 2026-12-23 "take receipts off oldest bills")
{
  const src = app.slice(app.indexOf("function custDuesTl("), app.indexOf("function renderSDList("));
  const custDuesTl = new Function(src + "; return custDuesTl")();
  const o60 = "2026-10-24";
  const B = [
    { party: "ZOOM", ledger: "ZOOM", due: 9507868, date: "2026-06-01" },
    { party: "ZOOM", ledger: "ZOOM", due: 500000, date: "2026-12-10" },
    { party: "ZOOM", ledger: "ZOOM", due: -7760212, date: "", oa: true },
    { party: "A", ledger: "A", due: 100000, date: "2026-12-01" },
    { party: "A", ledger: "A", due: 50000, date: "2026-08-01" },
    { party: "CR", ledger: "CR", due: 20000, date: "2026-07-01" },
    { party: "CR", ledger: "CR", due: -90000, date: "", oa: true },
  ];
  const r = custDuesTl(B, o60);
  assert.equal(Math.round(r.recv), 9507868 + 500000 - 7760212 + 150000, "customers in credit left out");
  assert.equal(Math.round(r.old), 9507868 - 7760212 + 50000, "receipts on account pay the oldest bills first");
  assert.ok(r.old <= r.recv);
  assert.equal(Math.round(r.B.reduce((a, b) => a + b.due, 0)), Math.round(r.recv), "B = bills left unpaid, sums to To collect");
  assert.equal(r.B.length, 4, "ZOOM old bill part paid + new bill, A two bills, CR none");
  assert.match(app, /if\(tlOn\(\)\)return custDuesTl\(tlData\(\)\.B\.filter\(b=>b\.kind==="cust"&&ok\(b\)\),o60\)/);
}
console.log("custDuesTl ok");
