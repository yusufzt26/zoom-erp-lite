// node test/posent.test.mjs : "✓ Sent to supplier" on a PO + ticks in the To send list (owner 2026-12-28, for Purchase)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const m = app.match(/const poToSend=(s=>[^;]+);/); assert.ok(m, "poToSend");
const G = new Set(["J/3"]);
const f = new Function("poHasGrn", "return " + m[1])(p => G.has(p.no));
const P = (no, x = {}) => ({ no, status: "Approved", ...x });
assert.equal(f(P("J/1")), true, "approved, not sent: to send");
assert.equal(f(P("J/2", { sentAt: "2026-12-28" })), false, "marked sent");
assert.equal(f(P("J/3")), false, "a GRN against it means it was sent");
assert.equal(f(P("J/4", { recv: "Partly received" })), false);
assert.equal(f(P("J/5", { closed: true })), false);
assert.equal(f(P("J/6", { status: "Pending approval" })), false);
// every "to send" count uses the same rule
assert.ok(app.includes("send:s=>poToSend(s),mat:"), "To send tab");
assert.ok(app.includes('const L=IP(saved).filter(poToSend);add(L.length,"Approved POs to send"'), "Home work card");
assert.ok(app.includes("saved.filter(p=>pl(p)&&poToSend(p))"), "Waiting on me");
assert.ok(app.includes("if(p.sentAt||p.recv||poHasGrn(p))return[5,"), "flow bar");
// buttons, undo with a question, history kept
assert.ok(app.includes('id="btn-po-sent"') && app.includes('id="btn-po-unsent"'));
assert.ok(app.includes('$("#btn-po-sent").onclick=()=>{if(po)poMarkSent(po,"")};'));
assert.ok(/btn-po-unsent"\).onclick=[^\n]*zAsk\(/.test(app), "undo asks first");
assert.ok(app.includes('recordPO("Approved","Sent to vendor taken back"'), "undo is kept in history");
// ticks, no select-all
assert.ok(app.includes('data-ssel="${esc(s.no)}"'));
assert.ok(!/id="saved-sent-all"/.test(app), "no tick-all for sent");
assert.ok(/function poMarkSentMany\(\)[^]{0,120}zAsk\(/.test(app), "marking many asks first");
console.log("posent ok");
