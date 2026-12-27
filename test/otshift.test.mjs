// node test/otshift.test.mjs : overtime only before / after the own shift on a working day (owner 2026-12-27), MY ZT + server
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../public/hr-calc.js";
const H = globalThis.HRC, my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8"), ess = readFileSync(new URL("../netlify/ess.mjs", import.meta.url), "utf8");
const set = { shift: "09:00", end: "17:30", wo: [0] }, day = { code: "1", plant: "P2" }, night = { code: "2", plant: "P2", shift: "20:30", shiftEnd: "08:30" };
const f = (d, a, b, e = day, s = set, h = []) => H.otInShift({ from: d, tFrom: a, tTo: b }, e, s, h);
assert.equal(f("2026-12-10", "17:30", "20:00"), null, "after the shift: fine");
assert.equal(f("2026-12-10", "07:00", "09:00"), null, "before the shift: fine");
assert.deepEqual(f("2026-12-10", "16:00", "20:00").free, ["17:30–20:00"], "partly inside: the part after the shift is offered");
assert.deepEqual(f("2026-12-10", "10:00", "12:00").free, [], "fully inside");
assert.equal(f("2026-12-13", "10:00", "12:00"), null, "Sunday weekly off: open all day");
assert.equal(f("2026-12-10", "10:00", "12:00", day, set, ["2026-12-10"]), null, "holiday: open all day");
assert.equal(f("2026-12-10", "10:00", "12:00", day, { ...set, shift: "", end: "" }).s, "09:00", "no own shift: the company's usual shift, as the punch check uses");
// night shift 20:30-08:30, counted on the date it starts
assert.deepEqual(f("2026-12-10", "19:00", "22:00", night).free, ["19:00–20:30"]);
assert.equal(f("2026-12-10", "08:30", "11:00", night), null, "after the night that ended this morning");
assert.ok(f("2026-12-10", "06:00", "09:00", night), "still inside last night's shift");
assert.equal(f("2026-12-14", "06:00", "09:00", night), null, "no night shift the night before (Sunday off)");
// overtime running into the next morning's shift
assert.ok(f("2026-12-10", "18:00", "10:00"), "into next day's shift");
assert.equal(f("2026-12-12", "18:00", "08:00"), null, "next day is a weekly off");
// rotating group: day shift this week, night after the weekly off
const rs = { ...set, shifts: [{ id: "D", name: "Day", s: "08:00", e: "20:00" }, { id: "N", name: "Night", s: "20:00", e: "08:00" }], sgroups: [{ id: "G", name: "G", steps: ["D", "N"], from: "2026-12-07" }] };
const g = { code: "3", plant: "P2", sgrp: "G" };
assert.equal(H.shiftOn(g, rs, "2026-12-10").id, "D"); assert.equal(H.shiftOn(g, rs, "2026-12-15").id, "N");
assert.ok(f("2026-12-10", "18:00", "21:00", g, rs), "day week: 18-20 inside the 08-20 shift");
assert.equal(f("2026-12-15", "18:00", "20:00", g, rs), null, "night week: 18-20 is before the 20:00 night shift");
assert.equal(H.otShiftMsg(f("2026-12-10", "16:00", "20:00")), "Your shift that day is 09:00–17:30. Overtime is only the time before or after your shift: you can apply for 17:30–20:00.");
assert.ok(my.includes(`reason:$("#ap-why").value.trim()};if(kind==="ot"){const x=otIn();if(x){$("#ap-err").textContent=HRC.otShiftMsg(x);return}}`), "MY ZT stops it before sending");
assert.ok(my.includes('el.textContent=n?(x?"⚠ "+HRC.otShiftMsg(x)'), "MY ZT says the shift and the part allowed while typing");
assert.ok(ess.includes("const x = HRC.otInShift(a, e, set, new Set(H.map((y) => y.d))); if (x) return json({ error: HRC.otShiftMsg(x) }, 400);"), "server refuses it too");
console.log("otshift ok");
