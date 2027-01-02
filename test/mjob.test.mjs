// node test/mjob.test.mjs : MY ZT "My machine jobs" (owner 2026-12-13): an operator sees the planned jobs on their machine for the shift until an hour
// after it ends, only once the HOD marked them at work (owner 2026-12-17) or their punch-in reached the ERP; Start / Done are kept apart from the plan and copied onto it by the ERP.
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
const HERE = (d, k) => ({ at: "2026-12-13T02:40:00Z", by: "VMC HOD" }), NONE = () => null;
// before the shift, no punch: hidden, the card says when it shows
let r = mjobPick(day, E, "2026-12-13", 3 * 60, () => "", NONE);
assert.equal(r.vis.length, 0); assert.equal(r.lock.length, 0); assert.equal(r.next.s, "08:00"); assert.equal(r.next.J, undefined, "no jobs before the shift");
// shift started but the HOD has not marked them at work (owner 2026-12-17): locked, only a count, no jobs
r = mjobPick(day, E, "2026-12-13", 9 * 60, () => "", NONE);
assert.equal(r.vis.length, 0); assert.equal(r.lock.length, 1); assert.equal(r.lock[0].n, 1); assert.equal(r.lock[0].J, undefined); assert.equal(r.lock[0].k, 0); assert.equal(r.next, null);
assert.equal(mjobPick(day, E, "2026-12-13", 9 * 60, () => "").vis.length, 0, "no mark function = locked");
// HOD marked at work: shown, from 3 h before the shift
r = mjobPick(day, E, "2026-12-13", 7 * 60 + 50, () => "", HERE);
assert.equal(r.vis.length, 1); assert.equal(r.vis[0].why, "hod"); assert.equal(r.vis[0].wBy, "VMC HOD"); assert.equal(r.vis[0].J[0].sid, "b"); assert.deepEqual(r.lock, []);
assert.equal(mjobPick(day, E, "2026-12-13", 4 * 60, () => "", HERE).vis.length, 0, "a mark does not open the slot more than 3 h early");
// the mark is for its own date + shift only
r = mjobPick(rec, E, "2026-12-13", 9 * 60 + 30, () => "", (d, k) => d === "2026-12-12" && k === 1 ? { at: "x" } : null); assert.equal(r.vis.length, 0); assert.equal(r.lock.length, 1);
// a punch-in that reached the ERP also opens it
r = mjobPick(day, E, "2026-12-13", 7 * 60 + 50, (d) => d === "2026-12-13" ? "07:42" : "", NONE);
assert.equal(r.vis.length, 1); assert.equal(r.vis[0].why, "punch"); assert.equal(r.vis[0].inT, "07:42"); assert.equal(r.vis[0].J[0].sid, "b");
// a punch later than now (data typed ahead) or far before the shift does not count
assert.equal(mjobPick(day, E, "2026-12-13", 7 * 60, (d) => "07:42", NONE).vis.length, 0);
assert.equal(mjobPick(day, E, "2026-12-13", 7 * 60 + 50, (d) => "02:00", NONE).vis.length, 0);
// night shift of the 12th still shows at 06:00 on the 13th, and until an hour after it ends
r = mjobPick(rec, E, "2026-12-13", 6 * 60, () => "", HERE); assert.equal(r.vis[0].date, "2026-12-12"); assert.ok(r.vis[0].night);
assert.equal(mjobPick({ ...rec, d: { "2026-12-12": rec.d["2026-12-12"] } }, E, "2026-12-13", 9 * 60 + 5, () => "", HERE).vis.length, 0);
// matched by name when the operator name had no employee id; someone else sees nothing
r = mjobPick(rec, { id: "E2", name: "sunil  more" }, "2026-12-13", 9 * 60, () => "", HERE); assert.equal(r.vis.length, 1); assert.equal(r.vis[0].mac, "VMC 4");
assert.deepEqual(mjobPick(rec, { id: "E9", name: "Other" }, "2026-12-13", 9 * 60, () => "", HERE), { vis: [], lock: [], next: null });
assert.equal(mjobPick(null, E, "2026-12-13", 0, null), null);
// only jobs the HOD allotted show; the rest are counted (owner 2026-12-14 "operator should see it only after hod allots machine")
r = mjobPick(day, E, "2026-12-13", 9 * 60, () => "", HERE); assert.deepEqual(r.vis[0].J.map((j) => j.sid), ["b"]); assert.equal(r.vis[0].na, 1);
r = mjobPick({ ...day, d: { "2026-12-13": [{ ...day.d["2026-12-13"][0], J: [{ p: "ZT3", sid: "c", h: 3 }, { u: 1, pl: "urgent", h: 1 }] }] } }, E, "2026-12-13", 9 * 60, () => "", HERE);
assert.equal(r.vis[0].J.length, 1); assert.ok(r.vis[0].J[0].u, "urgent jobs show without allotting"); assert.equal(r.vis[0].na, 1);
assert.ok(app.includes("const pplAlOk=s=>!!(s&&s.allot&&s.allot.mac&&s.allot.mac===s.mac)"), "moved to another machine = not allotted");
assert.ok(app.includes("act:s.act,pr:pplPri(p),al:pplAlOk(s)||(pplAalOn(AA,s.mac)?2:false),od:s.opDone?1:0,") && app.includes("if(j.al)x.al=1;"), "allot flag (or the machine's Auto next job tick) goes into the MY ZT copy");
// auto next job (owner 2026-12-23): the ticked machine's slot carries au + its next jobs; a Done the HOD sent back is not "said"
r = mjobPick({ ...day, d: { "2026-12-13": [{ ...day.d["2026-12-13"][0], au: 1, nx: [{ p: "ZT9", sid: "n1", h: 4, w: ["x"] }, { p: "ZT9" }] }] } }, E, "2026-12-13", 9 * 60, () => "", HERE);
assert.equal(r.vis[0].au, 1); assert.deepEqual(r.vis[0].nx.map((j) => j.sid), ["n1"]);
// MY ZT: an unticked machine sends no next jobs; the shop PC (shop=true) takes them on every machine, opens VMC slots without the At work mark, shows every job
const un = { ...day, d: { "2026-12-13": [{ ...day.d["2026-12-13"][0], v: 1, J: [{ p: "ZT3", sid: "c", h: 3 }], nx: [{ p: "ZT9", sid: "n1", h: 4 }] }] } };
r = mjobPick(un, E, "2026-12-13", 9 * 60, () => "", () => null); assert.equal(r.vis.length, 0, "MY ZT: VMC locked without the mark"); assert.equal(r.lock[0].nx, undefined);
r = mjobPick({ ...un, d: { "2026-12-13": [{ ...un.d["2026-12-13"][0], off: 1, nx: undefined }] } }, E, "2026-12-13", 9 * 60, () => "", null, true);
assert.deepEqual(r.vis[0].J, [], "Auto next job Off: the shop PC shows only allotted jobs"); assert.equal(r.vis[0].na, 1); assert.equal(r.vis[0].nx, undefined);
r = mjobPick(un, E, "2026-12-13", 9 * 60, () => "", null, true); assert.equal(r.vis.length, 1, "shop PC: open at shift start"); assert.deepEqual(r.vis[0].J.map((j) => j.sid), ["c"], "not allotted, still shown"); assert.equal(r.vis[0].na, 0); assert.deepEqual(r.vis[0].nx.map((j) => j.sid), ["n1"]);
assert.equal(mjobState({ st: "2026-12-13", opBack: "T1" }, { dn: { at: "T1" } }), "run", "sent back by the HOD = running again");
assert.equal(mjobState({ st: "2026-12-13", opBack: "T1" }, { dn: { at: "T2" } }), "said", "pressed Done again after");
assert.ok(app.includes("const fin=r&&r[0]===\"m\"?pplFinOf(s):null;if(fin){fixed(r,fin.d,fin.h);return}"), "a finished machine job takes only its actual hours in the queue");
assert.ok(app.includes("if(!s.st&&x.r[0]===\"m\"&&pplAalOn(AAL,s.mac)&&x.e0>TDW&&x.e0<=TDW1&&x.w.every(id=>!node.has(id)))x.e0=TDW;"), "next working day's job moves up only on ticked machines with earlier steps done");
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
assert.ok(ess.includes('async function mjobFor(e, shop) {\n    if (!shop && !pgOn(e, "mjob")) return null;'), "no jobs when the page is off");
assert.ok(/This job is not on your machine in this shift/.test(ess), "only a job of the shift on show can be started or done");
assert.ok(!/cust|customer/i.test(ess.slice(ess.indexOf("async function mjobFor"), ess.indexOf("async function me("))), "no customer in machine jobs");
assert.ok(!/cust/i.test(app.slice(app.indexOf("function opjBuild("), app.indexOf("function opjRun("))), "the ERP copy holds no customer");
assert.ok(app.includes("const saveOpj=()=>store0.set(\"opj\",opjs)"), "saving the copy does not clear the kept figures");
assert.ok(app.includes("opjKick(60000)") && app.includes("requestAnimationFrame(()=>setTimeout(opjRun,30))"), "made after the first screen, never on a click");
assert.ok(my.includes("$(\"#app\").innerHTML=mjobCard()+P.hero"), "card at the top of Home");
assert.ok(app.includes("Operators say done${fd?\"\":` (${OD.length}), please confirm:`}"), "HOD board lists operator Done to confirm");
// only VMC machines wait for the HOD (owner 2026-12-17 "for rest every machine they can see it live")
const grind = { sh: rec.sh, d: { "2026-12-13": [{ mac: "Surface grinder 1", k: 0, n: "Ravi Patil", eid: "E1", v: 0, J: [{ p: "ZT5", sid: "g", h: 4, al: 1 }] }, { mac: "M-7", k: 0, n: "Ravi Patil", eid: "E1", v: 1, J: [{ p: "ZT6", sid: "h", h: 4, al: 1 }] }] } };
r = mjobPick(grind, E, "2026-12-13", 9 * 60, () => "", NONE);
assert.deepEqual(r.vis.map((v) => v.mac), ["Surface grinder 1"]); assert.equal(r.vis[0].why, "shift"); assert.deepEqual(r.lock.map((v) => v.mac), ["M-7"], "v:1 from the ERP = VMC even without VMC in the name");
assert.ok(app.includes('v:isV(m)?1:0,J:JJ,...(n===r0?au:{})})'), "the ERP copy marks VMC slots");
// HOD board "Operators at work" (owner 2026-12-17)
assert.ok(app.includes("${off?\"\":opjAtwHTML(d,k,SH,ent.map(x=>x[0]),OP,VH?pplHodFO().has(\"atw\"):undefined)}"), "strip on the HOD board machines section");
assert.ok(app.includes("const id=`w|${d}|${k}|${eid}`"), "mark record id = date + shift + employee");
assert.ok(app.includes("return{open:n>=S-180&&n<=E"), "marking open from 3 h before the shift to its end");
assert.ok(/data-opjatw=.*All here/.test(app), "All here button");
assert.ok(ess.includes("`w|${v.date}|${v.k}|${e.id}`"), "server reads the marks for the employee's slots");
assert.ok(my.includes("They open when your HOD marks you at work in the company."), "MY ZT locked card");
console.log("mjob ok");
