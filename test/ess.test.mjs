// ZPO_DB_URL=postgres://... node test/ess.test.mjs : employee app (MY ZT My Work) through the API: logins, own data only, applications, alerts, plant-wise HR, private salaries
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import pg from "pg";
import webpush from "web-push";
import { cleanApp, hodFor, mob10, salFor, userInPlant, hrHasIn, advOver, advCheck, guarList } from "../netlify/ess.mjs";
// advance above HR's eligibility needs a guarantor: amount asked + still to recover from earlier advances
assert.equal(advOver({}, [], 90000, "2026-12-03"), false, "no eligibility set: never");
assert.equal(advOver({ advLim: 10000 }, [], 10000, "2026-12-03"), false, "up to the limit: no guarantor");
assert.equal(advOver({ advLim: 10000 }, [], 10001, "2026-12-03"), true);
assert.equal(advOver({ advLim: 10000 }, [{ status: "Paid", amt: 6000, months: 3, from: "2026-11" }], 5000, "2026-12-03"), false, "4000 still owed (Dec and Jan parts) + 5000 = 9000");
assert.equal(advOver({ advLim: 10000 }, [{ status: "Paid", amt: 6000, months: 3, from: "2026-11" }], 6001, "2026-12-03"), true, "4000 owed + 6001");
// owner 2026-12-17 + 2026-12-22: asked + still to recover vs monthly salary: up to 90% free, above 90% not eligible in MY ZT (discuss with HR)
{ const S = { hist: [{ from: "2026-01", type: "Monthly", rate: 20000 }, { from: "2027-01", type: "Monthly", rate: 50000 }] }, T = "2026-12-17";
  assert.deepEqual(advCheck(null, [], 99999, T), { need: false, cap: false }, "no salary set: no cap");
  assert.deepEqual(advCheck({ advLim: 5000 }, [], 6000, T), { need: true, cap: false }, "no salary: HR's eligibility still asks a guarantor");
  assert.deepEqual(advCheck(S, [], 18000, T), { need: false, cap: false }, "exactly 90%");
  assert.deepEqual(advCheck(S, [], 18001, T), { need: false, cap: true }, "above 90%: not eligible");
  assert.deepEqual(advCheck(S, [], 30001, T), { need: false, cap: true });
  assert.deepEqual(advCheck({ ...S, advLim: 10000 }, [], 18001, T), { need: false, cap: true }, "a guarantor does not help above 90%");
  assert.deepEqual(advCheck({ ...S, advLim: 10000 }, [], 12000, T), { need: true, cap: false }, "HR's lower eligibility still counts");
  const P = [{ status: "Paid", amt: 6000, months: 3, from: "2026-11" }];
  assert.deepEqual(advCheck(S, P, 14000, T), { need: false, cap: false }, "4000 still to recover + 14000 = 90%");
  assert.deepEqual(advCheck(S, P, 14001, T), { need: false, cap: true }, "4000 + 14001 above 90%");
  assert.deepEqual(advCheck({ ...S, advLim: 10000 }, P, 6001, T), { need: true, cap: false }, "4000 + 6001 above HR eligibility, below 90%");
  const W = { hist: [{ from: "2026-01", type: "Daily", rate: 700 }] }; // 700 x 26 = 18200
  assert.deepEqual(advCheck(W, [], 16380, T, { otDiv: 26 }), { need: false, cap: false });
  assert.deepEqual(advCheck(W, [], 16381, T), { need: false, cap: true }); }
assert.deepEqual(guarList([{ id: "a", name: "Me", plant: "P1" }, { id: "b", name: "Zed", plant: "P1" }, { id: "c", name: "Ali", plant: "P1", status: "Left" }, { id: "d", name: "Bob", plant: "P2" }, { id: "e", name: "Amy" }], { id: "a", plant: "P1" }).map((g) => g.id), ["e", "b"], "same plant, working, not self");

// pure parts first (no database)
assert.equal(mob10("+91 98220-12345"), "9822012345");
const md0 = { users: [{ name: "Singh", role: "Department head", dept: "Tool Room" }, { name: "Patil", role: "Staff", dept: "Design" }], depts: [{ name: "TOOL ROOM", hod: "" }, { name: "Design", hod: "Gone" }] };
assert.equal(hodFor(md0, { dept: "Tool room" }), "Singh", "department head by job, any spelling");
assert.equal(hodFor(md0, { dept: "Tool room", rep: "Patil" }), "Patil", "Reports to wins");
assert.equal(hodFor(md0, { dept: "Design" }), "", "HOD who is no longer a user");
assert.match(cleanApp({ kind: "leave", type: "CL", from: "2026-12-03", to: "2026-12-02", reason: "Family work" }, { id: "1" }, "2026-12-01").error, /before/);
assert.match(cleanApp({ kind: "short", from: "2026-12-03", tFrom: "09:00", tTo: "13:00", reason: "Family work" }, { id: "1" }, "2026-12-01").error, /3 hours/);
assert.match(cleanApp({ kind: "gate", from: "2026-11-01", tFrom: "09:00", tTo: "10:00", reason: "Family work" }, { id: "1" }, "2026-12-01").error, /week ago/);
// the phone sends a plain leave (no type): kept as "L", paid unless HR changes it to LWP
{ const o = cleanApp({ kind: "leave", from: "2026-12-03", to: "2026-12-03", reason: "Family work" }, { id: "1" }, "2026-12-01"); assert.equal(o.error, undefined); }
assert.match(cleanApp({ kind: "leave", type: "XX", from: "2026-12-03", to: "2026-12-03", reason: "Family work" }, { id: "1" }, "2026-12-01").error, /type/);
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
const masters = { users: [{ name: "Yusuf", role: "Admin" }, { name: "Priya", role: "Staff", dept: "HR", plant: "P1", plants: "own" }, { name: "Asha", role: "Staff", dept: "HR", plant: "P2", plants: "own" }, { name: "Singh", role: "Department head", dept: "Tool Room" }, { name: "Raj", role: "Purchase" }, { name: "Gate1", role: "Staff", dept: "Security", plant: "P1", plants: "own" }, { name: "Dev", role: "Director" }, { name: "Kiran", role: "Accounts", plant: "P1", plants: "own" }],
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
assert.equal(r.j.app.call, true, "leave dated up to tomorrow (here: already past): the HOD must be called before approving");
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
assert.equal(mr.img, undefined, "no photo: nothing extra");
// with an optional photo: the photo is kept apart (collection mrimg), the request carries only its key; only the reporter sees it in the app
{ const img = "data:image/jpeg;base64," + "A".repeat(4000);
  assert.equal((await call(t1, "ess/mr", { mac: "m1", prob: "Oil leak", stop: false, img: "data:text/html;base64,AAAA" })).status, 400, "not a picture");
  assert.equal((await call(t1, "ess/mr", { mac: "m1", prob: "Oil leak", stop: false, img: "data:image/jpeg;base64," + "A".repeat(700000) })).status, 400, "too big");
  r = await call(t1, "ess/mr", { mac: "m1", prob: "Oil leak", stop: false, img }); const no = r.j.no;
  const m2 = (await sql("SELECT data FROM records WHERE coll='mreqs' AND id=$1", [String(no)]))[0].data; assert.match(m2.img, /^m[A-Za-z0-9_-]{10,20}$/); assert.ok(!JSON.stringify(m2).includes("base64"));
  assert.equal((await call(t1, "ess/mrimg?id=" + m2.img)).j.img, img);
  assert.equal((await call(t2, "ess/mrimg?id=" + m2.img)).status, 404, "another employee cannot fetch it");
  assert.equal((await call(t1, "ess/me")).j.mreqs.find((x) => x.no === no).img, m2.img);
  // ERP: maintenance fetches it; it is never in /api/sync
  assert.equal((await call(tok.Yusuf, "mrimg?id=" + m2.img)).j.img, img);
  assert.ok(!(await call(tok.Yusuf, "sync?since=0")).j.records.some((x) => x.coll === "mrimg"));
  // ERP form: photo saved first, then the request (synced as usual) carries the key
  assert.equal((await call(tok.Raj, "mrimg", { img: "nope" })).status, 400);
  r = await call(tok.Raj, "mrimg", { img, plant: "P1" }); assert.match(r.j.id, /^m[A-Za-z0-9_-]{10,20}$/);
  assert.equal((await call(tok.Singh, "mrimg?id=" + r.j.id)).j.img, img); assert.equal((await call(tok.Singh, "mrimg?id=bad")).status, 404);
  assert.equal((await call("", "mrimg?id=" + r.j.id)).status, 401, "signed in only");
  // a photo cannot be written through sync
  r = await call(tok.Raj, "sync", { changes: [{ coll: "mrimg", id: "mAAAAAAAAAAAA", data: { img } }] }); assert.ok(r.j.results[0].error); }
// salaries: only HR of that plant, Admin and Director get them, and only they can change them
const salOf = async (n) => (await call(tok[n], "sync?since=0")).j.records.filter((x) => x.coll === "sal" && !x.deleted).map((x) => x.id).sort();
assert.deepEqual(await salOf("Yusuf"), ["e1", "e2"]); assert.deepEqual(await salOf("Priya"), ["e1"]); assert.deepEqual(await salOf("Asha"), ["e2"]); assert.deepEqual(await salOf("Raj"), []); assert.deepEqual(await salOf("Singh"), []);
r = await call(tok.Raj, "sync", { changes: [{ coll: "sal", id: "e1", data: { id: "e1", plant: "P1", hist: [{ from: "2026-01", type: "Monthly", rate: 99999 }] } }] }); assert.match(r.j.results[0].error, /Only HR/);
r = await call(tok.Asha, "sync", { changes: [{ coll: "sal", id: "e1", data: { id: "e1", plant: "P1", hist: [] } }] }); assert.match(r.j.results[0].error, /Only HR/, "other plant's HR");
r = await call(tok.Priya, "sync", { changes: [{ coll: "sal", id: "e1", data: { id: "e1", plant: "P1", hist: [{ from: "2026-01", type: "Monthly", rate: 31000 }] } }] }); assert.ok(r.j.results[0].rev);
// old salary paid, imported by HR: the employee sees that month and the list of paid months, without who entered it
r = await call(tok.Priya, "sync", { changes: [{ coll: "sal", id: "e1", data: { id: "e1", plant: "P1", hist: [{ from: "2026-01", type: "Monthly", rate: 31000 }], paid: { "2025-04": { days: 30, gross: 24000, pf: 1440, pt: 200, net: 22360, by: "Priya", src: "import" }, "2025-05": { gross: 23000, net: 21000 } } } }] }); assert.ok(r.j.results[0].rev);
r = await call(t1, "ess/me?m=2025-04"); assert.deepEqual(r.j.paid, { days: 30, gross: 24000, pf: 1440, pt: 200, net: 22360 }); assert.deepEqual(r.j.paidList.map((p) => p.m), ["2025-05", "2025-04"]);
assert.equal((await call(t1, "ess/me?m=2025-06")).j.paid, null);
// ---------- part 2: salary advance (HOD and HR, then Admin or Director, then Accounts pay and close), kaizen (HOD + HR evaluate, Admin decides), anonymous feedback, notices
assert.match((await call(t1, "ess/adv", { amt: 5000, months: 3, reason: "x" })).j.error, /reason/);
assert.match((await call(t1, "ess/adv", { amt: 5000, months: 30, reason: "School fees" })).j.error, /months/);
pushed.length = 0; r = await call(t1, "ess/adv", { amt: 6000, months: 3, reason: "School fees for my son" }); assert.equal(r.j.adv.no, 1); assert.equal(r.j.adv.hod, "Singh");
assert.deepEqual(pushed.map((x) => x.to).sort(), ["Priya", "Singh"], "advance goes to the HOD and HR of that plant first");
assert.equal((await call(t1, "ess/adv", { amt: 1000, months: 1, reason: "Another one please" })).status, 409, "one open advance at a time");
// private: HR of that plant, Admin, Director and the employee's HOD see it; others, the other plant's HR and Accounts (until approved) do not
const advOf = async (n) => (await call(tok[n], "sync?since=0")).j.records.filter((x) => x.coll === "adv" && !x.deleted).map((x) => x.id);
assert.deepEqual(await advOf("Singh"), ["1"]); assert.deepEqual(await advOf("Priya"), ["1"]); assert.deepEqual(await advOf("Asha"), []); assert.deepEqual(await advOf("Raj"), []);
assert.deepEqual(await advOf("Dev"), ["1"]); assert.deepEqual(await advOf("Kiran"), [], "Accounts do not see an advance waiting for approval");
// the HOD may only add their approval; changing the amount is refused
let adv = (await sql("SELECT data FROM records WHERE coll='adv' AND id='1'"))[0].data;
r = await call(tok.Singh, "sync", { changes: [{ coll: "adv", id: "1", data: { ...adv, amt: 60000, hodOk: { by: "Singh", at: "t" } } }] }); assert.match(r.j.results[0].error, /HOD/);
pushed.length = 0; r = await call(tok.Singh, "sync", { changes: [{ coll: "adv", id: "1", data: { ...adv, hodOk: { by: "Singh", at: "t" } } }] }); assert.ok(r.j.results[0].rev);
assert.deepEqual(pushed.map((x) => x.to), [], "HR has not approved yet: nobody new to tell");
adv = (await sql("SELECT data FROM records WHERE coll='adv' AND id='1'"))[0].data;
r = await call(tok.Singh, "sync", { changes: [{ coll: "adv", id: "1", data: { ...adv, admOk: { by: "Singh", at: "t" }, status: "Approved" } }] }); assert.match(r.j.results[0].error, /HOD/, "the HOD cannot approve as Admin");
r = await call(tok.Dev, "sync", { changes: [{ coll: "adv", id: "1", data: { ...adv, admOk: { by: "Dev", at: "t" }, status: "Approved" } }] }); assert.ok(r.j.results[0].error, "the Director waits for HR");
pushed.length = 0; await call(tok.Priya, "sync", { changes: [{ coll: "adv", id: "1", data: { ...adv, hrOk: { by: "Priya", at: "t" } } }] });
assert.deepEqual(pushed.map((x) => x.to), ["Yusuf"]); assert.match(pushed[0].body, /Waiting for the Admin or Director/);
adv = (await sql("SELECT data FROM records WHERE coll='adv' AND id='1'"))[0].data;
r = await call(tok.Dev, "sync", { changes: [{ coll: "adv", id: "1", data: { ...adv, amt: 9000, admOk: { by: "Dev", at: "t" }, status: "Approved" } }] }); assert.ok(r.j.results[0].error, "the Director cannot change the amount");
assert.equal((await call(tok.Kiran, "push", { action: "subscribe", sub: { endpoint: "https://fcm.googleapis.com/fcm/send/Kiran", keys } })).status, 200);
pushed.length = 0; r = await call(tok.Dev, "sync", { changes: [{ coll: "adv", id: "1", data: { ...adv, admOk: { by: "Dev", at: "t" }, status: "Approved" } }] }); assert.ok(r.j.results[0].rev, "the Director gives the final approval");
assert.deepEqual(pushed.map((x) => x.to), ["Kiran"], "Accounts of that plant are told to pay");
assert.deepEqual(await advOf("Kiran"), ["1"], "Accounts see it once approved");
adv = (await sql("SELECT data FROM records WHERE coll='adv' AND id='1'"))[0].data;
r = await call(tok.Kiran, "sync", { changes: [{ coll: "adv", id: "1", data: { ...adv, amt: 1, status: "Paid", paidOn: "2026-11-20", from: "2026-12" } }] }); assert.ok(r.j.results[0].error, "Accounts cannot change the amount");
r = await call(tok.Kiran, "sync", { changes: [{ coll: "adv", id: "1", data: { ...adv, status: "Paid", paidOn: "2026-11-20", from: "2026-12", paidBy: "Kiran" } }] }); assert.ok(r.j.results[0].rev, "Accounts pay and close");
r = await call(t1, "ess/me?m=2026-12"); assert.equal(r.j.advs[0].status, "Paid"); assert.deepEqual(r.j.ded, { pf: false, esic: false, pt: false, pfOut: false, esiOut: false });
{ const { default: _ } = await import("../public/hr-calc.js"); const H = globalThis.HRC; assert.equal(H.advDue(r.j.advs, "2026-12").due, 2000); assert.equal(H.advDue(r.j.advs, "2027-02").left, 0); }
// guarantor: HR sets eligibility on the salary (never sent to MY ZT); above it the employee must pick another working employee of the plant
await put("emps", "e9", { id: "e9", code: "E009", name: "Anil More", dept: "Store", mobile: "9822012349", plant: "P1", status: "Active" });
await sql(`UPDATE records SET data=data||'{"advLim":10000}'::jsonb WHERE coll='sal' AND id='e1'`);
assert.ok(!JSON.stringify((await call(t1, "ess/me?m=2026-12")).j).includes("advLim"), "eligibility never reaches the phone");
r = await call(t1, "ess/advneed", { amt: 4000 }); assert.equal(r.j.need, false, "6000 owed + 4000 = limit"); assert.deepEqual(r.j.list.map((g) => g.id), ["e9"], "guarantor list always offered (PR #292)");
r = await call(t1, "ess/advneed", { amt: 4001 }); assert.equal(r.j.need, true); assert.deepEqual(r.j.list.map((g) => g.id), ["e9"]); assert.ok(!JSON.stringify(r.j).includes("10000"));
assert.match((await call(t1, "ess/adv", { amt: 5000, months: 2, reason: "House repair work" })).j.error, /guarantor/);
assert.match((await call(t1, "ess/adv", { amt: 5000, months: 2, reason: "House repair work", g: "e2" })).j.error, /guarantor/, "other plant");
assert.match((await call(t1, "ess/adv", { amt: 5000, months: 2, reason: "House repair work", g: "e1" })).j.error, /guarantor/, "not self");
pushed.length = 0; r = await call(t1, "ess/adv", { amt: 5000, months: 2, reason: "House repair work", g: "e9" }); assert.equal(r.j.adv.gName, "Anil More"); assert.equal(r.j.adv.gCode, "E009");
assert.ok(pushed.length && pushed.every((x) => /Guarantor: Anil More \(E009\)/.test(x.body)), "approvers are told who stands guarantee");
assert.equal((await call(t1, "ess/advcancel", { no: r.j.adv.no })).j.ok, true);
r = await call(t1, "ess/adv", { amt: 3000, months: 1, reason: "Small need at home", g: "e9" }); assert.equal(r.j.adv.gName, "Anil More", "within limit: optional guarantor kept (PR #292)"); await call(t1, "ess/advcancel", { no: r.j.adv.no });
// owner 2026-12-22: salary 31000 -> 90% = 27900; 6000 still to recover; above 90% not eligible, no guarantor helps, "discuss with HR", no amount is sent
r = await call(t1, "ess/advneed", { amt: 21900 }); assert.equal(r.j.cap, false); assert.equal(r.j.need, true, "within 90% but above HR eligibility: guarantor");
r = await call(t1, "ess/advneed", { amt: 21901 }); assert.equal(r.j.cap, true); assert.equal(r.j.need, false); assert.match(r.j.msg, /Not eligible.*discuss with HR/); assert.ok(!/27900|21900|31000|10000/.test(JSON.stringify(r.j)), "no limit is ever sent");
r = await call(t1, "ess/adv", { amt: 21901, months: 6, reason: "House repair work", g: "e9" }); assert.equal(r.status, 400); assert.equal(r.j.error, "Not eligible for this amount. Please discuss with HR.");
await sql(`UPDATE records SET data=data-'advLim' WHERE coll='sal' AND id='e1'`);
r = await call(t1, "ess/advneed", { amt: 21900 }); assert.deepEqual([r.j.need, r.j.cap], [false, false], "6000 + 21900 = 90%, no guarantor");
r = await call(t1, "ess/advneed", { amt: 21901 }); assert.deepEqual([r.j.need, r.j.cap], [false, true], "above 90%: not eligible even with no HR limit");
assert.match((await call(t1, "ess/adv", { amt: 21901, months: 6, reason: "House repair work" })).j.error, /discuss with HR/);
await sql(`UPDATE records SET data=data||'{"advLim":10000}'::jsonb WHERE coll='sal' AND id='e1'`);
// the guarantor is told in MY ZT: Notices card data (gfor) and a pop-up / Android alert (news)
const t9 = (await call("", "ess/login", { id: "E009", pin: (await call(tok.Priya, "esslogins", { action: "make", ids: ["e9"] })).j.made[0].pin })).j.token; await call(t9, "ess/news?ch=app");
r = await call(t1, "ess/adv", { amt: 21900, months: 6, reason: "House repair work", g: "e9" }); assert.equal(r.j.adv.gName, "Anil More");
{ const n = (await call(t9, "ess/news?ch=app")).j.items; assert.equal(n.length, 1); assert.match(n[0].title, /guarantor for Suresh Patil's advance/); assert.match(n[0].body, /ADV-\d+ · ₹21,900/); assert.ok(!/House repair/.test(JSON.stringify(n)), "never the reason"); }
assert.equal((await call(t9, "ess/me?m=2026-12")).j.gfor[0].status, "Pending"); await call(t1, "ess/advcancel", { no: r.j.adv.no });
await sql(`UPDATE records SET data=data-'advLim' WHERE coll='sal' AND id='e1'`); await sql("DELETE FROM records WHERE coll='emps' AND id='e9'");
r = await call(t1, "ess/me?m=2026-12");
// kaizen: needs both photos; goes to HOD and that plant's HR; photos not in /api/sync
const img = "data:image/jpeg;base64," + "A".repeat(400);
assert.match((await call(t1, "ess/kz", { title: "Tool stand", before: "Walked to store", after: "Stand made near machine" })).j.error, /photo/);
assert.equal((await call(t1, "ess/kz", { title: "Tool stand", before: "Walked to store", after: "Stand made near machine", imgB: img, imgA: "data:text/html;base64,AAAA" })).status, 400, "only images");
pushed.length = 0; r = await call(t1, "ess/kz", { title: "Tool stand near VMC", cat: "Productivity", before: "Walked to the store for every tool", after: "Made a stand next to the machine", benefit: "20 min a shift", imgB: img, imgA: img });
assert.equal(r.j.kz.no, 1); assert.deepEqual(pushed.map((x) => x.to).sort(), ["Priya", "Singh"]);
let all = (await call(tok.Raj, "sync?since=0")).j.records; assert.ok(all.some((x) => x.coll === "kz")); assert.ok(!all.some((x) => x.coll === "kzimg"), "photos are not synced");
assert.equal((await call(tok.Raj, "kzimg?id=1|b")).j.img, img, "any ERP user can open a kaizen photo");
assert.equal((await call(t1, "ess/kzimg?id=1|a")).j.img, img, "own kaizen photo");
assert.equal((await call(t2, "ess/kzimg?id=1|a")).status, 404, "not someone else's until approved");
let kzd = (await call(t2, "ess/kzdash")).j; assert.equal(kzd.thisYear, 0); assert.equal(kzd.waiting, 1);
const kz1 = (await sql("SELECT data FROM records WHERE coll='kz' AND id='1'"))[0].data;
pushed.length = 0; await call(tok.Singh, "sync", { changes: [{ coll: "kz", id: "1", data: { ...kz1, hodEv: { score: 8, by: "Singh" }, hrEv: { score: 7, by: "Priya" }, status: "Evaluated" } }] });
assert.deepEqual(pushed.map((x) => x.to), ["Yusuf"], "evaluated: to Admin / Director");
await call(tok.Yusuf, "sync", { changes: [{ coll: "kz", id: "1", data: { ...kz1, status: "Approved", fin: { ok: true, by: "Yusuf", at: new Date().toISOString(), reward: 500, rm: "2026-12" } } }] });
kzd = (await call(t2, "ess/kzdash")).j; assert.equal(kzd.thisYear, 1); assert.equal(kzd.list[0].name, "Suresh Patil"); assert.equal(kzd.people[0].n, 1);
assert.equal((await call(t2, "ess/kzimg?id=1|a")).j.img, img, "approved kaizens are shown to everyone");
// HR enters a kaizen for an employee from the ERP; HR of the other plant cannot
assert.equal((await call(tok.Asha, "kz", { eid: "e1", title: "Chip tray", before: "Chips on the floor", after: "Tray under the table", imgB: img, imgA: img })).status, 403);
r = await call(tok.Priya, "kz", { eid: "e1", title: "Chip tray", before: "Chips on the floor", after: "Tray under the table", imgB: img, imgA: img }); assert.equal(r.j.kz.no, 2); assert.equal(r.j.kz.by, "Priya");
// anonymous feedback: nothing that names the employee is stored; HR of that plant, Director, Admin only; replies found by the phone's code
pushed.length = 0; r = await call(t1, "ess/fb", { cat: "Canteen / facilities", text: "Drinking water near the VMC area is not cool in the afternoon" }); assert.equal(r.status, 200); const code = r.j.code;
const fb = (await sql("SELECT data,updated_by FROM records WHERE coll='fb' AND id='1'"))[0]; assert.equal(fb.updated_by, "anonymous");
assert.ok(!/Suresh|E001|"e1"|98220/.test(JSON.stringify(fb.data)), "no name, code, id or mobile kept"); assert.ok(!/T\d\d:/.test(JSON.stringify(fb.data)), "no time of day");
assert.ok(!(await sql("SELECT data FROM record_history WHERE coll='fb'").catch(() => [])).some((h) => /Suresh|E001/.test(JSON.stringify(h))));
assert.deepEqual(pushed.map((x) => x.to).sort(), ["Priya", "Yusuf"]); assert.ok(!/Suresh/.test(pushed[0].body));
const fbOf = async (n) => (await call(tok[n], "sync?since=0")).j.records.filter((x) => x.coll === "fb" && !x.deleted).length;
assert.equal(await fbOf("Priya"), 1); assert.equal(await fbOf("Asha"), 0); assert.equal(await fbOf("Singh"), 0); assert.equal(await fbOf("Raj"), 0);
await call(tok.Priya, "sync", { changes: [{ coll: "fb", id: "1", data: { ...fb.data, status: "Action taken", reply: "Water cooler fixed on 3 Dec", rBy: "Priya", rDate: "2026-12-03" } }] });
r = await call(t1, "ess/fbmine", { codes: [code, "wrong"] }); assert.equal(r.j.list.length, 1); assert.equal(r.j.list[0].reply, "Water cooler fixed on 3 Dec");
assert.equal((await call(t2, "ess/fbmine", { codes: ["wrong"] })).j.list.length, 0);
// notices: shown on the app of that plant between the dates
await call(tok.Priya, "sync", { changes: [{ coll: "ntc", id: "N1", data: { id: "N1", title: "Medical camp on Friday", plant: "P1", from: "2020-01-01", to: "2099-01-01" } }, { coll: "ntc", id: "N2", data: { id: "N2", title: "Old", from: "2020-01-01", to: "2020-02-01" } }] });
assert.deepEqual((await call(t1, "ess/me")).j.notices.map((n) => n.id), ["N1"]); assert.deepEqual((await call(t2, "ess/me")).j.notices, []);

// MY ZT pages per employee (Employee master > MY ZT pages): by default all on except Payout; a page turned off is hidden and refused
r = await call(t1, "ess/me?m=2026-12"); assert.equal(r.j.pg.pout, false, "payout off by default"); assert.equal(r.j.pg.pay, true); assert.equal(r.j.poutTab, false);
await sql(`UPDATE records SET data=jsonb_set(data,'{mypg}','{"pay":0,"kz":0,"adv":0,"mnt":0,"fb":0,"gate":0,"rank":0,"pout":1}') WHERE coll='emps' AND id='e1'`);
r = await call(t1, "ess/me?m=2026-12"); assert.equal(r.j.pg.pay, false); assert.equal(r.j.pg.pout, true); assert.equal(r.j.pg.leave, true);
// the Payout tab shows as soon as the Payout page is ticked, even before the Director saves the plant's payout settings (owner 2026-12-05: tab not visible); no figures till then
assert.equal(r.j.poutTab, true); assert.deepEqual(r.j.poutOn, { est: false, live: false }); assert.equal(r.j.pest, null); assert.equal(r.j.pout, null);
assert.equal(r.j.sal, null, "no salary sent while Salary is off"); assert.deepEqual([r.j.paidList, r.j.kz, r.j.advs, r.j.mreqs, r.j.macs], [[], [], [], [], []]);
for (const [p, b] of [["ess/kz", { title: "x" }], ["ess/adv", { amt: 500 }], ["ess/advneed", { amt: 500 }], ["ess/mr", { prob: "x" }], ["ess/fb", { text: "x" }], ["ess/apply", { kind: "gate", from: "2026-12-04" }]])
  assert.equal((await call(t1, p, b)).status, 403, p + " refused while off");
assert.equal((await call(t1, "ess/rank?m=2026-12")).j.cur, null, "no rank while off");
assert.notEqual((await call(t1, "ess/apply", { kind: "leave", from: "2026-12-04", reason: "x" })).status, 403, "leave still on");
await sql(`UPDATE records SET data=data-'mypg' WHERE coll='emps' AND id='e1'`);
assert.equal((await call(t1, "ess/me?m=2026-12")).j.pg.kz, true, "back to the default");

// stop a login: signed out at once
await call(tok.Priya, "esslogins", { action: "stop", ids: ["e1"] }); assert.equal((await call(t1, "ess/me")).status, 401);
assert.equal((await call(tok.Priya, "esslogins", { action: "stop", ids: ["e2"] })).status, 403, "other plant");
// lock after 5 wrong PINs
for (let i = 0; i < 5; i++) await call("", "ess/login", { id: "E002", pin: "000" + i === pin2 ? "9999" : "000" + i });
assert.equal((await call("", "ess/login", { id: "E002", pin: pin2 })).status, 429);
await db.end(); console.log("ess ok");
