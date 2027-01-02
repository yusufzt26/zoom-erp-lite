// node test/poutjoinleave.test.mjs : payout of people who join or leave in the month (owner 2026-12-29: Sudeep Nimbal left 9 Dec and got a
// full month's payout for 8 / 8 days) and At target / Earned now following attendance (owner "all 3 yes"). Sample people only.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
new Function(readFileSync(new URL("../public/hr-calc.js", import.meta.url), "utf8"))();
const H = globalThis.HRC, src = readFileSync(new URL("../app.html", import.meta.url), "utf8");
// 1. the month marks working days before joining / after leaving (wd), not weekly offs
const R = H.month("2026-12", { emp: { code: "X", dol: "2026-12-09" }, rec: { d: {} }, hols: [], sal: { type: "Monthly", rate: 26000 }, upto: "2026-12-31" });
const na = R.days.filter(x => x.st === "NA");
assert.equal(na.length, 22, "10 to 31 December not on the rolls");
assert.equal(na.filter(x => x.wd).length + R.sum.workDays, R.days.filter(x => x.st === "NA" ? x.wd : !x.off).length, "wd only on days that are not off");
assert.ok(na.filter(x => x.wd).length < na.length, "weekly offs after leaving are not working days");
// 2. poutAuto counts them in the payout days from December 2026 on; earlier months keep the old count
const auto = src.slice(src.indexOf("function poutAuto("), src.indexOf("\n/* Plant 2 VMC", src.indexOf("function poutAuto(")));
assert.match(src, /const POUT_NA_FROM="2026-12",poutNaRule=\(pl,m\)=>m>=POUT_NA_FROM;/);
assert.match(auto, /naW=R&&naRule\?R\.days\.filter\(x=>x\.st==="NA"&&x\.wd\)\.length:0/);
assert.match(auto, /const tot=S\?S\.workDays\+naW:0,/);
assert.match(auto, /fut:S\?S\.coming\+S\.notMarked:0/);
// 3. the estimate takes the days missed so far and assumes the rest are worked (no more act = tot for everyone)
const fc = src.slice(src.indexOf("function poutFcast("), src.indexOf("function poutSnap("));
assert.match(fc, /const people=A\.people\.map\(p=>\{const q=Object\.assign\(\{\},p,\{act:p\.act\+p\.fut,pay:p\.pay\+p\.fut\}\);/);
assert.doesNotMatch(fc, /act:p\.tot/);
// 4. with the Plant 2 rule: one weightage worth 6,906; a leaver with 8 of 27 days gets 2,046 and no attendance points
// (before: 8 / 8 days = full share + 2 points); a person absent half the month gets half, the rest is shared back
const people = [{ id: "L", w: 1, tot: 27, act: 8 }, { id: "F", w: 2, tot: 26, act: 26 }, { id: "A", w: 2, tot: 26, act: 13 }];
const pot = { potFix: { cpp: 6906 * 5 / 3, ipp: 6906 * 5 * 2 / 3 } };
const P = H.payout({ ...pot, people }, {}, "P2");
assert.equal(P.val, 6906);
assert.equal(P.rows.L.pts, 0); assert.equal(Math.round(6906 * 8 / 27), 2046);
assert.equal(P.rows.L.amt, 2046 + 0 * P.z);
const old = H.payout({ ...pot, people: [{ id: "L", w: 1, tot: 8, act: 8 }, ...people.slice(1)] }, {}, "P2");
assert.ok(old.rows.L.amt >= 6906, "old count paid the leaver at least a full share");
assert.ok(P.rows.F.amt > old.rows.F.amt, "the money not paid to the leaver goes back to people with full attendance");
console.log("ok poutjoinleave");
