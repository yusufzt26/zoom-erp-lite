// Design review after final data (owner 2027-01-02): due 48 hours after the Final data (or Revision data) date is saved, Thursdays and plant
// holidays not counted; Passed only when the Design HOD AND Sales sign the same result; plate work waits for the first Passed review
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const api = readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8");
const cut = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i > 0 && j > i, "missing " + a); return app.slice(i, j) };
const T = await import("../netlify/telegram.mjs");

// the clock: app and server give the same due time (India time); Thursday and holidays skipped
{ const src = cut("const DR_FROM=", "/* round start") + cut("function drStart(", "/* the review state") ;
  const f = new Function("idx", "key", "pplOffK", "pplD", src + "\nreturn{drAddH,drHrs,drStart,drPassed,drT}")(() => new Map(), (x) => x, () => ({ h: new Set() }), (d) => d);
  const ist = (d, t) => new Date(Date.parse(d + "T" + t + ":00+05:30")).toISOString();
  const cases = [[ist("2027-01-06", "10:30"), [], ist("2027-01-09", "10:30")],      // Wed -> Sat (Thu skipped)
    [ist("2027-01-02", "10:30"), [], ist("2027-01-04", "10:30")],                     // Sat -> Mon (no Thursday in between)
    [ist("2027-01-02", "10:30"), ["2027-01-04"], ist("2027-01-05", "10:30")],         // Monday a plant holiday -> Tue
    [ist("2027-01-07", "14:00"), [], ist("2027-01-10", "00:00")]];                     // saved on a Thursday: counts from Friday 00:00
  for (const [a, H, want] of cases) { assert.equal(f.drAddH(a, 48, new Set(H)), want, a); assert.equal(T.drAddH(a, 48, H), want, "server " + a) }
  assert.equal(Math.round(f.drHrs(ist("2027-01-06", "10:30"), ist("2027-01-08", "10:30"), new Set())), 24, "Thursday not counted in hours left");
  // round start = when Final data was saved, or the Revision data date saved later
  assert.equal(f.drStart({ pb: { final: "2027-01-05", finAt: "2027-01-05T05:00:00.000Z" } }), "2027-01-05T05:00:00.000Z");
  assert.equal(f.drStart({ pb: { final: "2027-01-05", finAt: "2027-01-05T05:00:00.000Z", rev: "2027-01-08", revAt: "2027-01-08T06:00:00.000Z" } }), "2027-01-08T06:00:00.000Z");
  assert.equal(f.drStart({ pb: { final: "2027-01-05" } }), "2027-01-05T04:00:00.000Z", "no save time: 9:30 on the final data day");
  assert.equal(f.drStart({ pb: {} }), "");
  // both sign the same result
  const s = (res) => ({ by: "X", at: "t", res });
  assert.ok(!f.drPassed({ res: "pass", sDes: s("pass") }), "Design alone is not enough");
  assert.ok(!f.drPassed({ res: "pass", sSal: s("pass") }), "Sales alone is not enough");
  assert.ok(f.drPassed({ res: "pass", sDes: s("pass"), sSal: s("pass") }));
  assert.ok(!f.drPassed({ res: "passp", sDes: s("pass"), sSal: s("passp") }), "signed for another result");
  assert.ok(!f.drPassed({ res: "prob", sDes: s("prob"), sSal: s("prob") }), "a problem is never passed") }
assert.ok(T.drStartOf({ pb: { final: "2027-01-05", finAt: "a", rev: "x", revAt: "b" } }) === "b" && T.DR_FROM === app.match(/const DR_FROM="([\d-]+)"/)[1], "same start rule on the server");

// wiring: own collection (a stale whole-plan save never drops it), revision time stamped, gates on start / done, chips, banner, To clear
assert.ok(app.includes("wkd:{id:x=>String(x.id)},drev:{id:x=>String(x.id)},") && /const COLLS = new Set\(\[[^\]]*"drev"/.test(api));
assert.ok(app.includes("if(j.pb&&j.pb.rev&&(!was||!was.pb||was.pb.rev!==j.pb.rev))j.pb.revAt=new Date().toISOString();"));
// every other start path follows the same rule (coordinator 2027-01-02): HOD board Start, HOD Done window, plan window quick Done, date correction, outside challan, shop PC, MY ZT
for (const g of ['if(!s.ph&&!drGate(p,s))return true;if(s.ph)pplPhEnd(p,s,"Started again on HOD board")', 'if(kind==="done"&&!drGate(p,s))return;', 'if(yes&&!s.done&&drBlk(p,s)){nb++;return}', 'if((st||dn)&&drBlk(p,s)){toast(', 'return}if(!drGate(p,s))return;if(!s.out.v)'])
  assert.ok(app.includes(g), "gate missing: " + g);
{ const ess = readFileSync(new URL("../netlify/ess.mjs", import.meta.url), "utf8");
  assert.equal((ess.match(/if \(act !== "hold" && \(await drHold\(job\)/g) || []).length, 2, "floor/act + ess/mjob refuse the start");
  assert.ok(readFileSync(new URL("../public/floor.html", import.meta.url), "utf8").includes('w.wait==="The design review"'), "shop PC: no Start anyway"); }
for (const g of ['function pplDoneGate(p,s){if(typeof drGate==="function"&&!drGate(p,s))return false;', 'else if(act==="start"){if(!drGate(p,s))return;', 'else if(a==="start"){if(!drGate(p,s)){d.remove();return}'])
  assert.ok(app.includes(g), "gate missing: " + g);
{ const src = cut("function drBlk(", "function drStop(");
  const st = []; let o = null; const g = new Function("drOfNo", "drStop", src + "\nreturn drGate")(() => o, (x) => st.push(x.no));
  const plate = { g: "op", op: "Roughing programming" };
  assert.equal(g({ id: "ZT1" }, plate), true, "no review = no stop");
  o = { no: "ZT1", k: "due", ever: false }; assert.equal(g({ id: "ZT1" }, plate), false); assert.deepEqual(st, ["ZT1"]);
  assert.equal(g({ id: "ZT1" }, { g: "pre", op: "BOM" }), true, "design / purchase steps go on");
  assert.equal(g({ id: "ZT1" }, { g: "op", op: "VMC roughing", st: "2027-01-03" }), true, "already started");
  o = { no: "ZT1", k: "due", ever: true }; assert.equal(g({ id: "ZT1" }, plate), true, "a revision round after a Passed review does not stop the shop");
  o = { no: "ZT1", k: "pass", ever: true }; assert.equal(g({ id: "ZT1" }, plate), true) }
assert.ok(app.includes('<div id="homeDr" hidden></div>') && app.includes("requestAnimationFrame(()=>setTimeout(drHomeDraw,40));"));
assert.ok(app.includes('A(on,"Design reviews to sign","pj",drToSign(),o=>drDay(o.st));'));
assert.ok(app.includes("drOfNo(r.no);return o?`<div style=\"margin-top:3px\">${drChip(o,true)}</div>`") && app.includes("drChip(drOfNo(p.id))"), "Projects list + plan window chips");
// speed: every state worked out once per data change (and 10 minutes for hours left), looked up through a Map
assert.ok(cut("function drAll(", "const drOfNo").includes("if(DR_C&&DR_C.k===k)return DR_C.m;") && app.includes('idx("drev:id",drevs,'));

// alerts: project number only, to the right people
{ const users = [{ name: "DES", role: "Department head", dept: "Design" }, { name: "SAL", role: "Sales" }, { name: "PLN", role: "Staff", rights: ["v2", "ppl.create"] },
    { name: "VIS", role: "Department head", dept: "VMC" }, { name: "NIL", role: "HOD", dept: "Quality" }, { name: "BOSS", role: "Director" }, { name: "ADM", role: "Admin" }];
  const M = { users }, fin = "2027-01-06T05:00:00.000Z", job = (pb, x) => ({ no: "ZT2488", plant: "P2", status: "Planned", cust: "SECRET CO", pb: { final: "2027-01-06", ...pb }, ...x });
  const A = T.alertsFor("jobs", job({}), job({ finAt: fin }), M, "SAL", []);
  assert.equal(A.length, 1); assert.equal(A[0].k, "dr_due"); assert.deepEqual(A[0].to.sort(), ["DES", "NIL", "PLN", "VIS"], "Sales saved it: not told themselves");
  assert.ok(/Sat 09\/01 10:30/.test(A[0].text) && !/SECRET/.test(A[0].text), A[0].text);
  assert.deepEqual(T.alertsFor("jobs", job({ finAt: fin }), job({ finAt: fin }), M, "SAL", []), [], "saved again = no alert");
  assert.deepEqual(T.alertsFor("jobs", null, job({ final: "2026-12-20", finAt: "2026-12-20T05:00:00.000Z" }), M, "SAL", []), [], "before the rule started");
  const rv = T.alertsFor("jobs", job({ finAt: fin }), job({ finAt: fin, rev: "2027-01-08", revAt: "2027-01-08T06:00:00.000Z" }), M, "SAL", []);
  assert.ok(rv.length === 1 && /new design review round/.test(rv[0].text));
  const r0 = { id: "ZT2488", plant: "P2", st: fin, res: "" }, sg = (by, res, at) => ({ by, res, at });
  const P = T.alertsFor("drev", r0, { ...r0, res: "prob", why: "ejector pin dia missing" }, M, "DES");
  assert.equal(P[0].k, "dr_prob"); assert.deepEqual(P[0].to.sort(), ["BOSS", "SAL"]);
  const D = T.alertsFor("drev", { ...r0, res: "pass" }, { ...r0, res: "pass", sDes: sg("DES", "pass", "a") }, M, "DES");
  assert.ok(D.length === 1 && D[0].k === "dr_sign" && D[0].to.join() === "SAL", "Design signed: Sales told");
  const B = T.alertsFor("drev", { ...r0, res: "pass", sDes: sg("DES", "pass", "a") }, { ...r0, res: "pass", sDes: sg("DES", "pass", "a"), sSal: sg("SAL", "pass", "b") }, M, "SAL");
  assert.ok(B.length === 1 && B[0].k === "dr_pass" && B[0].to.includes("PLN") && B[0].to.includes("VIS") && !B[0].to.includes("SAL"), JSON.stringify(B));
  // 12 hours left / 48 hours over, once: the moment must fall in the window since the last run
  const due = Date.parse("2027-01-09T05:00:00.000Z"), J = [job({ finAt: fin })];
  const w = (a, b) => T.drTimeAlerts(J, [], M, [], a, b).map((x) => x.k);
  assert.deepEqual(w(due - 12 * 36e5 - 6e5, due - 12 * 36e5 + 3e5), ["dr_due"]);
  assert.deepEqual(w(due - 12 * 36e5 + 3e5, due - 12 * 36e5 + 12e5), [], "next run: not again");
  assert.deepEqual(w(due - 6e5, due + 3e5), ["dr_late"]);
  assert.deepEqual(T.drTimeAlerts(J, [{ ...r0, res: "pass", sDes: sg("DES", "pass", "a"), sSal: sg("SAL", "pass", "b") }], M, [], due - 6e5, due + 3e5), [], "passed: no late alert");
  assert.deepEqual(T.drTimeAlerts([job({ finAt: fin }, { status: "On hold" })], [], M, [], due - 6e5, due + 3e5), [], "on hold: no alert") }
