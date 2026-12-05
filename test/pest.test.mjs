// node test/pest.test.mjs : the running month's expected payout in MY ZT: only when the Director turned it on, only the caller's own row,
// with the "so far" amount of each day; a Friday reminder from 10 am (India time), once a Friday
import assert from "node:assert/strict";
import { pestOf, pgOn } from "../netlify/ess.mjs";
assert.equal(pgOn({}, "pout"), false, "MY ZT payout parts are held back for everyone until Admin, Director or HR turns the Payout page on");
assert.equal(pgOn({ mypg: { pout: 1 } }, "pout"), true, "turned on for one employee");
import { newsItems, newsDiff } from "../netlify/essnews.mjs";
const est = { id: "est-P1-2026-12", m: "2026-12", day: "2026-12-04", at: "2026-12-04T06:00:00Z", tgt: 3000000,
  per: { e1: { now: 1250.4, pace: 4100, tgt: 6200, s: 2480, by: "prod" }, e2: { now: 900, pace: 2000, tgt: null, s: null, by: "" } },
  hist: { e1: { "01": 0, "02": 400, "03": 800, "04": 1250 }, e2: { "04": 900 } } };
assert.equal(pestOf({ est: false }, est, "e1", "2026-12"), null, "switched off: nothing");
assert.equal(pestOf({ est: true }, est, "e1", "2026-11"), null, "another month: nothing");
assert.equal(pestOf({ est: true }, est, "e9", "2026-12"), null, "not in the estimate: nothing");
const p = pestOf({ est: true }, est, "e1", "2026-12");
assert.deepEqual([p.now, p.pace, p.tgt, p.s, p.by], [1250, 4100, 6200, 2480, "prod"]);
assert.deepEqual(p.days.at(-1), ["2026-12-04", 1250]); assert.equal(p.days.length, 4);
assert.ok(!JSON.stringify(p).includes("e2"), "no one else's figures");
assert.equal(p.sale, 3000000, "the month's sales target is shown (owner 2026-12-05: \"LET US WRITE TARGET SET AMOUNT ALSO FOR THE EMPLOYEES\")");
assert.equal(pestOf({ est: true }, est, "e2", "2026-12").tgt, null, "no target typed");
// Friday reminder
const D = { pest: p }, fri = "2026-12-04", thu = "2026-12-03";
assert.equal(newsItems(D, thu, 12).filter((i) => i.key.startsWith("pest:")).length, 0, "not on Thursday");
assert.equal(newsItems(D, fri, 9).filter((i) => i.key.startsWith("pest:")).length, 0, "not before 10 am");
const I = newsItems(D, fri, 10).filter((i) => i.key.startsWith("pest:"));
assert.equal(I.length, 1); assert.equal(I[0].t, "pout", "opens the Payout tab"); assert.match(I[0].title, /₹1,250/); assert.match(I[0].body, /₹4,100.*₹6,200/);
const snap = newsDiff(null, newsItems(D, fri, 9)).snap; const out = newsDiff(snap, newsItems(D, fri, 10)).out;
assert.equal(out.length, 1, "pops up once at 10 am"); assert.equal(newsDiff(newsDiff(snap, newsItems(D, fri, 10)).snap, newsItems(D, fri, 11)).out.length, 0, "only once that Friday");
console.log("pest ok");
