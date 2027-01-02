// node test/shopmsg.test.mjs : 💬 message from the HOD board to the shop PC / MY ZT job card, with 👁 Seen / ↩ reply back (owner 2027-01-02)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { msgOf, msgTxt } from "../netlify/ess.mjs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const ess = readFileSync(new URL("../netlify/ess.mjs", import.meta.url), "utf8");
const fl = readFileSync(new URL("../public/floor.html", import.meta.url), "utf8");
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
// no message = nothing on the card
assert.deepEqual(msgOf({}, null), {});
assert.deepEqual(msgOf({ msg: { t: "  " } }, null), {});
// the reply counts only for the same message; a new text (new at) asks for Seen again
const s = { msg: { t: "Special threads NPT / BSPT / UNC", by: "VISHWAS", at: "2027-01-02T10:00:00Z" } };
assert.deepEqual(msgOf(s, null), { msg: { t: s.msg.t, by: "VISHWAS", at: s.msg.at } });
assert.equal(msgOf(s, { mr: { of: s.msg.at, seen: { n: "Mustakim" } } }).mr.seen.n, "Mustakim");
assert.equal(msgOf(s, { mr: { of: "2027-01-01T00:00:00Z", seen: { n: "Mustakim" } } }).mr, undefined);
assert.equal(msgTxt("  ok   done \n"), "ok done");
assert.equal(msgTxt("x".repeat(300)).length, 200);
// server: shop PC steps + machine jobs carry it; floor/act and ess/mjob take seen / reply without touching Start / Done
assert.ok(ess.includes("...msgOf(s, a), late:"), "shop PC plan steps carry the message");
assert.ok(ess.includes("Object.assign(j, msgOf(s, a))"), "machine jobs carry the message");
assert.equal((ess.match(/\["start", "hold", "done", "seen", "reply"\]/g) || []).length, 2, "both routes accept seen / reply");
assert.ok(ess.includes("await msgPut(e, job, act, b, `${u.name} for ${label(e)}`, u.name)") && ess.includes("await msgPut(e, job, act, b, by, \"\")"));
// ERP: 💬 on every Department work row, message + seen / reply under the step, step window too
assert.ok(app.includes("${pplHodMsgBtn(s,id)}${pplHodGtBtn(s,id)}"));
assert.ok(app.includes(`<tr class="pplmsgr"><td></td><td colspan="${"$"}{MC?5:4}">${"$"}{pplMsgHTML(s)}</td></tr>`), "message on its own line under the row");
assert.ok(app.includes('const hm=t.closest("[data-hodmsg]")'));
assert.ok(app.includes('idx("opj:a",opjs,'), "seen / reply looked up through an index, not a scan per row");
// pages
assert.ok(fl.includes("${j.msg?msgH(j):\"\"}") && fl.includes('api("floor/act",b);toast(a==="seen"'));
assert.ok(my.includes("${j.msg?mjMsg(j):\"\"}") && my.includes("data-mjms"));
console.log("ok");
