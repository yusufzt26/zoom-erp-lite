// node test/fromstore.test.mjs : request lines closed "From store" / "Not needed" leave the balance to order, and tell the requester and the store
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { alertsFor, eligible } from "../netlify/telegram.mjs";
const src = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return src.slice(i, j); };
const line = a => { const i = src.indexOf(a); assert.ok(i >= 0, a); return src.slice(i, src.indexOf("\n", i)); };
const body = [line("const key="), line("function rqUsed("), line("  if(key(pl.unit"), cut("function reqBal(r){", "/* request finished")].join("\n");
const f = new Function("saved", "acceptedSoFar", "const KEYM=new Map();const rqText=l=>l.item||'',poKgUnit=()=>false,reqPOs=r=>saved.filter(p=>p.reqNo===r.no);\n" + body + "\nreturn {reqBal};");
const saved = [{ no: "P1", reqNo: "148", lines: [{ desc: "Guide pillar", qty: 4, unit: "NOS", rq: 0, rqNo: "148" }] }];
const F = f(saved, () => 0);
const r = { no: "148", lines: [{ item: "Guide pillar", qty: 4 }, { item: "Ejector pin", qty: 20, store: { q: 20, how: "store", slip: 1012 } }, { item: "Locating ring", qty: 2, store: { q: 1, how: "none" } }] };
assert.deepEqual(F.reqBal(r).map(x => x.toOrder), [0, 0, 1], "store qty is taken off the balance; a part store qty leaves the rest");
assert.equal(F.reqBal(r)[1].store, 20);
// alerts: requester + store team, only for lines newly marked; not to the person who did it
const M = { users: [{ name: "Ravi", rights: ["v2", "req.create"] }, { name: "Store", rights: ["v2", "stock.issue"] }, { name: "Buyer", rights: ["v2", "po.create"] }] };
const before = { no: "148", by: "Ravi", status: "PO approved", lines: [{ item: "Guide pillar", qty: 4 }, { item: "Ejector pin", qty: 20, unit: "NOS" }, { item: "Locating ring", qty: 2 }] };
const at = "2026-12-06T10:00:00Z";
const after = { ...before, job: "ZT2381", lines: [before.lines[0], { ...before.lines[1], store: { q: 20, how: "store", by: "Buyer", at, slip: 1012 } }, { ...before.lines[2], store: { q: 2, how: "none", by: "Buyer", at } }] };
let a = alertsFor("reqs", before, after, M, "Buyer");
assert.deepEqual(a.map(x => x.k), ["my_req", "store_issue"]);
assert.deepEqual(a[0].to, ["Ravi"]); assert.deepEqual(a[1].to, ["Store"]);
assert.match(a[0].text, /IS-1012/); assert.match(a[0].text, /Not needed, no PO: Locating ring 2/); assert.match(a[1].text, /Hand over to Ravi: Ejector pin 20 NOS/);
assert.equal(alertsFor("reqs", after, after, M, "Buyer").length, 0, "no alert again on the next save");
// a request closing at the same time still sends both its usual and the store alerts; not-needed only: no store alert
a = alertsFor("reqs", before, { ...after, lines: [before.lines[0], before.lines[1], after.lines[2]] }, M, "Buyer");
assert.deepEqual(a.map(x => x.k), ["my_req"]);
assert.ok(eligible(M.users[1]).includes("store_issue") && !eligible(M.users[2]).includes("store_issue"));
// a line not in ERP stock ("other") also goes to the store to hand over (owner 2026-12-07); handing over later sends nothing new
const oth = { ...before, lines: [before.lines[0], { ...before.lines[1], store: { q: 20, how: "other", by: "Buyer", at } }, before.lines[2]] };
a = alertsFor("reqs", before, oth, M, "Buyer");
assert.deepEqual(a.map(x => x.k), ["my_req", "store_issue"]);
assert.match(a[1].text, /From store for <b>Purchase request 148/); assert.match(a[1].text, /Handed over/);
const gave = { ...oth, lines: oth.lines.map(l => l.store ? { ...l, store: { ...l.store, gv: { by: "Store", at, to: "Ravi" } } } : l) };
assert.equal(alertsFor("reqs", oth, gave, M, "Store").length, 0, "Handed over sends no new alert");
// waiting list: store lines stay until handed over; not-needed lines never wait
const sw = new Function("me", "has", "slips", "inPlant", "saveReqs", "saveSlips", "reqs", cut("const stWait=", "function reqStoreChip(") + "\nreturn {stWait,storeWait,storeWaitSee,storeGive};");
const rq = [{ no: "150", by: "Ravi", status: "Closed", lines: [{ item: "Ejector pin", qty: 20, store: { q: 20, how: "store", by: "Buyer", at, slip: 1012 } }, { item: "Spring", qty: 4, store: { q: 4, how: "other", by: "Buyer", at } }, { item: "Bolt", qty: 2, store: { q: 2, how: "none" } }] },
  { no: "151", by: "Anil", status: "Cancelled", lines: [{ item: "X", qty: 1, store: { q: 1, how: "store" } }] }];
const sl = [{ type: "Issue", no: 1012, to: "Ravi", lines: [] }];
let rights = ["stock.issue"], me = { name: "Store" }, saves = 0;
const W = sw(me, k => rights.includes(k), sl, () => true, () => saves++, () => saves++, rq);
assert.deepEqual(W.storeWait().map(x => x.l.item), ["Ejector pin", "Spring"], "closed request still waits; not needed and cancelled do not");
rights = []; assert.equal(W.storeWaitSee().length, 0, "others see only their own lines"); me.name = "Ravi";
assert.equal(W.storeWaitSee().length, 2, "requester sees own lines"); me.name = "Store"; rights = ["po.create"]; assert.equal(W.storeWaitSee().length, 2, "purchaser sees all");
assert.equal(W.storeGive([{ r: rq[0], i: 0 }], ""), 0, "only the store can hand over");
rights = ["stock.issue"];
assert.equal(W.storeGive([{ r: rq[0], i: 0 }], "Mahesh"), 1);
assert.equal(rq[0].lines[0].store.gv.to, "Mahesh"); assert.equal(sl[0].to, "Mahesh", "issue slip follows the person it was given to");
assert.equal(W.storeGive([{ r: rq[0], i: 1 }], ""), 1); assert.equal(rq[0].lines[1].store.gv.to, "Ravi", "blank = the requester");
assert.equal(W.storeWait().length, 0); assert.ok(saves >= 2);
console.log("fromstore: ok");
