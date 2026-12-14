// node test/mjob.test.mjs : MY ZT "My machine jobs" (owner 2026-12-13): an operator sees the planned jobs on their machine for the shift only from the
// shift start or their punch-in (whichever is first) until an hour after the shift ends; Start / Done are kept apart from the plan and copied onto it by the ERP.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mjobPick, mjobState } from "../netlify/ess.mjs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
const ess = readFileSync(new URL("../netlify/ess.mjs", import.meta.url), "utf8");
const api = readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8");
const hrc = readFileSync(new URL("../public/hr-calc.js", import.meta.url), "utf8");

const rec = { sh: [["Day", "08:00", "20:00"], ["Night", "20:00", "08:00"]], d: {
  "2026-12-12": [{ mac: "VMC 3", k: 1, n: "Ravi Patil", eid: "E1", J: [{ p: "ZT1", pl: "CORE", op: "VMC roughing", h: 6, sid: "a", al: 1 }] }],
  "2026-12-13": [{ mac: "VMC 3", k: 0, n: "Ravi Patil", eid: "E1", J: [{ p: "ZT2", pl: "CAVITY", op: "VMC finishing", h: 8, sid: "b", al: 1 }, { p: "ZT3", pl: "PLATE", op: "VMC finishing", h: 3, sid: "c" }] },
                 { mac: "VMC 4", k: 0, n: "Sunil More", eid: "", J: [] }] } };
const E = { id: "E1", name: "Ravi Patil" }, day = { ...rec, d: { "2026-12-13": rec.d["2026-12-13"] } };
// before the shift, no punch: hidden, the card says when it shows
let r = mjobPick(day, E, "2026-12-13", 7 * 60 + 30, () => "");
assert.equal(r.vis.length, 0); assert.equal(r.next.s, "08:00"); assert.equal(r.next.J, undefined, "no jobs before the shift");
// punched in at 07:42: shown before 08:00
r = mjobPick(day, E, "2026-12-13", 7 * 60 + 50, (d) => d === "2026-12-13" ? "07:42" : "");
assert.equal(r.vis.length, 1); assert.equal(r.vis[0].why, "punch"); assert.equal(r.vis[0].inT, "07:42"); assert.equal(r.vis[0].J[0].sid, "b");
// a punch later than now (data typed ahead) or far before the shift does not count
assert.equal(mjobPick(day, E, "2026-12-13", 7 * 60, (d) => "07:42").vis.length, 0);
assert.equal(mjobPick(day, E, "2026-12-13", 7 * 60 + 50, (d) => "02:00").vis.length, 0);
// shift started: shown without a punch
r = mjobPick(rec, E, "2026-12-13", 9 * 60, () => ""); assert.equal(r.vis[0].why, "shift");
// night shift of the 12th still shows at 06:00 on the 13th, and until an hour after it ends
r = mjobPick(rec, E, "2026-12-13", 6 * 60, () => ""); assert.equal(r.vis[0].date, "2026-12-12"); assert.ok(r.vis[0].night);
assert.equal(mjobPick({ ...rec, d: { "2026-12-12": rec.d["2026-12-12"] } }, E, "2026-12-13", 9 * 60 + 5, () => "").vis.length, 0);
// matched by name when the operator name had no employee id; someone else sees nothing
r = mjobPick(rec, { id: "E2", name: "sunil  more" }, "2026-12-13", 9 * 60, () => ""); assert.equal(r.vis.length, 1); assert.equal(r.vis[0].mac, "VMC 4");
assert.deepEqual(mjobPick(rec, { id: "E9", name: "Other" }, "2026-12-13", 9 * 60, () => ""), { vis: [], next: null });
assert.equal(mjobPick(null, E, "2026-12-13", 0, null), null);
// only jobs the HOD allotted show; the rest are counted (owner 2026-12-14 "operator should see it only after hod allots machine")
r = mjobPick(day, E, "2026-12-13", 9 * 60, () => ""); assert.deepEqual(r.vis[0].J.map((j) => j.sid), ["b"]); assert.equal(r.vis[0].na, 1);
r = mjobPick({ ...day, d: { "2026-12-13": [{ ...day.d["2026-12-13"][0], J: [{ p: "ZT3", sid: "c", h: 3 }, { u: 1, pl: "urgent", h: 1 }] }] } }, E, "2026-12-13", 9 * 60, () => "");
assert.equal(r.vis[0].J.length, 1); assert.ok(r.vis[0].J[0].u, "urgent jobs show without allotting"); assert.equal(r.vis[0].na, 1);
assert.ok(app.includes("const pplAlOk=s=>!!(s&&s.allot&&s.allot.mac&&s.allot.mac===s.mac)"), "moved to another machine = not allotted");
assert.ok(app.includes("act:s.act,pr:pplPri(p),al:pplAlOk(s)})") && app.includes("if(j.al)x.al=1;"), "allot flag goes into the MY ZT copy");
assert.ok(app.includes('data-hodal="${id}|1"') && app.includes("data-hodall="), "HOD board Allot / Allot all");
// state: HOD done wins, then the operator's Done, then started
assert.equal(mjobState({ done: "2026-12-13" }, { dn: {} }), "done");
assert.equal(mjobState({}, { dn: { at: "x" } }), "said"); assert.equal(mjobState({ opDone: {} }, null), "said");
assert.equal(mjobState({ st: "2026-12-13" }, null), "run"); assert.equal(mjobState({}, { st: {} }), "run"); assert.equal(mjobState({}, null), "");

// wiring
assert.ok(hrc.includes('["mjob", "My machine jobs", "⚙️"]'), "MY ZT page on/off in Employee master");
assert.ok(api.includes('"wkd", "opj", "cdraft"'), "opj syncs through the server");
assert.ok(app.includes('plset:{doc:1},opj:{id:x=>String(x.id)}'), "opj in the browser sync list");
assert.ok(ess.includes('if (path === "ess/mjob" && m === "POST") {\n      if (!pgOn(e, "mjob"))'), "Start / Done respect the MY ZT page switch");
assert.ok(ess.includes('async function mjobFor(e) {\n    if (!pgOn(e, "mjob")) return null;'), "no jobs when the page is off");
assert.ok(/This job is not on your machine in this shift/.test(ess), "only a job of the shift on show can be started or done");
assert.ok(!/cust|customer/i.test(ess.slice(ess.indexOf("async function mjobFor"), ess.indexOf("async function me("))), "no customer in machine jobs");
assert.ok(!/cust/i.test(app.slice(app.indexOf("function opjBuild("), app.indexOf("function opjRun("))), "the ERP copy holds no customer");
assert.ok(app.includes("const saveOpj=()=>store0.set(\"opj\",opjs)"), "saving the copy does not clear the kept figures");
assert.ok(app.includes("opjKick(60000)") && app.includes("requestAnimationFrame(()=>setTimeout(opjRun,30))"), "made after the first screen, never on a click");
assert.ok(my.includes("$(\"#app\").innerHTML=mjobCard()+dash(R)"), "card at the top of Home");
assert.ok(app.includes("Operators say done (${OD.length})"), "HOD board lists operator Done to confirm");
console.log("mjob ok");
