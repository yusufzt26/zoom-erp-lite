// ZPO_DB_URL=postgres://... node test/ess.test.mjs : employee app (ZT My Work) through the API: logins, own data only, applications, alerts, plant-wise HR, private salaries
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import pg from "pg";
import webpush from "web-push";
import { cleanApp, hodFor, mob10, salFor, userInPlant, hrHasIn } from "../netlify/ess.mjs";
// pure parts first (no database)
assert.equal(mob10("+91 98220-12345"), "9822012345");
const md0 = { users: [{ name: "Singh", role: "Department head", dept: "Tool Room" }, { name: "Patil", role: "Staff", dept: "Design" }], depts: [{ name: "TOOL ROOM", hod: "" }, { name: "Design", hod: "Gone" }] };
assert.equal(hodFor(md0, { dept: "Tool room" }), "Singh", "department head by job, any spelling");
assert.equal(hodFor(md0, { dept: "Tool room", rep: "Patil" }), "Patil", "Reports to wins");
assert.equal(hodFor(md0, { dept: "Design" }), "", "HOD who is no longer a user");
assert.match(cleanApp({ kind: "leave", type: "CL", from: "2026-12-03", to: "2026-12-02", reason: "Family work" }, { id: "1" }, "2026-12-01").error, /before/);
assert.match(cleanApp({ kind: "short", from: "2026-12-03", tFrom: "09:00", tTo: "13:00", reason: "Family work" }, { id: "1" }, "2026-12-01").error, /3 hours/);
assert.match(cleanApp({ kind: "gate", from: "2026-11-01", tFrom: "09:00", tTo: "10:00", reason: "Family work" }, { id: "1" }, "2026-12-01").error, /week ago/);
for (const reason of ["", "  ", ".", "ok", "x y"]) assert.match(cleanApp({ kind: "leave", type: "CL", from: "2026-12-03", to: "2026-12-03", reason }, { id: "1" }, "2026-12-01").error, /reason/, "no real reason: " + JSON.stringify(reason));
for (const kind of ["short", "gate"]) assert.match(cleanApp({ kind, from: "2026-12-03", tFrom: "09:00", tTo: "10:00" }, { id: "1" }, "2026-12-01").error, /reason/);
assert.equal(cleanApp({ kind: "gate", from: "2026-12-01", tFrom: "11:00", tTo: "12:30", reason: "Bank", gpType: "Official" }, { id: "1", code: "E1", plant: "P2" }, "2026-12-01").app.mins, 90);
assert.deepEqual(salFor({ hist: [{ from: "2026-04", type: "Monthly", rate: 30000 }, { from: "2026-12", type: "Monthly", rate: 33000 }] }, "2026-11"), { type: "Monthly", rate: 30000 });
const hr1 = { name: "H1", role: "Staff", dept: "HR", plant: "P1", plants: "own" };
assert.ok(userInPlant(hr1, "P1") && !userInPlant(hr1, "P2") && hrHasIn(hr1, "lv.edit", "P1") && !hrHasIn(hr1, "lv.edit", "P2"));
assert.ok(hrHasIn({ name: "H", role: "Staff", dept: "HR", plant: "P1" }, "lv.edit", "P2"), "HR sees both plants unless set to their own");
assert.ok(!hrHasIn({ name: "H", role: "Staff", dept: "HR", prights: { P1: ["v2", "lv.edit"], P2: [] } }, "lv.edit", "P2"), "rights per plant");

if (!process.env.ZPO_DB_URL) { console.log("ess: pure parts ok; API skipped (set ZPO_DB_URL to a test database)"); process.exit(0); }
const db = new pg.Pool({ connectionString: process.env.ZPO_DB_URL });
const sql = (t, p) => db.query(t, p).then((r) => r.rows);
const dir = new URL("../netlify/database/migrations/", import.meta.url);
await sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
for (const f of readdirSync(dir).sort()) await sql(readFileSync(new URL(f, dir), "utf8"));
const masters = { users: [{ name: "Yusuf", role: "Admin" }, { name: "Priya", role: "Staff", dept: "HR", plant: "P1", plants: "own" }, { name: "Asha", role: "Staff", dept: "HR", plant: "P2", plants: "own" }, { name: "Singh", role: "Department head", dept: "Tool Room" }, { name: "Raj", role: "Purchase" }, { name: "Gate1", role: "Staff", dept: "Security", plant: "P1", plants: "own" }],
  depts: [{ name: "Tool Room", hod: "Singh" }], projects: [], plants: [{ id: "P1", name: "Plant 1" }, { id: "P2", name: "Plant 2" }] };
const put = (coll, id, data) => sql("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES($1,$2,$3,nextval('rev_seq'),currval('rev_seq'),'t')", [coll, id, JSON.stringify(data)]);
await put("masters", "_", masters);
const tok = {}; for (const n of masters.users.map((u) => u.name)) { await sql("INSERT INTO logins(name,pass_hash) VALUES($1,'x')", [n]); tok[n] = "t-" + n; await sql("INSERT INTO sessions(token_hash,name,expires_at) VALUES($1,$2,NOW()+interval '1 day')", [createHash("sha256").update(tok[n]).digest("hex"), n]); }
await put("emps", "e1", { id: "e1", code: "E001", name: "Suresh Patil", dept: "Tool Room", mobile: "98220 12345", plant: "P1", status: "Active" });
await put("emps", "e2", { id: "e2", code: "E002", name: "Ravi Jadhav", dept: "Tool Room", mobile: "9822012346", plant: "P2", status: "Active" });
await put("emps", "e3", { id: "e3", code: "E003", name: "Old Hand", dept: "Store", mobile: "9822012347", plant: "P1", status: "Left" });
await put("sal", "e1", { id: "e1", emp: "E001", plant: "P1", hist: [{ from: "2026-01", type: "Monthly", rate: 30000 }] });
await put("sal", "e2", { id: "e2", emp: "E002", plant: "P2", hist: [{ from: "2026-01", type: "Monthly", rate: 26000 }] });
await put("macs", "m1", { id: "m1", code: "M01", name: "VMC", plant: "P1" });
const pushed = []; webpush.sendNotification = async (s, payload) => { pushed.push({ to: s.endpoint.split("/").pop(), ...JSON.parse(payload) }); return { statusCode: 201 }; };
globalThis.fetch = async () => new Response(JSON.stringify({ ok: false }));
const api = (await import("../netlify/functions/api.mjs")).default;
const call = async (t, path, b) => { const r = await api(new Request("https://erp.example/api/" + path, { method: b ? "POST" : "GET", headers: { authorization: "Bearer " + t, "content-type": "application/json" }, body: b ? JSON.stringify(b) : undefined })); return { status: r.status, j: await r.json() }; };
const keys = { p256dh: "B" + "a".repeat(86), auth: "c".repeat(22) };
for (const n of ["Yusuf", "Priya", "Asha", "Singh", "Gate1"]) assert.equal((await call(tok[n], "push", { action: "subscribe", sub: { endpoint: "https://fcm.googleapis.com/fcm/send/" + n, keys } })).status, 200);

// logins: HR of plant 1 cannot make one for a plant 2 employee; nobody without emp.edit can
assert.equal((await call(tok.Raj, "esslogins")).status, 403);
let r = await call(tok.Priya, "esslogins", { action: "make", ids: ["e1", "e2", "e3"] });
assert.deepEqual(r.j.made.map((x) => x.code), ["E001"]); assert.deepEqual(r.j.skipped.map((x) => x.id).sort(), ["e2", "e3"]);
assert.match(r.j.made[0].pin, /^\d{4}$/); assert.equal(r.j.made[0].mobile, "9822012345");
const pin1 = r.j.made[0].pin;
r = await call(tok.Asha, "esslogins", { action: "make", ids: ["e2"] }); const pin2 = r.j.made[0].pin;
assert.ok(!JSON.stringify((await call(tok.Yusuf, "esslogins")).j).includes(pin1), "PINs are never sent back");
// sign in with mobile (any spelling) or code; wrong PIN refused; 5 wrong PINs lock
assert.equal((await call("", "ess/login", { id: "9822012345", pin: "0000" === pin1 ? "1111" : "0000" })).status, 401);
r = await call("", "ess/login", { id: "+91 98220 12345", pin: pin1 }); assert.equal(r.status, 200); assert.equal(r.j.mustChange, true); let t1 = r.j.token;
assert.equal((await call("", "ess/login", { id: "e-001", pin: pin1 })).status, 200, "code in any case or spacing"); assert.equal((await call("", "ess/login", { id: "E01", pin: pin1 })).status, 401);
assert.equal((await call("", "ess/login", { id: "E001", pin: pin1 })).status, 200);
// the employee token is not an ERP login
assert.equal((await call(t1, "sync?since=0")).status, 401); assert.equal((await call(t1, "esslogins")).status, 401);
// set own PIN: weak ones refused
assert.equal((await call(t1, "ess/pin", { current: pin1, pin: "1234" })).status, 400);
assert.equal((await call(t1, "ess/pin", { current: pin1, pin: "4729" })).status, 200);
assert.equal((await call("", "ess/login", { id: "E001", pin: pin1 })).status, 401);
t1 = (await call("", "ess/login", { id: "E001", pin: "4729" })).j.token;
// own data only
await put("att", "E001|2026-12", { id: "E001|2026-12", emp: "E001", d: { "01": { st: "P", in: "08:55" } } });
r = await call(t1, "ess/me?m=2026-12"); assert.equal(r.status, 200);
assert.equal(r.j.emp.code, "E001"); assert.equal(r.j.hod, "Singh"); assert.deepEqual(r.j.sal, { type: "Monthly", rate: 30000 }); assert.equal(r.j.att.d["01"].in, "08:55");
assert.deepEqual(r.j.macs.map((m) => m.code), ["M01"]); assert.ok(!JSON.stringify(r.j).includes("26000"), "no one else's salary");
// apply leave: numbered, to HOD + HR of the employee's plant + Admin
pushed.length = 0;
r = await call(t1, "ess/apply", { kind: "leave", type: "CL", from: "2026-12-07", to: "2026-12-08", reason: "Wedding" });
assert.equal(r.status, 200); assert.equal(r.j.app.no, 1); assert.equal(r.j.app.days, 2); assert.equal(r.j.app.hod, "Singh"); assert.equal(r.j.app.status, "Pending");
assert.deepEqual(pushed.map((x) => x.to).sort(), ["Priya", "Singh", "Yusuf"], "HOD, HR of plant 1 and Admin; not plant 2 HR");
assert.equal((await call(t1, "ess/apply", { kind: "leave", type: "SL", from: "2026-12-08", to: "2026-12-08", reason: "Family work" })).status, 409, "overlapping leave");
const t2 = (await call("", "ess/login", { id: "9822012346", pin: pin2 })).j.token;
pushed.length = 0; r = await call(t2, "ess/apply", { kind: "gate", from: (await call(t2, "ess/me")).j.today, tFrom: "11:00", tTo: "12:00", reason: "Bank" });
assert.equal(r.j.app.no, 2); assert.deepEqual(pushed.map((x) => x.to).sort(), ["Asha", "Singh", "Yusuf"]);
// HOD approves through the ERP (sync): HR is told; HR approves: approved
const lv1 = (await sql("SELECT data FROM records WHERE coll='leaves' AND id='1'"))[0].data;
pushed.length = 0; lv1.hodOk = { by: "Singh", at: "t" }; await call(tok.Singh, "sync", { changes: [{ coll: "leaves", id: "1", data: lv1 }] });
assert.deepEqual(pushed.map((x) => x.to), ["Priya"]); assert.match(pushed[0].body, /Approved by HOD Singh/);
// gate pass approved: the gate of that plant is told (Gate1 is plant 1 only, so not for a plant 2 pass)
const lv2 = (await sql("SELECT data FROM records WHERE coll='leaves' AND id='2'"))[0].data;
pushed.length = 0; Object.assign(lv2, { hodOk: { by: "Singh", at: "t" }, status: "Approved" }); await call(tok.Singh, "sync", { changes: [{ coll: "leaves", id: "2", data: lv2 }] });
assert.ok(!pushed.some((x) => x.to === "Gate1"));
// my applications, cancel a waiting one
r = await call(t1, "ess/me"); assert.deepEqual(r.j.leaves.map((a) => a.no), [1]);
assert.equal((await call(t1, "ess/cancel", { no: 2 })).status, 404, "not someone else's");
assert.equal((await call(t1, "ess/cancel", { no: 1 })).status, 200);
// maintenance request from the phone: a normal MR, to maintenance
r = await call(t1, "ess/mr", { mac: "m1", prob: "Spindle noise", stop: true }); assert.equal(r.j.no, 1);
const mr = (await sql("SELECT data FROM records WHERE coll='mreqs' AND id='1'"))[0].data; assert.equal(mr.by, "Suresh Patil (E001)"); assert.equal(mr.type, "Breakdown"); assert.equal(mr.macName, "M01 · VMC");
// salaries: only HR of that plant, Admin and Director get them, and only they can change them
const salOf = async (n) => (await call(tok[n], "sync?since=0")).j.records.filter((x) => x.coll === "sal" && !x.deleted).map((x) => x.id).sort();
assert.deepEqual(await salOf("Yusuf"), ["e1", "e2"]); assert.deepEqual(await salOf("Priya"), ["e1"]); assert.deepEqual(await salOf("Asha"), ["e2"]); assert.deepEqual(await salOf("Raj"), []); assert.deepEqual(await salOf("Singh"), []);
r = await call(tok.Raj, "sync", { changes: [{ coll: "sal", id: "e1", data: { id: "e1", plant: "P1", hist: [{ from: "2026-01", type: "Monthly", rate: 99999 }] } }] }); assert.match(r.j.results[0].error, /Only HR/);
r = await call(tok.Asha, "sync", { changes: [{ coll: "sal", id: "e1", data: { id: "e1", plant: "P1", hist: [] } }] }); assert.match(r.j.results[0].error, /Only HR/, "other plant's HR");
r = await call(tok.Priya, "sync", { changes: [{ coll: "sal", id: "e1", data: { id: "e1", plant: "P1", hist: [{ from: "2026-01", type: "Monthly", rate: 31000 }] } }] }); assert.ok(r.j.results[0].rev);
// stop a login: signed out at once
await call(tok.Priya, "esslogins", { action: "stop", ids: ["e1"] }); assert.equal((await call(t1, "ess/me")).status, 401);
assert.equal((await call(tok.Priya, "esslogins", { action: "stop", ids: ["e2"] })).status, 403, "other plant");
// lock after 5 wrong PINs
for (let i = 0; i < 5; i++) await call("", "ess/login", { id: "E002", pin: "000" + i === pin2 ? "9999" : "000" + i });
assert.equal((await call("", "ess/login", { id: "E002", pin: pin2 })).status, 429);
await db.end(); console.log("ess ok");
