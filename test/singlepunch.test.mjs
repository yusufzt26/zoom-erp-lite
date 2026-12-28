// node test/singlepunch.test.mjs : missed punch (owner 2026-12-27): a finished day with only an in or only an out punch is absent,
// whatever the uploaded file says; HR's hand entry wins; a shift still running is not a missed punch; before set.missFrom nothing changes
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
new Function(readFileSync(new URL("../public/hr-calc.js", import.meta.url), "utf8"))();
const H = globalThis.HRC;
const d = {
  "21": { st: "A", in: "07:46", out: "", src: "import" },        // file said A, in only -> absent, missed out
  "22": { st: "P", in: "08:30", out: "", src: "import" },        // file said P, in only -> absent, missed out
  "23": { st: "P", in: "08:30", out: "", src: "hand" },          // HR typed it -> kept
  "24": { st: "P", in: "", out: "17:40", src: "import" },        // out only -> missed in
  "25": { st: "P", in: "07:55", out: "17:35", src: "import" },   // both -> present
  "26": { st: "", in: "08:01", out: "", src: "bio" },            // machine only, in only -> missed out
  "28": { st: "P", in: "08:10", out: "", src: "import" },        // today, shift running -> present
};
let R = H.month("2026-12", { emp: { code: "138" }, rec: { d }, hols: [], upto: "2026-12-28", now: "15:00" });
const day = (n) => R.days[n - 1];
assert.equal(day(21).st, "A"); assert.equal(day(21).miss, "out"); assert.ok(!day(21).awi, "a missed punch is not absent without information");
assert.equal(day(22).st, "A"); assert.equal(day(22).miss, "out"); assert.match(day(22).note, /Missed out punch/);
assert.equal(day(23).st, "P", "HR's hand entry stays");
assert.equal(day(24).st, "A"); assert.equal(day(24).miss, "in");
assert.equal(day(25).st, "P"); assert.ok(!day(25).miss);
assert.equal(day(26).st, "A"); assert.equal(day(26).miss, "out");
assert.equal(day(28).st, "P", "today's shift: waits"); assert.equal(day(28).missWait, "out"); assert.ok(!day(28).miss);
assert.equal(R.sum.miss, 4);
// 24 hours after the shift ends (17:30 default): 22 Dec turns absent on 23 Dec 17:30 (owner 2026-12-28, punches uploaded next morning)
const d27 = { "22": { st: "A", in: "08:29", out: "", src: "import" } }, at = (now, upto = "2026-12-23") => H.month("2026-12", { emp: { code: "70" }, rec: { d: d27 }, hols: [], upto, now }).days[21];
let x = at("09:18"); assert.equal(x.st, "P", "next morning: still waiting, the file's single-punch A too"); assert.equal(x.missWait, "out"); assert.equal(x.missAt, "17:30"); assert.equal(x.missDay, "2026-12-23");
x = at("17:29"); assert.equal(x.st, "P"); x = at("17:31"); assert.equal(x.st, "A"); assert.equal(x.miss, "out");
x = at(undefined); assert.equal(x.st, "P", "no time known: counted from the start of today");
// night shift (20:00-08:00): last night's in punch waits until 08:00 the day after
const n = { "22": { st: "P", in: "20:05", out: "", src: "import" } }, ne = { code: "9", shift: "20:00", shiftEnd: "08:00" };
const set = { shift: "20:00", end: "08:00" };
assert.equal(H.month("2026-12", { emp: ne, set, rec: { d: n }, hols: [], upto: "2026-12-23", now: "12:30" }).days[21].st, "P");
assert.equal(H.month("2026-12", { emp: ne, set, rec: { d: n }, hols: [], upto: "2026-12-24", now: "07:59" }).days[21].missWait, "out");
assert.equal(H.month("2026-12", { emp: ne, set, rec: { d: n }, hols: [], upto: "2026-12-24", now: "08:01" }).days[21].miss, "out");
// November (before missFrom) keeps the file as paid
R = H.month("2026-11", { emp: { code: "138" }, rec: { d: { "20": { st: "P", in: "07:46", out: "", src: "import" } } }, hols: [], upto: "2026-11-30" });
assert.equal(R.days[19].st, "P"); assert.ok(!R.days[19].miss);
// the start date is one setting (hrset.missFrom overrides DEF)
R = H.month("2026-12", { emp: { code: "138" }, set: { missFrom: "2027-01-01" }, rec: { d }, hols: [], upto: "2026-12-28", now: "15:00" });
assert.equal(R.days[21].st, "P");
console.log("singlepunch ok");
// a night whose out punch may be the next date's first punch (182 on 3-4 Dec): not missed, shown to HR to check
{
  const n = { "03": { st: "P", in: "20:51", out: "", src: "import" }, "04": { st: "P", in: "08:19", out: "20:40", src: "import" } };
  const R2 = H.month("2026-12", { emp: { code: "182" }, rec: { d: n }, hols: [], upto: "2026-12-10", now: "15:00" });
  assert.equal(R2.days[2].st, "P"); assert.ok(!R2.days[2].miss); assert.equal(R2.days[2].chk, "08:19"); assert.equal(R2.days[3].st, "P");
  // a day shift in followed by the next day's own morning in (24 h later) is a real missed out
  const R3 = H.month("2026-12", { emp: { code: "330" }, rec: { d: { "14": { st: "P", in: "07:50", out: "", src: "import" }, "15": { st: "P", in: "07:51", out: "20:14", src: "import" } } }, hols: [], upto: "2026-12-20", now: "15:00" });
  assert.equal(R3.days[13].miss, "out"); assert.equal(R3.days[14].st, "P");
  // last night's evening in, this morning's upload not in yet: not missed before 12:00
  const R4 = (now, upto) => H.month("2026-12", { emp: { code: "9" }, rec: { d: { "26": { st: "P", in: "20:05", out: "", src: "import" } } }, hols: [], upto, now }).days[25];
  assert.ok(!R4("13:00", "2026-12-27").miss); assert.equal(R4("18:00", "2026-12-27").miss, "out");
}
console.log("singlepunch night ok");
// overtime on a missed-punch day: held, not paid; the server and MY ZT refuse new overtime for such a day
{
  const ot = [{ kind: "ot", status: "Approved", from: "2026-12-22", tFrom: "17:30", tTo: "20:00", fin: { mins: 150 } }, { kind: "ot", status: "Approved", from: "2026-12-25", tFrom: "17:30", tTo: "19:00", fin: { mins: 90 } }];
  const R5 = H.month("2026-12", { emp: { code: "138" }, rec: { d }, leaves: ot, hols: [], upto: "2026-12-28", now: "15:00", sal: { type: "Monthly", rate: 26000 } });
  assert.equal(R5.ot.held, 1); assert.equal(R5.ot.done, 1); assert.equal(R5.ot.mins, 90, "only the day with both punches is paid");
  assert.match(H.otCheck(ot[0], R5).why, /^No out punch: not paid until HR corrects the day/);
  const ess = readFileSync(new URL("../netlify/ess.mjs", import.meta.url), "utf8");
  assert.ok(ess.includes('if (a.kind === "ot") { const mp = await missOn(e, a.from); if (mp) return json({ error: missMsg(mp, a.from) }, 400); }'));
  const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
  assert.ok(my.includes('overtime cannot be applied for that day. Go to HR'));
  const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
  assert.ok(app.includes("not paid until HR corrects the day</b>") && app.includes("OT_MISS=/^No (out|in) punch(:|$)"));
  assert.ok(app.includes('(x.miss?"Missed "+x.miss+" punch: absent until HR corrects the day · ":"")'));
}
console.log("singlepunch ot ok");
// waiting missed punch is shown: ERP grid "?" + title, day box note, MY ZT amber P? (owner 2026-12-28)
{
  const app = readFileSync(new URL("../app.html", import.meta.url), "utf8"), my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
  assert.ok(app.includes('(24 hours after the shift) unless corrected · ":"")') && app.includes("No ${cx.missWait} punch yet.</b>"));
  assert.ok(my.includes('esc(mw?"P?":c==="HD"?"½":c)') && my.includes("Absent after ${HRC.ampm(x.missAt)}"));
}
console.log("singlepunch wait ok");
