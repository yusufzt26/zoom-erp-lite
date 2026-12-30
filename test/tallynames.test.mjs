// node test/tallynames.test.mjs : Tally file uses the company's real Tally names, item invoices for sales, supplier bill no. + ledger for purchases
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const grab = (start, end) => { const i = app.indexOf(start); assert.ok(i >= 0, start + " missing"); return app.slice(i, app.indexOf(end, i)); };
const pre = grab("const TLX_DEF=", "\nconst TLX_LBL=") + "\n" + grab("const tlxV=", "\nconst tlxMarks=");
const { TLX_DEF, TLX_OLD, tlxV, tlxT, tlxR } = new Function(pre + "\nreturn {TLX_DEF,TLX_OLD,tlxV,tlxT,tlxR};")();
// real names (ZOOM TECHNOLOGIES Tally.ERP 9, Accounts' own vouchers 25 Dec 2026)
assert.equal(TLX_DEF.vs, "Sales"); assert.equal(TLX_DEF.sl, "GST SALES"); assert.equal(TLX_DEF.si, "IGST SALES"); assert.equal(TLX_DEF.rnd, "ROUND OFF");
assert.equal(tlxT(TLX_DEF.cgo, 18), "CGST @ 9 % (S)"); assert.equal(tlxT(TLX_DEF.sgo, 18), "SGST @ 9 % (S)"); assert.equal(tlxT(TLX_DEF.igo, 18), "IGST @ 18 %");
assert.equal(tlxT("CGST @ {h} % (S)", 5), "CGST @ 2.5 % (S)");
assert.equal(TLX_DEF.vp, "Purchase"); assert.equal(TLX_DEF.cgi, "CGST"); assert.equal(TLX_DEF.sgi, "SGST"); assert.equal(TLX_DEF.igi, "IGST");
assert.equal(TLX_DEF.snum, "{inv}/{fy}", "voucher no. Z1877/26-27 like Tally");
// per plant: Plant 2 sales ledger, Plant 1 gun drilling stock item; other stock items are left empty (never guessed)
assert.equal(tlxV(TLX_DEF, "sl", "P2"), "GST SALES (Jadhavwadi)"); assert.equal(tlxV(TLX_DEF, "sl", "P1"), "GST SALES");
assert.equal(tlxV(TLX_DEF, "itj", "P1"), "Service Charges for Gundrilling"); assert.equal(tlxV(TLX_DEF, "itj", "P2"), ""); assert.equal(TLX_DEF.its, "");
assert.equal(tlxV(Object.assign({}, TLX_DEF, { "sl@P2": "" }), "sl", "P2"), "GST SALES", "empty plant value = same as both plants");
assert.equal(TLX_DEF.pl, "", "no general purchase ledger: each supplier has its own");
assert.equal(TLX_OLD.cgo, "Output CGST", "old made-up names are ignored");
assert.ok(app.includes("if(TLX_OLD[k]!=null&&v===TLX_OLD[k]&&TLX_DEF[k]!==v)return;"));
// item invoice XML like Accounts types it
const tlxXML = new Function("tlxR", grab("function tlxXML(V)", "\nconst TLX_ST=") + "\nreturn tlxXML;")(tlxR);
const sale = { remote: "ZTERP-INV-26-27-1884", vtype: "Sales", no: "Z1884/26-27", ref: "Z1884/26-27", refDate: "2026-12-23", date: "2026-12-23", party: "SAI GANESH TOOLING", pos: "Maharashtra",
  items: [{ item: "Service Charges for Gundrilling", desc: "on CORE PLATE (606)", qty: 1, unit: "NOS", rate: 51124, amt: 51124, led: "GST SALES" }],
  lines: [{ led: "SAI GANESH TOOLING", amt: -60326, bill: "Z1884/26-27" }, { led: "GST SALES", amt: 51124, sale: 1 }, { led: "CGST @ 9 % (S)", amt: 4601.16 }, { led: "SGST @ 9 % (S)", amt: 4601.16 }, { led: "ROUND OFF", amt: -0.32, rnd: 1 }] };
const x = tlxXML([sale]);
assert.ok(x.includes('OBJVIEW="Invoice Voucher View"') && x.includes("<ISINVOICE>Yes</ISINVOICE>"));
assert.ok(x.includes("<VOUCHERNUMBER>Z1884/26-27</VOUCHERNUMBER><REFERENCE>Z1884/26-27</REFERENCE>"), "reference no. = voucher no.");
assert.ok(x.includes("<STOCKITEMNAME>Service Charges for Gundrilling</STOCKITEMNAME><BASICUSERDESCRIPTION.LIST TYPE=\"String\"><BASICUSERDESCRIPTION>on CORE PLATE (606)</BASICUSERDESCRIPTION>"));
assert.ok(x.includes("<RATE>51124.00/NOS</RATE><AMOUNT>51124.00</AMOUNT><ACTUALQTY> 1 NOS</ACTUALQTY>"));
assert.ok(x.includes("<ACCOUNTINGALLOCATIONS.LIST><LEDGERNAME>GST SALES</LEDGERNAME>"), "sales ledger inside the item line");
assert.equal((x.match(/<LEDGERNAME>GST SALES<\/LEDGERNAME>/g) || []).length, 1, "no separate sales ledger line in an item invoice");
assert.ok(x.includes('REMOTEID="ZTERP-INV-26-27-1884"'), "same fixed id as before");
const st = []; for (const m of x.replace(/<\?xml[^>]*\?>/, "").matchAll(/<(\/?)([A-Z.]+)[^>]*>/g)) { if (m[1]) assert.equal(st.pop(), m[2]); else st.push(m[2]); } assert.equal(st.length, 0);
// Tally Purchase Register (columnar Excel): purchase ledger per supplier + bills already in Tally
const tlxRegRead = new Function("key", "tlBillKey", "TLX_TAX", grab("function tlxRegRead(rows)", "\n/* the purchase ledger of a supplier") + "\nreturn tlxRegRead;")(
  (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim(), (s) => String(s).replace(/\D/g, ""), /^(C|S|I|U)GST\b|^ROUND\s*OFF$|^IGST|^CGST|^SGST/i);
const rows = [["ZOOM  TECHNOLOGIES"], ["Purchase Register"], ["1-Nov-2026 to 30-Nov-2026"], ["Date", "Particulars", "Supplier", "Voucher Type", "Voucher No.", "PAN No.", "CST No.", "Addl. Cost", "Gross Total", "STATE PURCHASE(GST18%)", "CGST", "SGST", "State Purchase (Labour)"],
  [new Date(2026, 10, 1), "ADVANCE ENTERPRISES", "ADVANCE ENTERPRISES", "Purchase", "064/26-27", "", "", "", 90034, 76300, 6867, 6867, ""],
  [new Date(2026, 10, 3), "VAIBHAV SALES CORPORATION", "VAIBHAV SALES CORPORATION", "Purchase", "706", "", "", "", 3009, "", 229.5, 229.5, 2550]];
const R = tlxRegRead(rows);
assert.equal(R.n, 2); assert.equal(R.from, "2026-11-01");
assert.deepEqual(R.p["ADVANCE ENTERPRISES"]["*"], { "STATE PURCHASE(GST18%)": 1 }); assert.deepEqual(R.p["VAIBHAV SALES CORPORATION"]["18"], { "State Purchase (Labour)": 1 });
assert.ok(R.b.includes("VAIBHAV SALES CORPORATION#706"));
assert.equal(tlxRegRead([["x"], ["y"]]), null, "not a register");
// purchases: voucher no. = supplier bill no., GRNs of one bill = one voucher, narration in capitals; missing names shown before the file
assert.ok(app.includes('no:g.inv||("GRN-"+g.no)') && app.includes('gk=g.inv?key(g.sup)+"|"+tlBillKey(g.inv)+"|"+pl'));
assert.ok(app.includes('"LABOUR CHARGES FOR ":"PURCHASE OF "'));
assert.ok(app.includes("A=T.filter(d=>d.pok!==false&&!d.miss.length)"), "documents with a missing name are left out of the file");
assert.ok(app.includes("Tally names missing for ${gap.length} ticked"), "and listed before the file is made");
// item description: "Job work: <anything> on <part>" -> "on <part>"; Tally (Dr)/(Cr) suffix matched
const key = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const tlxDesc = new Function(grab("const tlxDesc=", "\n") + "\nreturn tlxDesc;")();
assert.equal(tlxDesc("Job work: processing on CORE PLATE (606)\nStraight Holes : 1 mm"), "on CORE PLATE (606)");
assert.equal(tlxDesc("Job work: GUN DRILLING on OIL PAN HOLDER"), "on OIL PAN HOLDER");
assert.equal(tlxDesc("Mould base ZT2401"), "Mould base ZT2401");
const tlxBase = new Function("key", grab("const tlxBase=", "\n") + "\nreturn tlxBase;")(key);
assert.equal(tlxBase("J J ENGINEERING WORKS (Dr)"), tlxBase("J.J. ENGINEERING WORKS"));
assert.equal(tlxBase("CREATIVE ENGINEERS (DR)"), tlxBase("Creative Engineers"));
assert.notEqual(tlxBase("FLOW TECH DIES PVT LTD (DRS)"), tlxBase("FLOW TECH DIES PVT LTD"), "(DRS) is part of the name");
assert.ok(app.includes("else if(o.name!==x.name)m.set(q,null)"), "only when one ledger of that kind fits");
console.log("tallynames ok");
