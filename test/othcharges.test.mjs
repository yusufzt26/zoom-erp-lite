// node test/othcharges.test.mjs : Other charges on the supplier's invoice at GRN (transport, handling…), approval above the limit, PO freight choice
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const pub = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
for (const [n, s] of [["app.html", app], ["public/index.html", pub]]) {
  assert.ok(s.includes('const OC_LIM={amt:1000,pct:2};'), n + ": limit ₹1,000 or 2%");
  assert.ok(s.includes('const grnBill=g=>grnHasBill(g)?+g.billAmt:grnCalc(g).total+ocOwe(g);'), n + ": what we owe includes agreed other charges");
  assert.ok(s.includes('ocBox(grn,true)}') && s.includes('data-ocadd') && s.includes('grn.ocSt=ocNeedsOk(grn)?"Waiting":"Within limit"'), n + ": GRN form box and status on save");
  assert.ok(s.includes('g.ocSt==="Waiting"?`<div class="banner"') && s.includes('has("acct.book")&&g.ocSt!=="Waiting"?`<div class="row"><label class="f" style="flex:1 1 200px">Purchase voucher'), n + ": Accounts cannot book while charges wait");
  assert.ok(s.includes('kind:"Other charges on GRN"') && s.includes('["oc","🚚 GRN charges"]'), n + ": on To approve");
  assert.ok(s.includes('{led:oth,amt:-oc}') && s.includes('rest=r2(bill-sub-oc-cg-sg-ig)'), n + ": Tally: freight ledger (or the supplier's purchase ledger) and GST as input");
  assert.ok(s.includes('if(ocOn(g))ocList(g).forEach(c=>{const a=+c.amt,rt=+c.tax||0,b=by[rt]'), n + ": GST purchase register");
  assert.ok(s.includes('row(docJobs(g)[0]).po+=ocCalc(g).sub'), n + ": project cost");
  assert.ok(s.includes('if(t.dataset.pk==="frt")') && s.includes('const PO_RV_KEYS=["frt","frtAmt","frtTax",') && s.includes('total:Math.round(sub+tax+fr+frt)'), n + ": PO freight choice, kept in revisions, fixed freight in PO total");
  assert.ok(s.includes('acctSel=g0?g0.no:n;'), n + ": Accounts Open works for GRN numbers like J/00001/26-27");
}
// limit rule, copied logic
const lim = (sub, po, usedOther) => { if (po && po.frt === "inc") return 0; if (po && po.frt === "fix") return Math.max(0, +po.frtAmt - usedOther); return Math.max(1000, sub * 2 / 100) };
assert.equal(lim(45000), 1000); assert.equal(lim(200000), 4000); assert.equal(lim(1, { frt: "inc" }), 0); assert.equal(lim(1, { frt: "fix", frtAmt: 1500 }, 600), 900);
assert.ok(readFileSync(new URL("../public/help.js", import.meta.url), "utf8").includes('id: "grn-other-charges"'), "help answer");
console.log("othcharges ok");
