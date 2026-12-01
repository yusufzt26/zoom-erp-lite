// node test/tallyout.test.mjs : the Tally import file for sales invoices and purchase bills
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const grab = (start, end) => { const i = app.indexOf(start); assert.ok(i >= 0, start + " missing"); return app.slice(i, app.indexOf(end, i)); };
const tlxXML = new Function(grab("function tlxXML(V)", "\nconst TLX_ST=") + "\nreturn tlxXML;")();
const tlxHash = new Function(grab("const tlxHash=", "\n/* the Tally ledger name") + "\nreturn tlxHash;")();

const sale = { remote: "ZTERP-INV-P1-2026-27-5", vtype: "Sales", no: "Z5/26-27", date: "2026-07-15", party: "Bajaj Auto Ltd & Co", gstin: "27AAACB3370K1ZE", pos: "Maharashtra", ref: "", narr: "ZT-ERP · Talwade",
  lines: [{ led: "Bajaj Auto Ltd & Co", amt: -236000, bill: "Z5/26-27" }, { led: "Sales", amt: 200000 }, { led: "Output CGST", amt: 18000 }, { led: "Output SGST", amt: 18000 }] };
const pur = { remote: "ZTERP-GRN-501", vtype: "Purchase", no: "PV-12", date: "2026-11-01", party: "M/S. R A ENGINEERING", gstin: "", pos: "Maharashtra", ref: "RA/233", refDate: "2026-11-01", narr: "GRN 501 · PO 2050",
  lines: [{ led: "M/S. R A ENGINEERING", amt: 8378, bill: "RA/233" }, { led: "Purchase", amt: -7100 }, { led: "Input CGST", amt: -639 }, { led: "Input SGST", amt: -639 }] };
const x = tlxXML([sale, pur]);

assert.ok(x.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
assert.ok(x.includes("<TALLYREQUEST>Import Data</TALLYREQUEST>") && x.includes("<REPORTNAME>Vouchers</REPORTNAME>"));
assert.equal((x.match(/<VOUCHER /g) || []).length, 2, "one voucher per document");
assert.ok(x.includes('REMOTEID="ZTERP-INV-P1-2026-27-5"') && x.includes('REMOTEID="ZTERP-GRN-501"'), "fixed id per document, so a second import updates it");
assert.ok(x.includes("<DATE>20260715</DATE>") && x.includes("<VOUCHERNUMBER>Z5/26-27</VOUCHERNUMBER>"));
assert.ok(x.includes("<LEDGERNAME>Bajaj Auto Ltd &amp; Co</LEDGERNAME>"), "names are escaped");
assert.ok(x.includes("ZT-ERP &#183; Talwade"), "non-ASCII written as character references");
assert.ok(!/[^\x09\x0a\x0d\x20-\x7e]/.test(x), "file is plain ASCII");
// debit = negative and deemed positive; the party line carries the bill
assert.ok(x.includes("<LEDGERNAME>Bajaj Auto Ltd &amp; Co</LEDGERNAME><ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE><ISPARTYLEDGER>Yes</ISPARTYLEDGER><AMOUNT>-236000.00</AMOUNT><BILLALLOCATIONS.LIST><NAME>Z5/26-27</NAME><BILLTYPE>New Ref</BILLTYPE><AMOUNT>-236000.00</AMOUNT>"));
assert.ok(x.includes("<LEDGERNAME>Sales</LEDGERNAME><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE><AMOUNT>200000.00</AMOUNT>"));
assert.ok(x.includes("<REFERENCE>RA/233</REFERENCE><REFERENCEDATE>20261101</REFERENCEDATE>"), "supplier bill number and date");
assert.ok(x.includes("<LEDGERNAME>Purchase</LEDGERNAME><ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE><AMOUNT>-7100.00</AMOUNT>"));
assert.ok(!x.includes("<PARTYGSTIN></PARTYGSTIN>"), "empty fields are left out");
// every voucher balances
for (const v of x.split("<VOUCHER ").slice(1)) { const a = [...v.matchAll(/<ALLLEDGERENTRIES\.LIST>.*?<AMOUNT>(-?[\d.]+)<\/AMOUNT>/g)].map((m) => +m[1]); assert.equal(Math.round(a.reduce((s, n) => s + n, 0) * 100), 0); }
// tags open and close in order
const st = []; for (const m of x.replace(/<\?xml[^>]*\?>/, "").matchAll(/<(\/?)([A-Z.]+)[^>]*>/g)) { if (m[1]) assert.equal(st.pop(), m[2]); else st.push(m[2]); } assert.equal(st.length, 0);
// fingerprint: same data same mark, a changed amount shows as changed
assert.equal(tlxHash([1, "a", [{ amt: 5 }]]), tlxHash([1, "a", [{ amt: 5 }]]));
assert.notEqual(tlxHash([1, "a", [{ amt: 5 }]]), tlxHash([1, "a", [{ amt: 6 }]]));
// the marks are a shared collection the server accepts
assert.ok(app.includes("tallyout:{map:1}"));
assert.ok(readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8").includes('"tallymap", "tallyout", "cash", "emps", "macs", "mreqs", "pms", "capa", '));
console.log("tallyout: ok");
