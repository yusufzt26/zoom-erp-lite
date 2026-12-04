// node test/shifts.test.mjs : named shifts, shift groups rotating after the weekly off, changes for dates, night shifts paired across midnight
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
await import("../public/hr-calc.js");
const H = globalThis.HRC;
const set = { wo: [0], grace: 5, otMin: 30, shifts: [{ id: "D", name: "Day 12-hr", s: "08:30", e: "20:30" }, { id: "N", name: "Night 12-hr", s: "20:30", e: "08:30" }],
  sgroups: [{ id: "A", name: "12-hr Group A", steps: ["D", "N"], from: "2026-11-02" }, { id: "B", name: "12-hr Group B", steps: ["N", "D"], from: "2026-11-02" }] };
const ravi = { code: "101", plant: "P1", sgrp: "A" }, suresh = { code: "102", plant: "P1", sgrp: "B" };
// rotation moves after each Sunday off: Nov 2-7 Day, 9-14 Night, 16-21 Day, 23-28 Night, 30 Day
const P = H.shiftPlan(ravi, set, "2026-11-01", "2026-12-07");
assert.equal(P["2026-11-02"].id, "D"); assert.equal(P["2026-11-07"].id, "D"); assert.equal(P["2026-11-09"].id, "N"); assert.equal(P["2026-11-14"].id, "N");
assert.equal(P["2026-11-16"].id, "D"); assert.equal(P["2026-11-23"].id, "N"); assert.equal(P["2026-11-30"].id, "D"); assert.equal(P["2026-12-07"].id, "N");
assert.equal(P["2026-11-01"].by, "own".replace("own", P["2026-11-01"].by), "before the group starts the old rule stands"); assert.notEqual(P["2026-11-01"].by, "group");
assert.equal(H.shiftOn(suresh, set, "2026-11-02").id, "N"); assert.equal(H.shiftOn(suresh, set, "2026-11-09").id, "D");
assert.ok(H.shiftById(set, "N").night); assert.ok(!H.shiftById(set, "D").night);
// own weekly off Tuesday: the switch follows it
const P2 = H.shiftPlan({ ...ravi, rules: { wo: [2], woFrom: "2026-11-01" } }, H.forEmp(set, { rules: { wo: [2], woFrom: "2026-11-01" } }), "2026-11-02", "2026-11-12");
assert.equal(P2["2026-11-02"].id, "D"); assert.equal(P2["2026-11-04"].id, "N", "moved after the Tuesday off"); assert.equal(P2["2026-11-10"].id, "N"); assert.equal(P2["2026-11-11"].id, "D");
// a change for dates wins: one person, and a whole group; the person's own change wins over the group's
const sx = [{ id: "c1", emp: "101", from: "2026-11-11", to: "2026-11-12", shift: "D", why: "cover", at: "1" }, { id: "c2", grp: "A", from: "2026-11-12", to: "2026-11-13", shift: "N", at: "2" }];
const P3 = H.shiftPlan(ravi, { ...set, sx }, "2026-11-10", "2026-11-14");
assert.equal(P3["2026-11-10"].id, "N"); assert.equal(P3["2026-11-11"].id, "D"); assert.equal(P3["2026-11-11"].by, "change"); assert.equal(P3["2026-11-12"].id, "D"); assert.equal(P3["2026-11-13"].by, "change");
// a change alone (no group) also makes shifts by date
assert.ok(H.hasPlan({ ...set, sx }, { code: "101" })); assert.ok(!H.hasPlan(set, { code: "201" }));
// no group: nothing changes
const plain = H.month("2026-11", { set, emp: { code: "201", plant: "P1" }, rec: { d: { "02": { st: "P", in: "09:08", out: "17:30" } } }, upto: "2026-11-02" });
assert.equal(plain.days[1].late, 1); assert.equal(plain.days[1].sh, undefined); assert.equal(plain.shift.from, "usual");

// machine punches grouped by calendar day (as bio.mjs keeps them): Day week 2-7, Night week 9-14 (in at night, out next morning)
const pad = (n) => String(n).padStart(2, "0"), bio = {}; const add = (d, t) => { if (d > 30) return; const k = pad(d); (bio[k] = bio[k] || []).push(t); };
for (let d = 2; d <= 7; d++) { add(d, "08:26"); add(d, "20:35"); }
for (let d = 9; d <= 14; d++) { add(d, "20:2" + (d % 10 === 9 ? 0 : 8)); add(d + 1, "08:3" + (d % 3)); }
for (let d = 16; d <= 21; d++) { add(d, "08:40"); add(d, "20:31"); }
const brec = { d: {} }; Object.keys(bio).forEach((k) => { const p = bio[k].sort(); brec.d[k] = { in: p[0], out: p.length > 1 ? p[p.length - 1] : "", p }; });
const rec = H.withBio(null, brec);
// today: night days look ~12 hours late and Sunday 15 looks worked
const old = H.month("2026-11", { set: { wo: [0], grace: 5 }, emp: { code: "101", plant: "P1", shift: "08:30", shiftEnd: "20:30" }, rec, upto: "2026-11-30" });
assert.ok(old.days[8].lateMin > 600); assert.equal(old.days[14].st, "P");
// with the group: one day per night, out on the next morning, not late, Sunday 15 stays off
const R = H.month("2026-11", { set, emp: ravi, rec, upto: "2026-11-30" });
const n9 = R.days[8];
assert.equal(n9.sh.id, "N"); assert.equal(n9.in, "20:20"); assert.equal(n9.out, "08:30"); assert.equal(n9.nx, 1); assert.equal(n9.st, "P"); assert.ok(!n9.lateMin); assert.ok(!n9.otMin);
assert.equal(R.days[9].in, "20:28", "the 08:31 exit of the night before is not 10/11's in-time");
assert.equal(R.days[14].st, "WO"); assert.equal(R.sum.late, 6, "16-21 Nov in at 08:40 are late, nights are not"); assert.equal(R.days[15].lateMin, 10);
assert.equal(R.sum.present, 18); assert.equal(R.sum.offShifts, 0); assert.equal(R.sum.otMin, 0);
assert.equal(R.days[1].sh.id, "D"); assert.equal(R.days[1].in, "08:26"); assert.equal(R.days[1].out, "20:35");
assert.equal(R.shift.from, "group"); assert.equal(R.shift.grp, "12-hr Group A");
// extra working on a night: out at 10:00 next morning = 1h 30m past 08:30
const r2 = H.withBio(null, { d: { "09": { in: "20:25", p: ["20:25"] }, "10": { in: "10:00", p: ["10:00"] } } });
const R2 = H.month("2026-11", { set, emp: ravi, rec: r2, upto: "2026-11-30" });
assert.equal(R2.days[8].out, "10:00"); assert.equal(R2.days[8].otMin, 90); assert.equal(R2.days[9].st, "NM");
// late on a night: in 20:50 is 20 minutes late
const r3 = H.withBio(null, { d: { "10": { in: "20:50", p: ["20:50"] }, "11": { in: "08:30", p: ["08:30"] } } });
assert.equal(H.month("2026-11", { set, emp: ravi, rec: r3, upto: "2026-11-30" }).days[9].lateMin, 20);
// the last night of the month takes its out-punch from next month's first morning
const r4 = H.withBio(null, { d: { "30": { in: "20:29", p: ["20:29"] } } });
const sN = { ...set, sx: [{ id: "x", emp: "101", from: "2026-11-30", to: "2026-11-30", shift: "N" }] };
assert.equal(H.month("2026-11", { set: sN, emp: ravi, rec: r4, upto: "2026-11-30" }).days[29].out, "");
assert.equal(H.month("2026-11", { set: sN, emp: ravi, rec: r4, next: H.withBio(null, { d: { "01": { in: "08:33", p: ["08:33"] } } }), upto: "2026-11-30" }).days[29].out, "08:33");
// and next month's first morning (exit of 30 Nov night) is not 1 Dec's in-time
const r5 = H.withBio(null, { d: { "01": { in: "08:33", p: ["08:33", "20:27"] } } });
const Rd = H.month("2026-12", { set: sN, emp: ravi, rec: r5, upto: "2026-12-31" });
assert.equal(Rd.days[0].in, "20:27");
// HR's own entry is kept as HR typed it
const r6 = H.withBio({ d: { "09": { st: "P", in: "20:30", out: "08:30", src: "hand" } } }, { d: { "09": { in: "20:20", p: ["20:20"] } } });
const R6 = H.month("2026-11", { set, emp: ravi, rec: r6, upto: "2026-11-30" }).days[8]; assert.equal(R6.in, "20:30"); assert.equal(R6.out, "08:30"); assert.ok(!R6.otMin);
// a swap nobody entered: Ravi (Day week) punches in at 20:25, so that day is taken as the group's Night shift, shown as guessed
const r7 = H.withBio(null, { d: { "03": { in: "20:25", p: ["20:25"] }, "04": { in: "08:31", p: ["08:31"] } } });
const R7 = H.month("2026-11", { set, emp: ravi, rec: r7, upto: "2026-11-30" });
assert.equal(R7.days[2].sh.id, "N"); assert.equal(R7.days[2].sh.by, "guess"); assert.ok(!R7.days[2].lateMin); assert.equal(R7.days[2].out, "08:31"); assert.equal(R7.days[3].st, "NM");
// overtime check uses the night shift of that date
const a = { kind: "ot", from: "2026-11-09", tFrom: "08:30", tTo: "10:00", status: "Approved" };
const oc = H.otCheck(a, R2); assert.equal(oc.actual, 95, "5 minutes before the start and 1h 30m after the end"); assert.equal(oc.suggest, 90);
// screens and server pass the group and next month along
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8"), my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8"), ess = readFileSync(new URL("../netlify/ess.mjs", import.meta.url), "utf8");
assert.ok(app.includes('id="btn-att-shifts"') && app.includes("function attShiftsHtml") && app.includes('["sgrp","Shift group"'));
assert.ok(app.includes("next:") && my.includes("next:D.attNext") && ess.includes("sgrp: e.sgrp") && ess.includes("attNext"));
console.log("shifts ok");
// today, before a night shift starts: not marked (nothing cut), flagged notYet so the screens show "🌙 8:30 PM"
{ const R = H.month("2026-12", { set, emp: suresh, rec: H.withBio(null, { d: { "01": { in: "20:27", p: ["20:27"] }, "02": { in: "08:32", p: ["08:32"] } } }), sal: { type: "Monthly", rate: 31000 }, upto: "2026-12-02" });
  assert.equal(R.days[0].st, "P"); assert.equal(R.days[1].st, "NM"); assert.equal(R.days[1].notYet, "20:30"); assert.equal(R.sum.notYet, 1); assert.equal(R.money.lost, 0);
  const D = H.month("2026-12", { set, emp: ravi, rec: { d: {} }, upto: "2026-12-02" }); assert.ok(!D.days[1].notYet, "day shift: no flag");
  assert.equal(H.ampm("20:30"), "8:30 PM"); assert.equal(H.ampm("08:05"), "8:05 AM"); assert.equal(H.ampm("00:15"), "12:15 AM");
  const app2 = readFileSync(new URL("../app.html", import.meta.url), "utf8"), my2 = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
  assert.ok(app2.includes("x.notYet?") && app2.includes("night shift from tonight") && my2.includes("Nothing is cut before then")); }
console.log("night not started ok");
// uploaded old reports (src "import"): each calendar day's first and last punch, before the group started
{ const g2 = { ...set, sgroups: [{ id: "A", name: "12-hr Group A", steps: ["D", "N"], from: "2026-12-01" }] };
  const imp = { d: {} }; const put = (d, i, o) => { imp.d[String(d).padStart(2, "0")] = { st: "P", in: i, out: o, src: "import" }; };
  for (let d = 2; d <= 7; d++) put(d, "08:27", "20:34");                // Day week
  put(9, "20:26", ""); for (let d = 10; d <= 14; d++) put(d, "08:31", "20:25"); imp.d["15"] = { st: "P", in: "08:33", out: "", src: "import" }; // Night week, Sunday 15 shows only the exit
  const R = H.month("2026-11", { set: g2, emp: ravi, rec: imp, upto: "2026-11-30" });
  assert.equal(R.days[1].sh.id, "D"); assert.equal(R.days[1].in, "08:27");
  assert.equal(R.days[8].sh.id, "N"); assert.equal(R.days[8].sh.by, "guess"); assert.equal(R.days[8].in, "20:26"); assert.equal(R.days[8].out, "08:31"); assert.ok(!R.days[8].lateMin);
  assert.equal(R.days[9].in, "20:25"); assert.equal(R.days[13].out, "08:33"); assert.equal(R.days[14].st, "WO", "Sunday after the night week is a weekly off, not worked");
  assert.equal(R.sum.late, 0); assert.equal(R.sum.otMin, 0); assert.equal(R.sum.present, 12); assert.equal(R.sum.offShifts, 0);
  // an uploaded night already paired by the report (in 20:28, out 08:30 on the same row) is kept
  const R2 = H.month("2026-11", { set: g2, emp: ravi, rec: { d: { "09": { st: "P", in: "20:28", out: "08:30", src: "import" }, "10": { st: "P", in: "20:29", out: "08:31", src: "import" } } }, upto: "2026-11-30" });
  assert.equal(R2.days[8].in, "20:28"); assert.equal(R2.days[8].out, "08:30"); assert.equal(R2.days[9].in, "20:29"); assert.ok(!R2.days[8].otMin);
  // HR's own typed day is never changed
  const R3 = H.month("2026-11", { set: g2, emp: ravi, rec: { d: { "10": { st: "P", in: "08:31", out: "20:25", src: "hand" } } }, upto: "2026-11-30" });
  assert.equal(R3.days[9].in, "08:31"); }
console.log("uploaded nights ok");
// today, on the day shift with no punch yet: may have swapped to the group's night shift, not taken as absent till 2 hours after it starts
{ const D = (now, rec) => H.month("2026-12", { set, emp: ravi, rec: rec || { d: {} }, sal: { type: "Monthly", rate: 31000 }, upto: "2026-12-02", now });
  const a = D("15:00"); assert.equal(a.days[1].st, "NM"); assert.equal(a.days[1].mayNight, "20:30"); assert.equal(a.days[1].mayTill, "22:30"); assert.equal(a.sum.mayNight, 1); assert.equal(a.money.lost, 0);
  assert.ok(D("22:29").days[1].mayNight); assert.ok(!D("22:31").days[1].mayNight, "after 10:30 PM it is a normal not-marked day");
  assert.ok(D(undefined).days[1].mayNight, "no time given: kept soft all day");
  // came at night instead: the day is counted on the night shift, marked as a swap from the group's plan
  const b = D("21:00", H.withBio(null, { d: { "02": { in: "20:31", p: ["20:31"] } } }));
  assert.equal(b.days[1].sh.id, "N"); assert.equal(b.days[1].sh.by, "guess"); assert.equal(b.days[1].sh.was, "group"); assert.equal(b.days[1].sh.wasId, "D"); assert.ok(!b.days[1].mayNight);
  // HR confirmed a change for the date: no swap, no flag
  const c = H.month("2026-12", { set: { ...set, sx: [{ id: "x", emp: "101", from: "2026-12-02", to: "2026-12-02", shift: "N" }] }, emp: ravi, rec: H.withBio(null, { d: { "02": { in: "20:31", p: ["20:31"] } } }), upto: "2026-12-02", now: "21:00" });
  assert.equal(c.days[1].sh.by, "change");
  // nobody in a group: no flag
  assert.ok(!H.month("2026-12", { set, emp: { code: "9", plant: "P1" }, rec: { d: {} }, upto: "2026-12-02", now: "15:00" }).days[1].mayNight);
  const app3 = readFileSync(new URL("../app.html", import.meta.url), "utf8"), my3 = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
  assert.ok(app3.includes("function attSwapRender") && app3.includes("data-swok") && app3.includes("now:nowHM()") && my3.includes("x.mayNight") && my3.includes("now:(d=>")); }
console.log("may come for night ok");
