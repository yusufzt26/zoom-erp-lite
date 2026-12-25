// node test/cleardash.test.mjs : Dashboard > "To clear and status": what waits on a person (from their rights) and their own work waiting on others, by age
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i > 0 && j > i, "missing " + a); return app.slice(i, j) };
const one = a => { const i = app.indexOf(a); assert.ok(i > 0, "missing " + a); return app.slice(i, app.indexOf("\n", i)) };
const code = one("function poCur(") + "\n" + one("function poPendAppr(") + "\n" + cut("const stWait=", "/* X=[{r,i}]") + "\n" + cut("const AGES=", "function ageBars(");
const P = ["d10", "today", "inPlant", "reqs", "saved", "grns", "rgps", "fups", "deals", "sorders", "jobs", "jwins", "mreqs", "capa", "invoices", "has", "can", "canCheckReq", "canApproveReq", "REQ_DIRECT",
  "pendToOrder", "hAt", "pendingLines", "soStatus", "jwOutPend", "jwSentUnbilled", "mrInMy", "mrOpen", "mrAmHod", "mrHodWait", "mrToClose", "pmDueList", "reqPOs", "invDue", "me", "capaInPl", "pdiQcRows", "pdiSalesRows", "pjCustOk", "salSimple"];
const mk = o => new Function(...P, code + "return{clearItems,ageOf,ageIx,getMe:()=>me}")(...P.map(k => k === "salSimple" ? (o[k] || (() => false)) : o[k]));
const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10) };
const base = rights => ({
  d10: s => String(s || "").slice(0, 10), today: () => new Date().toISOString().slice(0, 10), inPlant: () => true,
  reqs: [], saved: [], grns: [], rgps: [], fups: [], deals: [], sorders: [], jobs: [], jwins: [], mreqs: [], capa: [], invoices: [],
  has: r => rights.includes(r), can: v => rights.includes("page." + v), canCheckReq: r => rights.includes("req.check") && r.status === "Submitted", canApproveReq: () => false, REQ_DIRECT: false,
  pendToOrder: () => [], hAt: (p, a) => ((p.history || []).find(h => h.action === a) || {}).at || "", pendingLines: p => p.lines || [], soStatus: s => s.st, jwOutPend: () => [], jwSentUnbilled: () => 0,
  mrInMy: () => true, mrOpen: r => r.status === "Open" || r.status === "Working", mrAmHod: () => false, mrHodWait: r => !!r.hod && !r.hodOk && !r.closed, mrToClose: r => r.status === "Done" && !!r.cl && !r.closed, pmDueList: () => [], reqPOs: () => [], invDue: x => x.due || 0, me: { name: "Boss" }, pdiQcRows: () => [], pdiSalesRows: () => [], pjCustOk: () => false, capaInPl: () => true
});
const kinds = G => Object.fromEntries(G.map(g => [g.k, g.ds.length]));

// ages fall into 0-2, 3-7, 8-15 and over 15 days
{ const F = mk(base([])); assert.equal(F.ageOf(day(0)), 0); assert.equal(F.ageOf(day(9)), 9); assert.equal(F.ageOf(""), 0);
  assert.deepEqual([0, 2, 3, 7, 8, 15, 16, 400].map(F.ageIx), [0, 0, 1, 1, 2, 2, 3, 3]) }

// a staff member: requests sent back wait on them; requests with the HOD / Purchase, their maintenance requests and CAPAs wait on others
{ const o = base(["req.create"]);
  o.reqs = [{ by: "Niksal", status: "Sent back", subAt: day(9) }, { by: "Niksal", status: "Submitted", subAt: day(1) }, { by: "Niksal", status: "Approved", apprAt: day(20) }, { by: "Other", status: "Submitted", subAt: day(1) }];
  o.mreqs = [{ by: "Niksal", status: "Open", at: new Date().toISOString() }, { by: "Niksal", status: "Done" }];
  o.capa = [{ by: "Niksal", status: "Working", date: day(4) }, { by: "Niksal", status: "Closed", date: day(4) }];
  const F = mk(o), C = F.clearItems({ name: "Niksal" });
  assert.deepEqual(kinds(C.on), { "My requests sent back": 1 });
  assert.deepEqual(kinds(C.wait), { "Requests with HOD": 1, "Requests with Purchase": 1, "Maintenance requests": 1, "CAPAs raised, with QC": 1 });
  assert.deepEqual(C.wait.find(g => g.k === "Requests with Purchase").ds, [20]);
  assert.equal(F.getMe().name, "Boss", "the viewer is put back after working it out") }

// maintenance HOD confirm and closing (owner 2026-12-02): the HOD confirms, the raiser checks the work and closes; Done before this needs nothing
{ const o = base([]);
  o.mreqs = [{ by: "Niksal", hod: "MK", status: "Open", at: day(1) }, { by: "Niksal", hod: "MK", hodOk: { by: "MK" }, status: "Done", cl: 1, doneAt: day(2) }, { by: "Niksal", status: "Done", doneAt: day(5) }, { by: "Niksal", hod: "MK", status: "Done", cl: 1, closed: { by: "Niksal" } }];
  const N = mk(o).clearItems({ name: "Niksal" });
  assert.deepEqual(kinds(N.on), { "Maintenance: check and close": 1 });
  assert.deepEqual(kinds(N.wait), { "Maintenance requests": 1, "Maintenance: HOD to confirm": 1 });
  const H = mk({ ...o, mrAmHod: r => r.hod === "MK" }).clearItems({ name: "MK" });
  assert.deepEqual(kinds(H.on), { "Maintenance: confirm as HOD": 1 }) }

// HOD, PO approver, store, accounts, maintenance team and QC each see their own queue
{ const o = base(["req.check", "po.approve", "grn.create", "rgp.manage", "acct.book", "mnt.edit", "qc.edit"]);
  o.reqs = [{ by: "A", status: "Submitted", subAt: day(3) }, { by: "A", status: "Approved" }];
  o.saved = [{ status: "Pending approval", history: [{ action: "Sent for approval", by: "P", at: day(2) }] }, { status: "Approved", lines: [1], approvedAt: day(30) }, { status: "Approved", lines: [], approvedAt: day(30) }, { status: "Approved", closed: true, lines: [1] }];
  o.rgps = [{ status: "Open", date: day(5) }, { status: "Closed", date: day(5) }];
  o.grns = [{ status: "With accounts", createdAt: day(16) }, { status: "Booked" }];
  o.mreqs = [{ type: "Breakdown", status: "Open", at: day(0) }, { type: "Electrical", status: "Working", at: day(4), by: "Me" }, { type: "Breakdown", status: "Done" }];
  o.pmDueList = () => [{ left: -2, due: day(2) }, { left: 5, due: day(-5) }];
  o.capa = [{ status: "Open", date: day(1), by: "Me" }, { status: "Closed" }];
  const C = mk(o).clearItems({ name: "Me" });
  assert.deepEqual(kinds(C.on), { "Requests to approve": 1, "POs to approve": 1, "POs: material to receive": 1, "Challans not back yet": 1, "GRNs to book": 1, "Breakdowns to repair": 1, "Other repairs to finish": 1, "PM due": 1, "CAPAs to act on": 1 });
  assert.deepEqual(kinds(C.wait), {}, "maintenance and QC people do not see their own reports as waiting on others") }

// lines given from store wait on the store (owner 2026-12-07) and show to the requester and to the purchaser who marked them
{ const o = base([]), st = { q: 2, how: "store", by: "Buyer", at: day(3) + "T10:00:00Z" };
  o.reqs = [{ no: "1", by: "Ravi", status: "Closed", lines: [{ item: "Pin", store: st }, { item: "Bush", store: { ...st, gv: { by: "Store", at: day(1), to: "Ravi" } } }, { item: "Bolt", store: { ...st, how: "none" } }] }];
  o.has = k => k === "stock.issue"; let C = mk(o).clearItems({ name: "Store" }); assert.deepEqual(kinds(C.on), { "Store: items to hand over": 1 });
  o.has = () => false; C = mk(o).clearItems({ name: "Ravi" }); assert.deepEqual(kinds(C.wait), { "Requests: collect from store": 1 });
  o.has = k => k === "po.create"; C = mk(o).clearItems({ name: "Buyer" }); assert.equal(kinds(C.wait)["Given from store, not handed over"], 1) }

// the dashboard puts the section first, keeps going if it fails, and counts HR, QC and maintenance work
assert.ok(app.includes("cs=clearSec(u,self,a)}catch(e)"));
// owner 2026-12-22 (all HODs, less scrolling): attendance tile in the same row as the to-clear tiles, empty charts left out, tiles beside charts
assert.ok(app.includes("const ch=[C.on.length&&chartBox(") && app.includes("C.wait.length&&chartBox(") && app.includes(".filter(Boolean);\n  return dsecB(\"Today\""));
assert.ok(app.includes("function dsecB(title,note,tiles,ch)") && app.includes("function dsecJoin(L)") && app.includes(".dsecb{display:grid;"));
assert.ok(app.includes('S("Maintenance",') && app.includes('S("QC: CAPA",') && app.includes('S("HR: cash book",'));
assert.ok(app.includes('add("Cash book entries"') && app.includes('add("Maintenance jobs done"') && app.includes('add("CAPAs raised"'));
assert.ok(!app.includes('A(on,"Jobs past due date"'), "old job cards are not on the to-clear chart (owner 2026-12-22)");
assert.ok(app.includes('<i hidden data-dz="1"></i>') && app.includes('!c.includes(\'data-dz="1"\')'), "empty charts left out of My dashboard (owner 2026-12-22)");
console.log("cleardash ok");
