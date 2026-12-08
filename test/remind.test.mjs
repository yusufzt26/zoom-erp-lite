// node test/remind.test.mjs (ZPO_DB_URL=postgres://... for the API part): waiting time on approvals and the Remind button (owner 2026-12-06, option A)
import assert from "node:assert/strict";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { waitStart, waitHours, waitText, raisedBy, remindAlerts, remindCheck, REMIND_GAP_H } from "../netlify/remind.mjs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
const H = (h) => new Date(Date.now() - h * 36e5).toISOString();

// ---------- when the wait started ----------
assert.equal(waitStart("reqs", { status: "Submitted", subAt: "2026-12-01", subTs: "2026-12-01T05:00:00.000Z" }), "2026-12-01T05:00:00.000Z");
assert.equal(waitStart("reqs", { status: "Submitted", subAt: "2026-12-01" }), "2026-12-01", "old requests have only the date");
assert.equal(waitStart("reqs", { status: "Checked", subTs: "a", chkTs: "b" }), "b", "with the director: since the HOD checked it");
assert.equal(waitStart("reqs", { status: "Approved", subTs: "a" }), "", "with Purchase is not an approval");
const po = { no: "P2/PO/1", status: "Pending approval", history: [{ by: "Desk", action: "Saved as draft", at: "x" }, { by: "Desk", action: "Sent for approval", at: "2026-12-03T10:00:00Z" }] };
assert.equal(waitStart("saved", po), "2026-12-03T10:00:00Z");
assert.equal(waitStart("saved", { status: "Approved", rvd: { status: "Pending approval", history: [{ by: "Desk", action: "Revision 1 sent for approval", at: "r1" }] } }), "r1", "a revision waiting");
assert.equal(raisedBy("saved", po), "Desk");
assert.equal(waitStart("leaves", { status: "Pending", at: "a0", log: [{ st: "Applied", at: "a0" }, { st: "HOD approved", at: "a1" }] }), "a1", "after the HOD: since the HOD's OK");
assert.equal(waitStart("adv", { status: "Approved", at: "a0" }), "");
assert.equal(waitStart("kz", { status: "Evaluated", at: "a0", log: [{ at: "a2" }] }), "a2");
assert.equal(waitStart("pcr", { status: "Pending", at: "p" }), "p");

// ---------- how it reads ----------
assert.deepEqual([0.5, 5, 24, 30, 50, 72, 80, 240].map(waitText), ["under 1 hour", "5 hours", "1 day", "1 day 6 h", "2 days 2 h", "3 days", "3 days", "10 days"]);
assert.ok(Math.abs(waitHours(H(30)) - 30) < 0.01);
assert.ok(waitHours("2026-12-01", Date.parse("2026-12-02T00:00:00+05:30")) === 24, "a plain date counts from midnight India time");

// ---------- who gets the reminder ----------
const masters = { users: [{ name: "Yusuf", role: "Admin" }, { name: "Vikas", role: "Director" }, { name: "Desk", role: "Purchase" }, { name: "Niksal", role: "Staff", dept: "Design" }, { name: "MK", role: "Department head", dept: "Design" }, { name: "Raju", role: "Staff", dept: "Design" }, { name: "Priya", role: "Staff", dept: "HR", plant: "P1" }] };
let A = remindAlerts("reqs", { no: "R1", by: "Niksal", dept: "Design", status: "Submitted", checker: "MK", checker2: "Raju", subTs: H(50), lines: [{ desc: "EN-31" }] }, masters, "Niksal");
assert.deepEqual(A.map((a) => [a.k, a.to]), [["req_check", ["MK", "Raju"]]], "the HOD and the backup approver");
assert.match(A[0].text, /^⏰ Reminder from Niksal: waiting 2 days 2 h\n<b>Purchase request R1/);
A = remindAlerts("reqs", { no: "R1", by: "Niksal", status: "Checked", chkTs: H(3) }, masters, "Niksal");
assert.deepEqual(A.map((a) => [a.k, a.to]), [["req_approve", ["Vikas"]]]);
A = remindAlerts("saved", po, masters, "Desk"); assert.deepEqual(A.map((a) => [a.k, a.to]), [["po_approval", ["Vikas"]]]);
A = remindAlerts("pcr", { no: 7, by: "Priya", amt: 2500, purpose: "Tea", status: "Pending", at: H(5) }, masters, "Priya"); assert.deepEqual(A[0].to, ["Yusuf", "Vikas"]); assert.match(A[0].text, /Petty cash PC-7/);
A = remindAlerts("leaves", { no: 3, kind: "leave", type: "L", from: "2026-12-10", to: "2026-12-10", days: 1, name: "Suresh", emp: "E1", plant: "P1", hod: "MK", status: "Pending", hodOk: { by: "MK", at: H(2) }, at: H(30), log: [{ at: H(30) }, { at: H(2) }] }, masters, "Suresh");
assert.deepEqual(A.map((a) => a.to), [["Priya"]], "after the HOD: only HR");
assert.deepEqual(remindAlerts("reqs", { status: "Approved" }, masters, "Niksal"), [], "nothing once it is approved");

// ---------- who may press it, and how often ----------
const rq = { no: "R1", by: "Niksal", status: "Submitted", subTs: H(5) };
assert.equal(remindCheck("reqs", rq, { name: "Niksal" }, ""), "");
assert.match(remindCheck("reqs", rq, { name: "Raju" }, ""), /Only the person who raised it/);
assert.equal(remindCheck("reqs", rq, { name: "Vikas", admin: true }, ""), "", "Admin / Director may chase anything");
assert.match(remindCheck("reqs", rq, { name: "Niksal" }, H(3)), /already sent 3 hours ago\. You can remind again after 17 hours/);
assert.equal(remindCheck("reqs", rq, { name: "Niksal" }, H(REMIND_GAP_H + 0.1)), "");
assert.equal(remindCheck("leaves", { eid: "e1", status: "Pending", at: H(1) }, { emp: "e2" }, ""), "Not found", "an employee only for their own");
assert.match(remindCheck("reqs", { ...rq, status: "Approved" }, { name: "Niksal" }, ""), /not waiting/);

// ---------- the ERP and MY ZT keep the same rules ----------
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert.ok(i > 0 && j > i, "missing " + a); return s.slice(i, j); };
const W = new Function(cut(app, "function waitLast(", "function waitWith(") + "return{waitStart,waitHours,waitShort,raisedBy}")();
for (const [c, d] of [["reqs", rq], ["reqs", { status: "Checked", chkTs: "b" }], ["saved", po], ["pcr", { status: "Pending", at: "p" }], ["kz", { status: "Submitted", at: "k" }], ["leaves", { status: "Pending", log: [{ at: "l" }] }]]) {
  assert.equal(W.waitStart(c, d), waitStart(c, d), c); assert.equal(W.raisedBy(c, d), raisedBy(c, d)); }
assert.equal(W.waitShort(30), "1 day 6 h"); assert.equal(W.waitShort(5), "5 h");
const MY = new Function(cut(my, "const wLast=", "let REM=") + "return{wStart}")();
for (const [c, d] of [["leaves", { status: "Pending", at: "a", log: [{ at: "b" }] }], ["adv", { status: "Pending", at: "a" }], ["kz", { status: "Evaluated", log: [{ at: "k" }] }]]) assert.equal(MY.wStart(c, d), waitStart(c, d), "MY ZT " + c);
assert.ok(app.includes('stChip(r.status)+reqPendChip(r)+reqStoreChip(r)+waitCell("reqs",r)'), "requests list");
assert.ok(app.includes('${waitCell("saved",s)}${payChip(s)}'), "PO list");
assert.ok(app.includes('${chip(x)}${waitCell("pcr",x)}'), "petty cash list");
assert.ok(app.includes('["Waiting"],["Actions","act"]') && app.includes('ws:waitStart("saved",s0)'), "To approve page");
assert.ok(app.includes("cur.subTs=new Date().toISOString()") && app.includes("cur.chkTs=new Date().toISOString()"), "requests keep the time, not only the date");
assert.ok(my.includes('wLine("leaves",a,') && my.includes('wLine("adv",a,') && my.includes('wLine("kz",k,'), "MY ZT lists");

if (!process.env.ZPO_DB_URL) { console.log("remind: pure parts ok; API skipped (set ZPO_DB_URL to a test database)"); process.exit(0); }
// ---------- through the API ----------
const pg = (await import("pg")).default, webpush = (await import("web-push")).default;
const db = new pg.Pool({ connectionString: process.env.ZPO_DB_URL });
const sql = (t, p) => db.query(t, p).then((r) => r.rows);
const dir = new URL("../netlify/database/migrations/", import.meta.url);
await sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
for (const f of readdirSync(dir).sort()) await sql(readFileSync(new URL(f, dir), "utf8"));
const MS = { ...masters, users: [...masters.users, { name: "Singh", role: "Department head", dept: "Tool Room" }], depts: [{ name: "Tool Room", hod: "Singh" }], projects: [], plants: [{ id: "P1", name: "Plant 1" }] };
const put = (coll, id, data) => sql("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES($1,$2,$3,nextval('rev_seq'),currval('rev_seq'),'t') ON CONFLICT (coll,id) DO UPDATE SET data=EXCLUDED.data", [coll, id, JSON.stringify(data)]);
await put("masters", "_", MS);
const tok = {}; for (const n of MS.users.map((u) => u.name)) { await sql("INSERT INTO logins(name,pass_hash) VALUES($1,'x')", [n]); tok[n] = "t-" + n; await sql("INSERT INTO sessions(token_hash,name,expires_at) VALUES($1,$2,NOW()+interval '1 day')", [createHash("sha256").update(tok[n]).digest("hex"), n]); }
const pushed = []; webpush.sendNotification = async (s, payload) => { pushed.push({ to: s.endpoint.split("/").pop(), ...JSON.parse(payload) }); return { statusCode: 201 }; };
globalThis.fetch = async () => new Response(JSON.stringify({ ok: false }));
const api = (await import("../netlify/functions/api.mjs")).default;
const call = async (t, path, b) => { const r = await api(new Request("https://erp.example/api/" + path, { method: b ? "POST" : "GET", headers: { authorization: "Bearer " + t, "content-type": "application/json" }, body: b ? JSON.stringify(b) : undefined })); return { status: r.status, j: await r.json() }; };
const keys = { p256dh: "B" + "a".repeat(86), auth: "c".repeat(22) };
for (const n of ["Vikas", "MK", "Raju", "Singh", "Priya"]) assert.equal((await call(tok[n], "push", { action: "subscribe", sub: { endpoint: "https://fcm.googleapis.com/fcm/send/" + n, keys } })).status, 200);
await put("reqs", "R1", { no: "R1", by: "Niksal", dept: "Design", status: "Submitted", checker: "MK", checker2: "Raju", subAt: "2026-12-03", subTs: H(70), lines: [{ desc: "EN-31 bar" }] });
await put("saved", "P2/PO/1", po);
let r = await call(tok.Raju, "remind", { coll: "reqs", id: "R1" }); assert.equal(r.status, 400); assert.match(r.j.error, /Only the person/);
pushed.length = 0; r = await call(tok.Niksal, "remind", { coll: "reqs", id: "R1" });
assert.equal(r.status, 200, JSON.stringify(r.j)); assert.deepEqual(r.j.to, ["MK", "Raju"]); assert.equal(r.j.sent, 2);
assert.deepEqual(pushed.map((x) => x.to).sort(), ["MK", "Raju"]); assert.match(pushed[0].title, /^⏰ Reminder from Niksal: waiting 2 days 2[12] h/); assert.match(pushed[0].body, /^Purchase request R1/);
r = await call(tok.Niksal, "remind", { coll: "reqs", id: "R1" }); assert.equal(r.status, 400); assert.match(r.j.error, /already sent/, "once in 20 hours");
r = await call(tok.Niksal, "remind"); assert.deepEqual(r.j.reminds.map((x) => x.id), ["R1"]);
pushed.length = 0; r = await call(tok.Desk, "remind", { coll: "saved", id: "P2/PO/1" }); assert.equal(r.status, 200); assert.deepEqual(pushed.map((x) => x.to), ["Vikas"]);
r = await call(tok.Desk, "remind", { coll: "grns", id: "1" }); assert.equal(r.status, 404);
// MY ZT: the employee reminds on their own leave
await put("emps", "e1", { id: "e1", code: "E001", name: "Suresh Patil", dept: "Tool Room", mobile: "98220 12345", plant: "P1", status: "Active" });
const pin = (await call(tok.Yusuf, "esslogins", { action: "make", ids: ["e1"] })).j.made[0].pin;
const t1 = (await call("", "ess/login", { id: "E001", pin })).j.token;
r = await call(t1, "ess/apply", { kind: "short", from: new Date().toISOString().slice(0, 10), tFrom: "09:00", tTo: "10:00", reason: "Bank work" }); assert.equal(r.status, 200);
const no = r.j.app.no;
pushed.length = 0; r = await call(t1, "ess/remind", { coll: "leaves", no }); assert.equal(r.status, 200, JSON.stringify(r.j));
assert.deepEqual(pushed.map((x) => x.to).sort(), ["Priya", "Singh"], "HOD and HR"); assert.match(pushed[0].title, /Reminder from Suresh Patil/);
assert.deepEqual((await call(t1, "ess/remind")).j.reminds.map((x) => x.coll), ["leaves"], "MY ZT sees only its own kinds");
assert.equal((await call(t1, "ess/remind", { coll: "reqs", no: "R1" })).status, 404, "an employee cannot remind on ERP documents");
if (process.env.DUMP_ME) writeFileSync(process.env.DUMP_ME, JSON.stringify((await call(t1, "ess/me")).j));
await db.end(); console.log("remind ok");
