// node test/sptasks.test.mjs : HOD special tasks (owner 2026-12-09): repeat daily/weekly/monthly/one time, HOD marks Done (own stars) or Not done,
// not updated after the due date = 0, own tab on the Dashboard, 20% of HOD efficiency
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i > 0 && j > i, "missing " + a); return app.slice(i, j) };
const code = cut("let stasks=store.get", "/* Dashboard > Special tasks tab, beside");
const pplAdd = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const effWd = (a, b) => { let n = 0, d = a; while (d < b) { d = pplAdd(d, 1); if (new Date(d + "T00:00:00Z").getUTCDay() !== 0) n++ } return n };
const effDay = v => String(v || "").slice(0, 10), dmy = d => d, sameName = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
let TODAY = "2026-12-09"; const today = () => TODAY;
const mk = (list) => new Function("store", "pplAdd", "effWd", "effDay", "dmy", "sameName", "today", "me", "M", "isRole", "has", "effIsHod",
  code + "return{stOcc,stScore,stDue,stNext,get stasks(){return stasks}}")({ get: () => list, set: () => {} }, pplAdd, effWd, effDay, dmy, sameName, today, { name: "Ravi" }, { users: [] }, () => false, () => false, () => true);
const F = mk([]);
// one time
assert.deepEqual(F.stOcc({ from: "2026-12-10" }, "2026-12-31"), ["2026-12-10"]);
assert.deepEqual(F.stOcc({ from: "2026-12-10" }, "2026-12-09"), [], "not due yet");
// daily skips Sunday (2026-12-13)
assert.deepEqual(F.stOcc({ rep: "d", from: "2026-12-11" }, "2026-12-15"), ["2026-12-11", "2026-12-12", "2026-12-14", "2026-12-15"]);
// weekly, until
assert.deepEqual(F.stOcc({ rep: "w", from: "2026-12-01", until: "2026-12-20" }, "2027-01-31"), ["2026-12-01", "2026-12-08", "2026-12-15"]);
// monthly on the 31st clamps to month end
assert.deepEqual(F.stOcc({ rep: "m", from: "2027-01-31" }, "2027-04-30"), ["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
// stopped: no due dates after the stop day
assert.deepEqual(F.stOcc({ rep: "w", from: "2026-12-01", stop: { at: "2026-12-10T05:00:00Z" } }, "2027-01-31"), ["2026-12-01", "2026-12-08"]);
// scores: done on time 4 stars = 80; done 2 working days late 5 stars, 10%/day = 80; not done = 0; not updated after due = 0; today unanswered = not counted
const x = { title: "T", ans: { "2026-12-01": { st: "done", stars: 4, at: "2026-12-01T10:00:00Z" }, "2026-12-02": { st: "done", stars: 5, at: "2026-12-04T10:00:00Z" }, "2026-12-03": { st: "not", why: "no fixture", at: "2026-12-03T10:00:00Z" } } };
assert.equal(F.stScore(x, "2026-12-01", TODAY, 10).v, 80);
assert.equal(F.stScore(x, "2026-12-02", TODAY, 10).v, 80);
assert.equal(F.stScore(x, "2026-12-02", TODAY, 10).late, 2);
assert.deepEqual([F.stScore(x, "2026-12-03", TODAY, 10).v, F.stScore(x, "2026-12-03", TODAY, 10).st], [0, "not"]);
assert.deepEqual([F.stScore(x, "2026-12-05", TODAY, 10).v, F.stScore(x, "2026-12-05", TODAY, 10).st], [0, "miss"]);
assert.equal(F.stScore(x, TODAY, TODAY, 10).v, null);
assert.equal(F.stScore({ ans: { "2026-11-02": { st: "done", stars: 5, at: "2026-11-30T10:00:00Z" } } }, "2026-11-02", TODAY, 10).v, 0, "never below 0");
// waiting on the HOD: due today or before, not answered
const G = mk([{ id: "a", hod: "ravi", rep: "d", from: "2026-12-07", ans: { "2026-12-07": { st: "done", stars: 5, at: "x" } } }, { id: "b", hod: "Other", from: "2026-12-01" }]);
assert.deepEqual(G.stDue("Ravi").map(o => o.d), ["2026-12-08", "2026-12-09"]);
// wiring: inside My dashboard (no separate tab), To clear item, HOD efficiency 20%, synced collection
assert.ok(app.includes('<button type="button" data-dtab="st" aria-pressed="false">Special tasks</button>'), "own tab beside My dashboard and Efficiency");
assert.ok(app.includes('P.innerHTML=stHTML(me.name)||') && app.includes('if(g.dataset.dgo==="dash"){dashTab="st"'), "tab renders, To clear opens it");
assert.ok(app.includes('A(on,"Special tasks to update","dash",stDue(U)'), "To clear item");
assert.ok(app.includes('["st","Special tasks: on time × own stars, less {p} per working day late",20,{p:["pct",10]}]'), "HOD measure 20%");
assert.ok(app.includes("stask:{id:x=>String(x.id)}") && readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8").includes('"stask"'), "synced and stored on the server");
assert.ok(app.includes('["st.give","Give special tasks to HODs"'), "right to give tasks");
// owner 2026-12-19 "special task alloted by admin are not showing to hods": a task follows its HOD's plant, not the plant the giver had picked
{ const P = (cp) => new Function("store", "pplAdd", "effWd", "effDay", "dmy", "sameName", "today", "me", "M", "isRole", "has", "effIsHod", "curPlant",
    code + "return{stPl,stIn}")({ get: () => [], set: () => {} }, pplAdd, effWd, effDay, dmy, sameName, today, { name: "Vishwas" }, { users: [{ name: "VISHWAS", plant: "P2" }, { name: "AMOL", plant: "" }] }, () => false, () => false, () => true, cp);
  const t = { hod: "Vishwas", plant: "P1" };
  assert.equal(P("P1").stPl(t), "P2", "HOD's plant wins over the giver's");
  assert.equal(P("P2").stIn(t), true); assert.equal(P("P1").stIn(t), false); assert.equal(P("").stIn(t), true);
  assert.equal(P("P2").stPl({ hod: "AMOL", plant: "P2" }), "P2", "HOD without a plant: task's own plant");
  const h = cut("function stHTML(U)", "/* Dashboard > Special tasks tab (owner");
  assert.ok(h.includes("mine=stasks.filter(x=>!x.del&&sameName(x.hod,U))") && h.includes("const W=stDue(U),up=[]"), "HOD's own list not cut by the plant picked");
  assert.ok(app.includes('plant:u.plant||curPlant||"P1",pts'), "new task saved with the HOD's plant") }
// owner 2026-12-22 "every hod should be able to see only special task what is allotted to them, what is allotted by them":
// Admin/Director see all; any other giver (st.give HOD) sees only tasks they gave, can edit/stop only those
{ const O = (role, name) => new Function("store", "pplAdd", "effWd", "effDay", "dmy", "sameName", "today", "me", "M", "isRole", "has", "effIsHod", "curPlant",
    code + "return{stOwn,stAll}")({ get: () => [], set: () => {} }, pplAdd, effWd, effDay, dmy, sameName, today, { name, role }, { users: [] }, (...r) => r.includes(role), () => true, () => true, "");
  const t = { hod: "VISHWAS", by: "YUSUF" }, u = { hod: "ASHWINI", by: "raja.n" };
  assert.equal(O("Admin", "YUSUF").stOwn(u), true, "Admin sees all");
  assert.equal(O("Director", "X").stOwn(t), true, "Director sees all");
  assert.equal(O("Department head", "RAJA.N").stOwn(t), false, "HOD does not see another giver's task");
  assert.equal(O("Department head", "RAJA.N").stOwn(u), true, "HOD sees what they gave");
  const h = cut("function stHTML(U)", "/* Dashboard > Special tasks tab (owner");
  assert.ok(h.includes("G=stasks.filter(x=>!x.del&&stOwn(x))") && h.includes("L=G.filter("), "giver list only own given tasks");
  assert.ok(/data-sted[\s\S]*stOwn\(r\)/.test(cut("function stWire(P)", "/* ---------- my performance")), "edit/stop only own given tasks") }
console.log("special tasks ok");
