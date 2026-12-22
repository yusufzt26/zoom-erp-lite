// node test/partygst.test.mjs : every customer / supplier pick shows the party's GSTIN (owner 12 Dec 2026: same-name parties went to the wrong job)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
// pick lists: code · GSTIN · place under each name
assert.ok(app.includes("const partyOpts=A=>ptyOff()||(A===suppliers&&venOff())?\"\":A.filter(isAct).map(partyOpt).join(\"\")"), "supplier / customer lists carry the GSTIN label");
assert.ok(app.includes('<datalist id="ppl-sups">${(venOff()?[]:suppliers).map(partyOpt)'), "planning vendor list too");
assert.ok(app.includes('<datalist id="tl-dl-cust">${customers.map(partyOpt)'), "Tally link lists too");
assert.ok(app.includes('<select id="p-sup" data-pkind="sup">') && app.includes('"Choose supplier",x=>partyIdx("sup").get(key(x)))'), "PO supplier dropdown shows GSTIN under each name");
assert.ok(app.includes('<select id="bkp-party" data-pkind='), "bank statement party pick too");
assert.ok(app.includes('class="note acsub"'), "suggestion list shows the second line");
// hint under the box after picking
for (const l of ["suppliers", "custnames", "ppl-sups", "tl-dl-cust", "tl-dl-sup"]) assert.ok(new RegExp(`\\b"?${l.replace(/-/g, "\\-")}"?:"(sup|cust)"`).test(app), `${l} is a party list`);
assert.ok(app.includes("function pgHint(el)") && app.includes("pgScan(R1)"), "hint drawn for new boxes from the shared observer");
assert.ok(/function pgScan\(R\)\{R\.forEach\(n=>/.test(app), "only added nodes are looked at (speed rule)");
assert.ok(app.includes("partyIdx(kind).get(key(v))"), "lookup through a name index, not a scan per box");
assert.ok(app.includes("have this name:") && app.includes("Not in ${who} master"), "same name twice / not in master are flagged");
assert.ok(app.includes('list="suppliers" data-pghint'), "PO supplier name box gets the hint");
// partyPlace picks the town from the address when City is empty
const src = app.slice(app.indexOf("function partyPlace(x)"), app.indexOf("const partySub="));
const partyPlace = new Function(src + ";return partyPlace")();
assert.equal(partyPlace({ addr: "B/1, SR.NO.101,\nNEHRU NAGAR, PIMPRI, PUNE\nPUNE - 411018, Maharashtra, INDIA" }), "PUNE");
assert.equal(partyPlace({ city: "Chakan", addr: "x" }), "Chakan");
assert.equal(partyPlace({ addr: "Plot 88, GIDC Vapi,\nVAPI - 396195, Gujarat, INDIA" }), "VAPI");
assert.equal(partyPlace({}), "");
console.log("partygst ok");
