// node test/unusedmasters.test.mjs : find unused suppliers, customers and items (owner 2026-12-10): "Used in" column + Used / Not used in 12 months / Never used filter
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes("function useIdx(){if(USEC&&USEC.g===DGEN)return USEC;"), "usage index cached until data changes");
for (const c of ["saved", "grns", "reqs", "pays", "rgps", "obills", "dnotes", "cnotes", "slips", "deals", "sorders", "dchallans", "invoices", "jwins"]) assert.ok(app.includes(`A(()=>${c}).forEach(`), "counts " + c);
assert.ok(app.includes('"Tally bill"') && app.includes('"Tally receipt/payment"'), "Tally entries count for parties");
for (const [id, k] of [["ms-use", "sup"], ["mc-use", "cust"], ["it-use", "item"]]) {
  assert.ok(app.includes(`<select id="${id}" class="mfl"`), "filter " + id);
  assert.ok(app.includes(`useShow("#${id}","${k}",`), "filter applied " + id);
  assert.ok(app.includes(`useCell("${k}",`) && app.includes(`useTxt("${k}",`) && app.includes(`useCount("${k}",`), "column, phone card and count " + k);
}
assert.ok(app.includes('<option value="old">Not used in 12 months</option><option value="never">Never used</option>'), "filter choices");
assert.equal((app.match(/>Used in<\/th>/g) || []).length, 3, "Used in heading on three lists");
assert.ok(!/function useIdx[\s\S]{0,4000}\.splice\(/.test(app.slice(app.indexOf("function useIdx"), app.indexOf("function useOf"))), "usage only reads data");
console.log("unusedmasters ok");
