// Sales menu count (owner 2026-12-13): RFQ & quotations item + folded Sales heading show the open board cards
import {test} from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const s=readFileSync(new URL("../app.html",import.meta.url),"utf8");
test("count = Enquiry + Quotation sent + Negotiation, same 30-day rule as the board",()=>{
  assert.match(s,/const SB_OPEN=\["Enquiry","Quotation sent","Negotiation"\]/);
  const f=s.slice(s.indexOf("function sbOpenN("),s.indexOf("const sbNewest="));
  assert.ok(f.includes("myDeal(d)")&&f.includes("sbDay(d)>=d30"),"scoped like the board");
  assert.match(f,/DGEN\+"\|"\+today\(\)\+"\|"\+me\.name\+"\|"\+curPlant/,"cached per save/sync, day, user, plant");
  assert.ok(f.includes('grpBy("fups:deal"'),"follow-ups through an index");
});
test("badge goes on the RFQ & quotations menu item for sales users",()=>{
  const r=s.slice(s.indexOf("function renderBadges("),s.indexOf("/* ---------- supplier / customer codes"));
  assert.match(r,/\$\("#tab-sales"\)[\s\S]*sbOpenN\(\)/);
  assert.match(r,/has\("page\.sales"\)\|\|has\("sales\.view"\)/);
});
