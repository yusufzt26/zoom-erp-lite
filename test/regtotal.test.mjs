// node test/regtotal.test.mjs : sales / purchase register TOTAL row adds up Invoice total / Bill total too (screen and Excel)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const m = app.match(/const gstRegSumCol=(h=>[^;]*);/);
assert.ok(m, "gstRegSumCol defined");
const sumCol = eval(m[1]);
for (const h of ["Taxable value", "CGST", "SGST", "IGST", "Invoice total", "Bill total", "GRN value", "Difference"]) assert.ok(sumCol(h), h + " is totalled");
for (const h of ["GST %", "Plant", "Doc No", "IRN", "GSTIN", "Voucher"]) assert.ok(!sumCol(h), h + " is not totalled");
assert.ok(app.includes("${gstRegSumCol(h)?fmt(gstRegColTot(R,h)):h===H[0]?\"Total\":\"\"}"), "screen footer sums every money column");
assert.ok(app.includes("XLSX.utils.json_to_sheet(rows.concat([totRow]),{header:H})"), "Excel register sheet has a TOTAL row");
assert.ok(app.includes('[kind==="sales"?"Invoice total":"Bill total"]:kind==="sales"?tot.g:tot.b'), "Excel summary has invoice / bill total");
console.log("regtotal ok");
