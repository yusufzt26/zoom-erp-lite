// node test/reqfix.test.mjs : Purchase corrects request lines before the PO; the requester's words are kept and the requester is told
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { alertsFor } from "../netlify/telegram.mjs";
const src = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const line = a => { const i = src.indexOf(a); assert.ok(i >= 0, a); return src.slice(i, src.indexOf("\n", i)); };
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return src.slice(i, j); };
// snapshot + diff
const f = new Function(line("const rqText=") + "\n" + line("const rqSnap=") + "\n" + cut("function rqDiff(", "function rqOrgNote(") + "\nreturn {rqSnap,rqDiff};");
const { rqSnap, rqDiff } = f();
const l = { desc: "Ejecter pin 6mm long", qty: 20, unit: "NOS", x: { "Part No.": "" } }, org = rqSnap(l);
Object.assign(l, { desc: "Ejector pin 6 x 200 mm", qty: 24, x: { "Part No.": "EP-06-200" } });
assert.deepEqual(rqDiff(org, rqSnap(l)).map(c => c.f), ["Description", "Part No.", "Qty"]);
assert.equal(rqDiff(org, org).length, 0);
// old POs matched by name still find a line renamed by Purchase (requester's words in l.org)
const body = [line("const key="), line("function rqUsed("), line("  if(key(pl.unit"), cut("function reqBal(r){", "/* request finished")].join("\n");
const g = new Function("saved", "acceptedSoFar", "const KEYM=new Map();const rqText=l=>l.desc||'',poKgUnit=()=>false,reqPOs=r=>saved.filter(p=>p.reqNo===r.no);\n" + body + "\nreturn {reqBal};");
const R = { no: "9", lines: [{ desc: "Ejector pin 6 x 200 mm", qty: 20, org: { desc: "Ejecter pin 6mm long" } }] };
assert.equal(g([{ no: "P1", reqNo: "9", lines: [{ desc: "Ejecter pin 6mm long", qty: 20 }] }], () => 0).reqBal(R)[0].toOrder, 0);
// the UI: button for po.create on open requests, lines on a PO stay locked, Make PO / Close finish the correction
assert.match(src, /const canFixReq=r=>!!me&&!!r&&has\("po\.create"\)&&reqs\.includes\(r\)&&REQ_OPEN\.includes\(r\.status\)/);
assert.match(src, /id="btn-q-fix"/); assert.match(src, /onPO\.get\(i\)>0\.0001/);
assert.match(src, /\$\("#btn-q-ponow"\)\.onclick=\(\)=>\{rqFixEnd\(\);poNow\(cur\)\}/);
assert.ok(readFileSync(new URL("../public/index.html", import.meta.url), "utf8").includes('id="btn-q-fix"'), "run build.sh");
// alert: once, when the correction is done, to the requester only
const M = { users: [{ name: "Niksal", rights: ["v2", "req.create"] }, { name: "Buyer", rights: ["v2", "po.create"] }] };
const b = { no: "148", by: "Niksal", status: "Approved", lines: [] };
const e = { id: "s1", by: "Buyer", ch: [{ i: 0, f: "Description", from: "Ejecter pin", to: "Ejector pin 6 x 200" }, { i: 1, f: "Qty", from: 4, to: 6 }] };
assert.equal(alertsFor("reqs", b, { ...b, fixLog: [e] }, M, "Buyer").length, 0, "no alert while still correcting");
const a = alertsFor("reqs", { ...b, fixLog: [e] }, { ...b, fixLog: [{ ...e, done: true }] }, M, "Buyer");
assert.deepEqual(a.map(x => [x.k, x.to]), [["my_req", ["Niksal"]]]);
assert.match(a[0].text, /Line 1 description: Ejecter pin → Ejector pin 6 x 200/); assert.match(a[0].text, /Line 2 qty: 4 → 6/);
assert.equal(alertsFor("reqs", { ...b, fixLog: [{ ...e, done: true }] }, { ...b, fixLog: [{ ...e, done: true }] }, M, "Buyer").length, 0);
// Make PO (where Purchase works): a Correct button on each line opens the request at that line, Done goes back to Make PO
assert.match(src, /canFixReq\(b\.x\.r\)\?` <button class="linkbtn" type="button" data-bfix/);
assert.match(src, /if\(btn\.dataset\.bfix!=null\)\{rqFixFrom\(b\.x\.r,b\.x\.i\);return\}/);
assert.match(src, /if\(back==="buy"\)show\("buy"\)/);
console.log("reqfix: ok");
