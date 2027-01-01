// node test/urgjob.test.mjs : urgent jobs (owner 2027-01-01 "if planner and VMC HOD add urgent job, only machine is alloted, need to allot programmer,
// and urgent job operator not getting start stop button"): programmer on the urgent job (My tasks card + 💾 Program ready), and the urgent job goes to
// MY ZT / the shop PC with a sid "u|<id>" so the operator gets Start / Hold / Stop; the ERP copies them back onto the urgent job.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mjobPick, mjobState, urgSid, urgOf, urgStep } from "../netlify/ess.mjs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
const floor = readFileSync(new URL("../public/floor.html", import.meta.url), "utf8");

// server: an urgent job with a sid shows without allotting and has a state like a plan step
const rec = { sh: [["Day", "08:00", "20:00"]], d: { "2027-01-01": [{ mac: "VMC/05", k: 0, n: "Ravi", eid: "E1", J: [{ u: 1, sid: "u|U1", p: "⚡ Urgent", pl: "ZT2368 GUIDE RAIL", op: "Urgent job", h: 4, pg: "Pramesh" }, { p: "ZT3", sid: "c", h: 3 }] }] } };
const r = mjobPick(rec, { id: "E1", name: "Ravi" }, "2027-01-01", 9 * 60, () => "", () => ({ at: "x" }));
assert.deepEqual(r.vis[0].J.map((j) => j.sid), ["u|U1"], "urgent job shows without Allot"); assert.equal(r.vis[0].J[0].pg, "Pramesh");
assert.ok(urgSid("u|U1") && !urgSid("jw|1|0") && !urgSid("abc"));
assert.equal(urgOf(rec).get("u|U1").pl, "ZT2368 GUIDE RAIL");
assert.equal(mjobState(urgStep(urgOf(rec).get("u|U1")), null), "", "not started");
assert.equal(mjobState(urgStep(urgOf(rec).get("u|U1")), { st: { at: "t" } }), "run", "operator Start = running");
assert.equal(mjobState(urgStep(urgOf(rec).get("u|U1")), { st: { at: "t" }, dn: { at: "t2" } }), "said", "operator Stop");
assert.equal(mjobState(urgStep({ udn: 1 }), null), "done", "done in the ERP");
const ess = readFileSync(new URL("../netlify/ess.mjs", import.meta.url), "utf8");
assert.ok(ess.includes("if (urgSid(id) && !SM.has(id)) SM.set(id, urgStep(UR.get(id)))"), "urgent sids get a state (not 'gone')");

// ERP: urgent window picks a programmer; Machine load keeps uid; opjBuild sends sid; opjApply copies Start / Stop back
assert.ok(app.includes('<select id="pu-pgm"><option value="">No program needed</option>${pplCamPeople(pl)'), "programmer pick = CAM people");
assert.ok(app.includes('pg=q("#pu-pgm").value;if(pg)u.pgm=pg;'));
assert.ok(app.includes("urg:1,uid:u.id,pgm:u.pgm||\"\",uprog:!!u.prog"), "machine load job carries the urgent id + programmer");
assert.ok(app.includes('j.uid?"u|"+j.uid:String(j.sid)') && app.includes('...(j.uid?{sid,p:"⚡ Urgent",op:"Urgent job"'), "MY ZT copy gets a sid for the urgent job");
assert.ok(app.includes("if(/^u\\|/.test(a.sid||\"\")){if(!U.L)U.L=pplUrg()") && app.includes("if(U.v)pplUrgSave(U.L)"), "operator Start / Stop copied onto the urgent job");
assert.ok(app.includes("D=u.done?D0.filter(d=>d<=u.done):D0"), "a finished urgent job frees the later days");
// the programmer's My tasks
assert.ok(app.includes('op:"Program for urgent job"') && app.includes("data-pplupgr") && app.includes("function pplUrgPgmReady(id)"));
assert.ok(app.includes("data-urgpgm") && app.includes("function pplUrgPgmSet(id,v)"), "programmer can be given later in the Urgent jobs list");
// phone + shop PC: only an urgent job without a sid (old copy / machine busy) keeps the "ask your HOD" line
assert.ok(my.includes("const job=(j,v)=>{if(j.u&&!j.sid)return") && floor.includes("function jobH(j,mach){if(j.u&&!j.sid)return"));
assert.ok(my.includes('j.pg?" · 💾 "+esc(j.pg)') && floor.includes('j.pg?" · 💾 "+esc(j.pg)'), "operator sees the programmer and whether the program is ready");
console.log("urgjob ok");
