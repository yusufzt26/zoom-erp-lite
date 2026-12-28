// node test/mnt.test.mjs : Maintenance — machine master, maintenance requests, who is told, downtime
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { alertsFor, eligible, wants, userRights } from "../netlify/telegram.mjs";
import { pushPayload } from "../netlify/push.mjs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const api = readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8");
// synced collections, kept on the server, alerts watched, in Restore data
assert.ok(app.includes("macs:{id:m=>String(m.id)},pms:{id:x=>String(x.id)},mreqs:{id:r=>String(r.no),newest:1,renum:1}"));
assert.ok(api.includes('"macs", "mreqs", "pms", "capa", ') && api.includes('"reqs", "saved", "mreqs", "leaves"') && api.includes("coll IN ('reqs','saved','mreqs'"));
assert.ok(app.includes('["mnt","Maintenance","machines, maintenance requests and PM plan",["macs","mreqs","pms"]]'));
// anyone signed in can open the page (to report a problem); only maintenance sees all requests
assert.ok(app.includes('(v==="mnt"&&!!me)'));
assert.ok(app.includes('["Maintenance","mnt","Maintenance (machines; see and work on all requests)","vced"]'));
// menu count and Home boxes
assert.ok(app.includes('"acct","hr","mnt","lv","adv","kz","fb","qc"].forEach(v=>{const b=$("#tab-"+v)') && app.includes('"Open breakdowns","Machines down: take up and repair","mnt",true'));

// optional photo (owner 2026-12-01): button on the report form, shown on the request, kept out of sync
assert.ok(app.includes('📷 Add photo (optional)<input type="file" accept="image/*" id="mr-ph" hidden>') && app.includes("if(img)x.img=img;") && app.includes("mrFillImgs(F)") && app.includes("mrFillImgs(d)"));
{ const ns = (api.match(/const NOSYNC = \[([^\]]*)\]/) || [])[1] || ""; assert.ok(ns.includes('"mrimg"') && !ns.includes('"fb"'), "breakdown photos are kept out of the sync, feedback is not"); }
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
assert.ok(my.includes('<label for="mr-ph">📷 Photo (if you want)</label>') && my.includes("if(ph)b.img=ph;"));

// downtime hours and numbering (pure helpers)
const h = app.slice(app.indexOf("const mrNo="), app.indexOf("const mrOpen="));
const { mrHrs, mrNext, macNext, mrWhat } = new Function("mreqs", "macs", "dmy", `${h};return{mrHrs,mrNext,macNext,mrWhat}`)(
  [{ no: 3 }, { no: 7 }], [{ id: "a", code: "M04", name: "VMC 2" }, { code: "X1" }], (s) => s);
assert.equal(mrHrs("2026-12-01T10:00", "2026-12-01T13:30"), 3.5);
assert.equal(mrHrs("2026-12-01T22:00", "2026-12-02T06:15"), 8.3);
assert.equal(mrHrs("2026-12-01T10:00", "2026-12-01T09:00"), null);
assert.equal(mrHrs("", "2026-12-01T09:00"), null);
assert.equal(mrNext(), 8);
assert.equal(macNext(), "M05");
assert.equal(mrWhat({ mac: "a" }), "M04 · VMC 2");
assert.equal(mrWhat({ mac: "gone", macName: "M09 · Old lathe" }), "M09 · Old lathe");
assert.equal(mrWhat({ area: "Compressor room" }), "Compressor room");

// alerts: the app's list matches the server's
const M = { users: [{ name: "Owner", role: "Admin" }, { name: "Raju", role: "Staff", dept: "Maintenance" }, { name: "Ravi", role: "Staff", dept: "Tool room" },
  { name: "Set", role: "Staff", dept: "Maintenance", rights: ["v2", "req.view"] }, { name: "V2", role: "Staff", rights: ["v2", "mnt.edit"] }] };
const U = (n) => M.users.find((u) => u.name === n);
assert.ok(userRights(U("Raju")).includes("mnt.edit") && !userRights(U("Set")).includes("mnt.edit") && !userRights(U("Ravi")).includes("mnt.edit"));
assert.ok(eligible(U("Raju")).includes("mnt_new") && !eligible(U("Ravi")).includes("mnt_new") && eligible(U("Ravi")).includes("my_mnt"));
// new request -> maintenance team (not Admin while others have the right)
const r0 = { no: 12, status: "Open", type: "Breakdown", urg: "Urgent", by: "Ravi", dept: "Tool room", macName: "M04 · VMC 2", prob: "Spindle alarm", plant: "P1" };
let a = alertsFor("mreqs", null, r0, M, "Ravi");
assert.equal(a.length, 1); assert.equal(a[0].k, "mnt_new"); assert.deepEqual(a[0].to.sort(), ["Raju", "V2"]);
assert.match(a[0].text, /🔴 <b>Breakdown MR-12<\/b>/); assert.match(a[0].text, /VMC 2/); assert.match(a[0].text, /Reported by Ravi \(Tool room\)\. Urgent\./);
assert.equal(pushPayload(a[0].k, a[0].text).url, "/#go=mnt");
// no maintenance people yet -> Admin, and Admin wants it by default
a = alertsFor("mreqs", null, r0, { users: [U("Owner"), U("Ravi")] }, "Ravi");
assert.deepEqual(a[0].to, ["Owner"]); assert.equal(wants(U("Owner"), {}, "mnt_new"), true);
// taken up / done -> the person who reported it
a = alertsFor("mreqs", r0, { ...r0, status: "Working", who: "Raju" }, M, "Raju");
assert.deepEqual(a.map((x) => [x.k, x.to]), [["my_mnt", ["Ravi"]]]); assert.match(a[0].text, /Taken up by Raju/);
a = alertsFor("mreqs", { ...r0, status: "Working" }, { ...r0, status: "Done", who: "Raju", action: "Encoder cable replaced" }, M, "Raju");
assert.match(a[0].text, /✅/); assert.match(a[0].text, /Encoder cable replaced/);
// own request closed by self: nobody told; editing without a status change: nothing
assert.equal(alertsFor("mreqs", { ...r0, by: "Raju" }, { ...r0, by: "Raju", status: "Done" }, M, "Raju").length, 0);
assert.equal(alertsFor("mreqs", r0, { ...r0, prob: "x" }, M, "Ravi").length, 0);
// PM: next due from last done (months keep the day, short months clamp), first due = start date
const pmc = app.slice(app.indexOf("const PM_UNITS="), app.indexOf("function pmDueList("));
const { pmNext, pmEvery, pmDays } = new Function("addDays", "today", "macLbl", "macById", `${pmc};return{pmNext,pmEvery,pmDays}`)(
  (iso, n) => { const t = new Date(iso + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }, () => "2026-12-01", () => "", () => null);
assert.equal(pmNext({ start: "2026-12-05" }), "2026-12-05");
assert.equal(pmNext({ last: "2026-12-01", every: 1, unit: "day" }), "2026-12-02");
assert.equal(pmNext({ last: "2026-12-01", every: 2, unit: "week" }), "2026-12-15");
assert.equal(pmNext({ last: "2026-01-31", every: 1, unit: "month" }), "2026-02-28");
assert.equal(pmNext({ last: "2026-11-15", every: 3, unit: "month" }), "2027-02-15");
assert.equal(pmNext({ last: "2026-03-10", every: 1, unit: "year" }), "2027-03-10");
assert.equal(pmEvery({ every: 1, unit: "week" }), "Weekly"); assert.equal(pmEvery({ every: 6, unit: "month" }), "Every 6 months");
assert.equal(pmDays("2026-12-03", "2026-12-01"), 2);
const ps = app.slice(app.indexOf("function pmStats("), app.indexOf("/* Maintenance dashboard"));
const pmStats = new Function(`${ps};return pmStats`)();
assert.deepEqual(pmStats([{ log: [{ date: "2026-11-02", due: "2026-11-02" }, { date: "2026-11-10", due: "2026-11-05" }, { date: "2026-10-01", due: "2026-10-01" }] }], (d) => d >= "2026-11-01"), { n: 2, ok: 1, pct: 50 });
assert.ok(app.includes('const pmAdmin=()=>!!me&&(isRole("Admin")||has("mnt.edit")||has("req.check")'), "Admin, maintenance and HODs set the PM checks");
assert.ok(app.includes('if(!note){toast("Write what was done")'), "PM done needs what was done");
// dashboard figures
const ms = app.slice(app.indexOf("function mntStats("), app.indexOf("function renderMntDash("));
const fx = app.slice(app.indexOf("const mrFix="), app.indexOf("const hTxt="));
const mntStats = new Function("mrHrs", "dtl", `${fx};${ms};return mntStats`)(mrHrs, (d) => d.toISOString().slice(0, 16));
const S = mntStats([{ at: "2026-11-03T05:00:00Z", type: "Breakdown", mac: "a", macName: "M01", status: "Done", downHrs: 4, cost: 500, doneAt: "2026-11-03T11:00:00Z" },
  { at: "2026-11-20T05:00:00Z", type: "Breakdown", mac: "a", macName: "M01", status: "Done", downHrs: 2 },
  { at: "2026-11-21T05:00:00Z", type: "Breakdown", mac: "b", macName: "M02", status: "Working" },
  { at: "2026-11-22T05:00:00Z", type: "Electrical", area: "Bay 2", status: "Open" }, { at: "2026-11-23T05:00:00Z", type: "Electrical", area: "Bay 3", status: "Done", doneAt: "2026-11-23T07:00:00Z" }, { at: "2026-09-01T05:00:00Z", type: "Breakdown", mac: "b", status: "Done", downHrs: 9 }],
  (d) => d >= "2026-11-01", new Date("2026-11-30T12:00:00Z").getTime());
// completion time counts every done request (machine running too); downtime only breakdowns (owner 2026-12-02)
assert.equal(S.fixN, 2); assert.equal(S.fixAvg, 4); assert.equal(S.mon[5].fix, 4);
assert.equal(S.req, 5); assert.equal(S.brk, 3); assert.equal(S.hrs, 6); assert.equal(S.avg, 3); assert.equal(S.open, 2); assert.equal(S.cost, 500);
assert.deepEqual([S.macs[0].name, S.macs[0].n, S.macs[0].hrs, S.macs[0].cost], ["M01", 2, 6, 500]); assert.equal(S.macs[1].open, 1);
assert.equal(S.mon.length, 6); assert.equal(S.mon[5].m, "2026-11"); assert.equal(S.mon[5].hrs, 6); assert.equal(S.mon[3].brk, 1);
// department heads see their department's requests (raised by its people or on its machines) and its PM tasks; machines carry a department
assert.ok(app.includes("const mrCanSee=r=>mrSeesAll()||mrMine(r)||mrMyDept(r)||mrAmHod(r);") && app.includes('["dept","Department (uses the machine)","depts"]') && app.includes('mdept:m?m.dept||"":""'));
// maintenance people add a missing machine from the picker
assert.ok(app.includes('<option value="__new">+ Add a machine not in the list</option>') && app.includes("function macQuick(pl){if(!has(\"mnt.create\"))return null;"));
// HR department, HODs, Admin and Director see all maintenance, both plants, with a Home summary
assert.ok(app.includes('const mrSeesAll=()=>!salSimple()&&(!purSimple())&&(has("mnt.view")||has("mnt.edit")||(!!me&&isHrDept(me))||mntIsHod())&&!hodSh();') && app.includes('"Machines down (maintenance)"'));
console.log("mnt ok");

// HOD confirmation and closing (owner 2026-12-02): the HOD is asked alongside (never holds up maintenance); once Done the raiser closes it
{
  const { mrCloseEmp, mrForEmp } = await import("../netlify/ess.mjs");
  const MH = { users: [...M.users, { name: "MK", role: "Department head", dept: "Tool room" }] };
  const n0 = { ...r0, hod: "MK", cl: 1 };
  let a = alertsFor("mreqs", null, n0, MH, "Ravi");
  assert.deepEqual(a.map((x) => [x.k, x.to.sort()]), [["mnt_new", ["Raju", "V2"]], ["mnt_hod", ["MK"]]], "maintenance is told exactly as before, the HOD at the same time");
  assert.match(a[1].text, /Please confirm as HOD/);
  assert.equal(pushPayload("mnt_hod", "x").url, "/#go=mnt");
  assert.ok(eligible(U("Ravi")).includes("mnt_hod") && app.includes('["mnt_hod","Maintenance request from my team to confirm (HOD)",0]'));
  // HOD confirming changes no status and tells nobody
  assert.equal(alertsFor("mreqs", n0, { ...n0, hodOk: { by: "MK" } }, MH, "MK").length, 0);
  // done -> raiser asked to close
  a = alertsFor("mreqs", { ...n0, status: "Working" }, { ...n0, status: "Done", who: "Raju" }, MH, "Raju");
  assert.equal(a[0].k, "my_mnt"); assert.match(a[0].text, /Please check the work and close/);
  // closed by HOD -> raiser told; raiser's own close tells nobody
  const dn = { ...n0, status: "Done", who: "Raju" };
  a = alertsFor("mreqs", dn, { ...dn, closed: { by: "MK" } }, MH, "MK"); assert.deepEqual(a.map((x) => [x.k, x.to]), [["my_mnt", ["Ravi"]]]); assert.match(a[0].text, /Closed by MK/);
  assert.equal(alertsFor("mreqs", dn, { ...dn, closed: { by: "Ravi" } }, MH, "Ravi").length, 0);
  // not fixed -> back to maintenance
  a = alertsFor("mreqs", dn, { ...dn, status: "Working", nf: { by: "Ravi", note: "still noisy" } }, MH, "Ravi");
  assert.equal(a[0].k, "mnt_new"); assert.ok(a[0].to.includes("Raju")); assert.match(a[0].text, /Not fixed.*still noisy/);

  // employee app: only their own, only once Done, close or not fixed
  const e = { id: "e1", name: "Ravi" }, rr = { no: 9, eid: "e1", by: "Ravi (Z1)", status: "Done", cl: 1, log: [] };
  assert.equal(mrCloseEmp({ ...rr, eid: "e2" }, e, { ok: true }, "Ravi (Z1)", "t").code, 404);
  assert.match(mrCloseEmp({ ...rr, status: "Working" }, e, { ok: true }, "Ravi (Z1)", "t").error, /not marked this done/);
  assert.match(mrCloseEmp({ ...rr, closed: { by: "MK" } }, e, { ok: true }, "Ravi (Z1)", "t").error, /already closed/);
  let c = mrCloseEmp(rr, e, { ok: true }, "Ravi (Z1)", "t").mr; assert.deepEqual(c.closed, { by: "Ravi (Z1)", at: "t", how: "raiser" }); assert.equal(c.status, "Done"); assert.equal(rr.log.length, 0, "the stored copy is not changed in place");
  c = mrCloseEmp(rr, e, { ok: false, note: "leak again" }, "Ravi (Z1)", "t").mr; assert.equal(c.status, "Working"); assert.equal(c.nf.note, "leak again"); assert.ok(!c.closed);
  const v = mrForEmp({ ...rr, hod: "MK", hodOk: { by: "MK", at: "x", extra: 1 }, closed: { by: "MK", at: "y" } });
  assert.deepEqual([v.hod, v.hodOk, v.cl, v.closed.by], ["MK", { by: "MK", at: "x" }, true, "MK"]);
  const ess = readFileSync(new URL("../netlify/ess.mjs", import.meta.url), "utf8");
  assert.ok(ess.includes('cl: 1 };') && ess.includes("const h = hodFor(md, e); if (h && ukey(h) !== ukey(e.name)) x.hod = h;") && ess.includes('path === "ess/mrclose"'));
  // ERP: new requests carry the HOD and need closing; the list shows HOD and closing states
  assert.ok(app.includes('log:[{st:"Open",by:me.name,at:now}],cl:1};if(img)x.img=img;{const h=mrHodFor(me);if(h)x.hod=h}'));
  assert.ok(app.includes('<option value="hod">HOD to confirm</option><option value="On hold">On hold</option><option value="toclose">Done: to close</option>'));
  assert.ok(my.includes('data-mrok=') && my.includes('api("mrclose",{no,ok,note})'));
  // state helpers
  const sh = app.slice(app.indexOf("const mrClosed="), app.indexOf("const mrAmHod="));
  const { mrClosed, mrToClose, mrHodWait } = new Function(`${sh};return{mrClosed,mrToClose,mrHodWait}`)();
  assert.equal(mrToClose({ status: "Done", cl: 1 }), true); assert.equal(mrToClose({ status: "Done" }), false, "requests from before need no closing");
  assert.equal(mrToClose({ status: "Done", cl: 1, closed: {} }), false); assert.equal(mrClosed({ status: "Closed" }), true);
  assert.equal(mrHodWait({ hod: "MK" }), true); assert.equal(mrHodWait({ hod: "MK", hodOk: {} }), false); assert.equal(mrHodWait({ hod: "MK", status: "Closed" }), false); assert.equal(mrHodWait({}), false);
  // hold / cancel by HOD or Admin (owner 2026-12-02): maintenance and the raiser are told; resume tells maintenance
  const wk = { ...n0, status: "Working", who: "Raju" };
  a = alertsFor("mreqs", wk, { ...wk, status: "On hold", hold: { by: "MK", note: "wait for spares budget", was: "Working" } }, MH, "MK");
  assert.deepEqual(a.map((x) => x.k), ["mnt_new", "my_mnt"]); assert.ok(a[0].to.includes("Raju") && a[1].to[0] === "Ravi"); assert.match(a[0].text, /on hold by MK: wait for spares budget[\s\S]*until it is resumed/);
  a = alertsFor("mreqs", { ...wk, status: "On hold" }, wk, MH, "MK"); assert.deepEqual(a.map((x) => x.k), ["mnt_new"]); assert.match(a[0].text, /Resumed by MK/);
  a = alertsFor("mreqs", n0, { ...n0, status: "Cancelled", closed: { by: "Owner", note: "raised twice" } }, MH, "Owner");
  assert.deepEqual(a.map((x) => [x.k, x.to]), [["mnt_new", ["Raju", "V2"]], ["my_mnt", ["Ravi"]]]); assert.match(a[1].text, /Cancelled as not needed by Owner: raised twice/);
  assert.equal(mrClosed({ status: "Cancelled" }), true); assert.equal(mrHodWait({ hod: "MK", status: "Cancelled" }), false);
  assert.ok(app.includes("const mrCanHold=r=>!!me&&!mrClosed(r)&&r.status!==\"Done\"&&(isRole(\"Admin\")||mrAmHod(r));"), "only Admin or the raiser's HOD, before the work is done");
  assert.ok(app.includes("${ed&&mrOpen(x)?`<button class=\"btn primary\" type=\"button\" id=\"mr-todone\""), "maintenance cannot mark a held or cancelled request done");
  // downtime only while the machine is off (owner 2026-12-02): stopped = Breakdown with down-since; maintenance / HOD / Admin can correct it
  const sx = app.slice(app.indexOf("function mrSetStop("), app.indexOf("const mrStopRow="));
  let saved = 0; const mk = (ok) => new Function("mrCanStop", "dtl", "saveMr", "renderBadges", "toast", "me", "dtShow", "mrNo", `${sx};return mrSetStop`)(() => ok, () => "2026-12-02T10:00", () => saved++, () => {}, () => {}, { name: "Raju" }, (x) => x, (r) => "MR");
  const run = { type: "Electrical", urg: "Normal", log: [] }; assert.equal(mk(true)(run, true), true);
  assert.deepEqual([run.type, run.urg, run.downFrom, run.type0], ["Breakdown", "Urgent", "2026-12-02T10:00", "Electrical"]);
  assert.equal(mk(true)(run, true), false, "already stopped: nothing to do");
  assert.equal(mk(true)(run, false), true); assert.deepEqual([run.type, run.urg, run.downFrom, run.downHrs], ["Electrical", "Normal", "", null]);
  assert.equal(mk(false)(run, true), false, "only maintenance, the HOD or Admin");
  assert.equal(saved, 2); assert.equal(run.log.length, 2);
  assert.ok(app.includes('🔴 Machine is off / stopped: send</button>') && my.includes('🟡 Machine running / not urgent: send</button>'));
  console.log("mnt hod/close ok");
}
