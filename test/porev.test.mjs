// node test/porev.test.mjs : "Revise PO": an approved PO changed under the same number as Rev 1, 2… (changes list, approval merge, watermark)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i > 0 && j > i, "missing " + a); return app.slice(i, j) };
const code = cut("function poCur(", "const poRepMark=");
const F = new Function("po", "acceptedSoFar", "fmt", "fmt0", "dmy", "toast", "store", "renderPO", code + "\nreturn{poCur,poEdit,poPendAppr,poMark,poRevChanges,poRevFinal,poPrevLines,poOldVer,poVerDate};")(
  null, () => 0, n => (+n).toFixed(2), n => String(+n), d => d, () => {}, { set() {} }, () => {});
const L = (desc, qty, rate) => ({ desc, qty, rate, dis: 0, tax: 18, unit: "NOS" });
const old = { no: "Z/2056/26-27", status: "Approved", approvedBy: "Yusuf", approvedAt: "2026-11-21", sentAt: "2026-11-21", total: 40000, needBy: "2026-12-10",
  recv: "Partly received", closedNote: "x", payRef: "keep me", lines: [L("Guide pillar", 20, 850), L("Guide bush", 20, 420), L("Ejector pin", 50, 95)],
  history: [{ action: "Approved" }, { action: "Sent to vendor by mail" }] };
// draft revision: line 2 balance cancelled, line 3 re-rated, new line 4
const rv = JSON.parse(JSON.stringify(old));
Object.assign(rv, { rvOn: true, rev: 1, rvWhy: "Design change", rvBy: "Purchase", rvDate: "2026-12-02", rvPrevAt: "2026-11-21", rvH0: 2, rvBase: JSON.parse(JSON.stringify(old.lines)), rvBaseNeed: "2026-12-10", status: "Pending approval" });
rv.lines[1].qty = 0; rv.lines[1].cnl = true; rv.lines[2].rate = 90; rv.lines.push(L("Return pin", 8, 310));
rv.history = old.history.concat([{ action: "Revision 1 started" }, { action: "Revision 1 sent for approval" }]);
const ch = F.poRevChanges(rv);
assert.deepEqual(ch, ["Line 2 Guide bush: balance cancelled, qty 20 → 0", "Line 3 Ejector pin: rate 95.00 → 90.00", "Line 4 Return pin: new line, 8 NOS at 310.00"]);
assert.match(F.poMark(rv), /^REV 1 · PENDING APPROVAL$/);
assert.equal(F.poMark({ status: "Draft" }), "DRAFT · NOT VALID UNTIL APPROVED");
// the list record stays approved; the revision rides along in rvd
const rec = Object.assign({}, old, { rvd: rv });
assert.equal(F.poCur(rec), rv); assert.equal(F.poPendAppr(rec), true); assert.equal(F.poPendAppr(old), false);
assert.equal(F.poEdit(rec).rvOn, true); assert.notEqual(F.poEdit(rec), rv);
// approval: lines and header from the revision, everything else (receipts, payments) from the record; Rev 0 kept in revs
const ap = Object.assign(JSON.parse(JSON.stringify(rv)), { approvedBy: "Director", approvedAt: "2026-12-02", sig: "S", total: 30000, status: "Approved" });
ap.history.push({ action: "Revision 1 approved" });
const f = F.poRevFinal(rec, ap);
assert.equal(f.rvd, undefined); assert.equal(f.status, "Approved"); assert.equal(f.rev, 1); assert.equal(f.approvedBy, "Director"); assert.equal(f.total, 30000);
assert.equal(f.lines.length, 4); assert.equal(f.recv, "Partly received"); assert.equal(f.payRef, "keep me"); assert.equal(f.sentAt, undefined);
assert.equal(f.rvOn, undefined); assert.equal(f.rvBase, undefined);
assert.deepEqual(f.revs.map(r => [r.rev, r.approvedBy, r.total, r.lines.length]), [[0, "Yusuf", 40000, 3]]);
assert.deepEqual(f.history.map(h => h.action), ["Approved", "Sent to vendor by mail", "Revision 1 started", "Revision 1 sent for approval", "Revision 1 approved"]);
// approved Rev 1 still lists its changes against Rev 0 (for the PDF)
assert.deepEqual(F.poRevChanges(f), ch);
assert.deepEqual(F.poRevChanges({ ...f, lines: f.lines.map(l => ({ ...l })), revs: [...f.revs, { lines: f.lines }] }), []);
// PO list: the replaced version rebuilt as its own row, linked to the current one; revised PO dated by its revision
const o0 = F.poOldVer(f, 0);
assert.equal(o0.total, 40000); assert.equal(o0.lines.length, 3); assert.equal(o0.approvedBy, "Yusuf"); assert.equal(o0.rev, undefined);
assert.equal(o0.repBy, 1); assert.equal(o0.repAt, "2026-12-02"); assert.equal(o0.recv, undefined); assert.equal(o0.revs, undefined);
assert.equal(F.poOldVer(f, 1), null);
assert.equal(F.poVerDate({ ...f, date: "2026-11-20" }), "2026-12-02"); assert.equal(F.poVerDate({ ...f, date: "2026-11-20" }, 0), "2026-11-20");
// GUARD (Revise PO went missing twice, owner 2026-12-06): the button, its handler and who sees it must stay in the app and in the built page
for (const src of [app, readFileSync(new URL("../public/index.html", import.meta.url), "utf8")]) {
  assert.match(src, /<button class="btn" id="btn-po-rev"[^>]*>Revise PO<\/button>/, "Revise PO button missing from the PO toolbar");
  assert.match(src, /\$\("#btn-po-rev"\)\.onclick=/, "Revise PO button has no click handler");
  assert.match(src, /\$\("#btn-po-rev"\)\.hidden=!\(sv&&st==="Approved"&&!po\.rvOn&&!sv\.rvd&&!sv\.closed&&poCanRev\(\)\)/, "Revise PO show rule changed");
}
const canRev = cut("const poCanRev=", "\n");
const CR = rights => new Function("has", canRev + ";return poCanRev")(r => rights.includes(r))();
assert.equal(CR(["po.create"]), true, "Purchase can revise"); assert.equal(CR(["po.approve"]), true, "approver (Director) can revise"); assert.equal(CR(["po.view"]), false);
console.log("porev: ok");
