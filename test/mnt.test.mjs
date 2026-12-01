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
const mntStats = new Function(`${ms};return mntStats`)();
const S = mntStats([{ at: "2026-11-03T05:00:00Z", type: "Breakdown", mac: "a", macName: "M01", status: "Done", downHrs: 4, cost: 500 },
  { at: "2026-11-20T05:00:00Z", type: "Breakdown", mac: "a", macName: "M01", status: "Done", downHrs: 2 },
  { at: "2026-11-21T05:00:00Z", type: "Breakdown", mac: "b", macName: "M02", status: "Working" },
  { at: "2026-11-22T05:00:00Z", type: "Electrical", area: "Bay 2", status: "Open" }, { at: "2026-09-01T05:00:00Z", type: "Breakdown", mac: "b", status: "Done", downHrs: 9 }],
  (d) => d >= "2026-11-01", new Date("2026-11-30T12:00:00Z").getTime());
assert.equal(S.req, 4); assert.equal(S.brk, 3); assert.equal(S.hrs, 6); assert.equal(S.avg, 3); assert.equal(S.open, 2); assert.equal(S.cost, 500);
assert.deepEqual([S.macs[0].name, S.macs[0].n, S.macs[0].hrs, S.macs[0].cost], ["M01", 2, 6, 500]); assert.equal(S.macs[1].open, 1);
assert.equal(S.mon.length, 6); assert.equal(S.mon[5].m, "2026-11"); assert.equal(S.mon[5].hrs, 6); assert.equal(S.mon[3].brk, 1);
// department heads see their department's requests (raised by its people or on its machines) and its PM tasks; machines carry a department
assert.ok(app.includes("const mrCanSee=r=>mrSeesAll()||mrMine(r)||mrMyDept(r);") && app.includes('["dept","Department (uses the machine)","depts"]') && app.includes('mdept:m?m.dept||"":""'));
// maintenance people add a missing machine from the picker
assert.ok(app.includes('<option value="__new">+ Add a machine not in the list</option>') && app.includes("function macQuick(pl){if(!has(\"mnt.create\"))return null;"));
// HR department, HODs, Admin and Director see all maintenance, both plants, with a Home summary
assert.ok(app.includes('const mrSeesAll=()=>has("mnt.view")||has("mnt.edit")||(!!me&&isHrDept(me))||mntIsHod();') && app.includes('"Machines down (maintenance)"'));
console.log("mnt ok");
