// node test/compoff.test.mjs (ZPO_DB_URL=postgres://... for the API part): comp off for extra hours (owner 2026-12-05) and
// mid-month joining / leaving paid for the days on the rolls only
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import "../public/hr-calc.js";
import { cleanApp, coFor, coShort, todayIST } from "../netlify/ess.mjs";
const H = globalThis.HRC;
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");

// ---------- joining or leaving in the month: a monthly salary pays only the days on the rolls ----------
const d = {}; for (let i = 15; i <= 30; i++) d[String(i).padStart(2, "0")] = { st: "P" };
let R = H.month("2026-11", { emp: { code: "E1", doj: "2026-11-15" }, rec: { d }, sal: { type: "Monthly", rate: 30000 }, upto: "2026-11-30" });
assert.equal(R.money.full, 16000, "16 of 30 days"); assert.equal(Math.round(R.money.earned), 16000); assert.equal(R.money.willGet, 16000); assert.equal(R.money.offRoll, 14);
let S = H.slip(R, {}); assert.equal(S.pay, 16000, "slip pays the days on the rolls, not the whole month"); assert.equal(S.full, 30000, "base salary on the slip stays the monthly rate");
R = H.month("2026-11", { emp: { code: "E1", doj: "2020-01-01", dol: "2026-11-10" }, rec: { d: {} }, sal: { type: "Monthly", rate: 30000 }, upto: "2026-11-30" });
assert.equal(R.money.full, 10000, "left on the 10th"); assert.equal(R.money.offRoll, 20);
R = H.month("2026-11", { emp: { code: "E1", doj: "2020-01-01" }, rec: { d }, sal: { type: "Monthly", rate: 30000 }, upto: "2026-11-30" });
assert.equal(R.money.full, 30000, "a full month is unchanged"); assert.equal(R.money.offRoll, 0);
R = H.month("2026-11", { emp: { code: "E1", doj: "2026-11-15" }, rec: { d }, sal: { type: "Daily", rate: 700 }, upto: "2026-11-30" });
assert.equal(R.money.full, R.money.earned + R.money.lost + R.money.notMarked + R.money.coming, "daily wage unchanged");

// ---------- comp off: leave type, HR approves only ----------
assert.ok(H.LEAVE_TYPES.some((t) => t[0] === "CO"));
assert.equal(H.balance("2026", {}, []).CO, undefined, "comp off is not a yearly leave balance");
assert.deepEqual(H.waitingOn({ kind: "leave", type: "CO", status: "Pending", hod: "Singh" }), ["HR"], "comp off: HR approves, HOD only informed");
assert.deepEqual(H.waitingOn({ kind: "leave", type: "L", status: "Pending", hod: "Singh" }), ["HOD", "HR"], "leave unchanged");
assert.equal(H.approve({ kind: "leave", type: "CO", status: "Pending", hod: "Singh" }, "HR", "Priya", "t").status, "Approved");
// a comp off day is a paid day
R = H.month("2026-12", { emp: { code: "E1" }, rec: { d: {} }, leaves: [{ kind: "leave", type: "CO", status: "Approved", from: "2026-12-03", to: "2026-12-03" }], sal: { type: "Monthly", rate: 31000 }, upto: "2026-12-31" });
assert.equal(R.days[2].paidLv, 1); assert.equal(R.days[2].lv, "CO");

// ---------- comp-off overtime is not paid; it builds the balance ----------
const ot = (from, mins, co) => ({ kind: "ot", from, tFrom: "17:30", tTo: "20:00", status: "Approved", fin: { mins, co: co ? 1 : 0 } });
const L = [ot("2026-12-03", 120, 1), ot("2026-12-04", 360, 1), ot("2026-12-05", 60, 0), { ...ot("2026-12-06", 0, 1), status: "Pending", fin: null }];
R = H.month("2026-12", { emp: { code: "E1" }, rec: { d: {} }, leaves: L, sal: { type: "Monthly", rate: 31000 }, set: {}, upto: "2026-12-31" });
assert.deepEqual([R.ot.mins, R.ot.coMins, R.ot.wait], [60, 480, 0], "only the paid overtime is paid");
assert.ok(R.ot.amt > 0); S = H.slip(R, {}); assert.equal(S.ot.mins, 60);
R = H.month("2026-12", { emp: { code: "E1" }, rec: { d: {} }, leaves: L.filter((a) => a.fin && a.fin.co), sal: { type: "Monthly", rate: 31000 }, set: {}, upto: "2026-12-31" });
assert.equal(R.ot.amt, 0); assert.equal(H.slip(R, {}).ot, null, "no overtime row when all of it went to comp off");
// balance: shift hours make a day (09:00-17:30 = 8 h 30 m), comp off taken and waiting come off, never expires
const E = { id: "e1", code: "E1", otm: "co" };
assert.equal(H.coDayMins(E, {}), 510); assert.equal(H.coDayMins({ shift: "08:00", shiftEnd: "20:00" }, {}), 720);
let B = H.coBal(L, E, {}); assert.deepEqual([B.earned, B.used, B.pend, B.left, B.day, B.nOt], [480, 0, 0, 480, 510, 2]);
const L2 = L.concat([ot("2025-01-10", 600, 1), { kind: "leave", type: "CO", status: "Approved", from: "2026-12-10", to: "2026-12-10", days: 1 }, { kind: "leave", type: "CO", status: "Pending", from: "2026-12-20", to: "2026-12-20", half: "first", days: 0.5 }, { kind: "leave", type: "CO", status: "Rejected", from: "2026-12-21", to: "2026-12-21", days: 1 }]);
B = H.coBal(L2, E, {}); assert.deepEqual([B.earned, B.used, B.pend, B.left], [1080, 510, 255, 570], "old overtime still counts; rejected comp off does not");
// server: only comp-off employees (or anyone with a balance) may apply, and only within the balance left after what is waiting
assert.equal(coFor({ id: "x" }, {}, []), null); assert.ok(coFor(E, {}, [])); assert.ok(coFor({ id: "x" }, {}, [ot("2026-12-03", 60, 1)]), "switched back to paid: the balance can still be used");
assert.match(coShort(null, 1), /only for employees/); assert.equal(coShort(B, 0.5), ""); assert.match(coShort(B, 1), /Not enough comp-off balance/);
assert.equal(cleanApp({ kind: "leave", type: "CO", from: "2026-12-07", to: "2026-12-07", reason: "Family function" }, { id: "1" }, "2026-12-05").app.type, "CO");

// ---------- overtime rate per employee: company rate by default, own single / 1.5x / double (owner 2026-12-05) ----------
assert.deepEqual([H.otRateOf({}, {}), H.otRateOf({ otPay: 2 }, {}), H.otRateOf({ otPay: 2 }, { otm: "1.5" }), H.otRateOf({ otPay: 0 }, { otm: "1" }), H.otRateOf({ otPay: 2 }, { otm: "co" })], [1, 2, 1.5, 1, 2]);
{ const P = [ot("2026-12-03", 120, 0)], sal = { type: "Monthly", rate: 31000 };
  const amt = (emp, set) => H.month("2026-12", { emp: { code: "E1", ...emp }, rec: { d: {} }, leaves: P, sal, set, upto: "2026-12-31" }).ot.amt;
  // from Dec 2026 every rate uses the workbook hour (owner 2026-12-09): 31000 / 26 / 8.5 h = 140, 2 h
  assert.deepEqual([amt({}, {}), amt({ otm: "1.5" }, {}), amt({ otm: "2" }, { otPay: 1 }), amt({ otm: "" }, { otPay: 2 })], [280, 420, 560, 560]);
  // workbook rule off: day pay 1000, shift 8.5 h, hour 117.65
  assert.deepEqual([amt({ otm: "1.5" }, { wbFrom: "off" }), amt({ otm: "2" }, { otPay: 1, wbFrom: "off" })], [353, 471]); }
// from Dec 2026 the company rate is the payroll workbook rule (owner 2026-12-05): 31000 / 26 / 8.5 h = 140 an hour (whole rupees, as the workbook), above 30,000 so single: 2 h = 280

// ---------- ERP and phone screens ----------
assert.ok(app.includes('["otm","Extra hours: 1. Regular day","otm"],["otmWo","Extra hours: 2. Weekly off","otm"],["otmHol","Extra hours: 3. Holiday work","otm"]') && app.includes('["1.5","Paid at 1.5x rate"],["2","Paid at double rate"],["co","Comp off only (not paid)"]'));
assert.ok(app.includes('const OT_RATES=[["wb","Payroll workbook rule"],[0,"Hours only, not paid"],[1,"Single rate"],[1.5,"1.5x rate"],[2,"Double rate"]];'));
assert.ok(app.includes('const co=otCoA({...a,fin:null},R)?1:0;a.fin={mins,co,'), "HR's final time is stamped comp off for comp-off employees");
assert.ok(app.includes('["co","Comp off balance"]') && app.includes("function coTab(B,tbl)"));
assert.ok(app.includes('a.type==="CO"?"Comp off"'));
assert.ok(app.includes("days on the rolls</div>"), "Salary page says when someone joined or left in the month");
assert.ok(my.includes('<option value="CO"${co?" selected":""}>Comp off (from extra hours worked)</option>') && my.includes('type:co?"CO":"L"'));
assert.ok(my.includes('if(a.type==="CO")return trail([["Sent",sent],["HR"'));
assert.ok(my.includes("added to your comp-off balance"));

if (!process.env.ZPO_DB_URL) { console.log("compoff: pure parts ok; API skipped (set ZPO_DB_URL to a test database)"); process.exit(0); }
// ---------- through the API ----------
const pg = (await import("pg")).default, webpush = (await import("web-push")).default;
const db = new pg.Pool({ connectionString: process.env.ZPO_DB_URL });
const sql = (t, p) => db.query(t, p).then((r) => r.rows);
const dir = new URL("../netlify/database/migrations/", import.meta.url);
await sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
for (const f of readdirSync(dir).sort()) await sql(readFileSync(new URL(f, dir), "utf8"));
const masters = { users: [{ name: "Yusuf", role: "Admin" }, { name: "Priya", role: "Staff", dept: "HR", plant: "P1", plants: "own" }, { name: "Singh", role: "Department head", dept: "Tool Room" }],
  depts: [{ name: "Tool Room", hod: "Singh" }], projects: [], plants: [{ id: "P1", name: "Plant 1" }] };
const put = (coll, id, data) => sql("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES($1,$2,$3,nextval('rev_seq'),currval('rev_seq'),'t')", [coll, id, JSON.stringify(data)]);
await put("masters", "_", masters);
const tok = {}; for (const n of masters.users.map((u) => u.name)) { await sql("INSERT INTO logins(name,pass_hash) VALUES($1,'x')", [n]); tok[n] = "t-" + n; await sql("INSERT INTO sessions(token_hash,name,expires_at) VALUES($1,$2,NOW()+interval '1 day')", [createHash("sha256").update(tok[n]).digest("hex"), n]); }
await put("emps", "e1", { id: "e1", code: "E001", name: "Suresh Patil", dept: "Tool Room", mobile: "98220 12345", plant: "P1", status: "Active", otm: "co" });
await put("emps", "e2", { id: "e2", code: "E002", name: "Ravi More", dept: "Tool Room", mobile: "98220 54321", plant: "P1", status: "Active" });
const pushed = []; webpush.sendNotification = async (s, payload) => { pushed.push({ to: s.endpoint.split("/").pop(), ...JSON.parse(payload) }); return { statusCode: 201 }; };
globalThis.fetch = async () => new Response(JSON.stringify({ ok: false }));
const api = (await import("../netlify/functions/api.mjs")).default;
const call = async (t, path, b) => { const r = await api(new Request("https://erp.example/api/" + path, { method: b ? "POST" : "GET", headers: { authorization: "Bearer " + t, "content-type": "application/json" }, body: b ? JSON.stringify(b) : undefined })); return { status: r.status, j: await r.json() }; };
const keys = { p256dh: "B" + "a".repeat(86), auth: "c".repeat(22) };
for (const n of ["Yusuf", "Priya", "Singh"]) assert.equal((await call(tok[n], "push", { action: "subscribe", sub: { endpoint: "https://fcm.googleapis.com/fcm/send/" + n, keys } })).status, 200);
const pins = (await call(tok.Priya, "esslogins", { action: "make", ids: ["e1", "e2"] })).j.made;
const t1 = (await call("", "ess/login", { id: "E001", pin: pins.find((x) => x.id === "e1").pin })).j.token, t2 = (await call("", "ess/login", { id: "E002", pin: pins.find((x) => x.id === "e2").pin })).j.token;
let r = await call(t1, "ess/me"); assert.deepEqual([r.j.co.earned, r.j.co.left], [0, 0], "comp-off employee sees a balance");
assert.equal((await call(t2, "ess/me")).j.co, null, "paid-overtime employee has none");
// a working day ahead (not a weekly off)
let day = todayIST(); for (let i = 1; i < 10; i++) { const x = new Date(day + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + i); const s = x.toISOString().slice(0, 10); if (x.getUTCDay() !== 0) { day = s; break; } }
r = await call(t1, "ess/apply", { kind: "leave", type: "CO", from: day, to: day, reason: "Family function" }); assert.equal(r.status, 400); assert.match(r.j.error, /Not enough comp-off balance/);
assert.match((await call(t2, "ess/apply", { kind: "leave", type: "CO", from: day, to: day, reason: "Family function" })).j.error, /only for employees/);
// 9 hours of comp-off overtime finalised by HR
await put("leaves", "900", { no: 900, kind: "ot", eid: "e1", emp: "E001", name: "Suresh Patil", plant: "P1", from: "2026-11-20", tFrom: "17:30", tTo: "02:30", status: "Approved", fin: { mins: 540, co: 1, by: "Priya" } });
r = await call(t1, "ess/me"); assert.deepEqual([r.j.co.earned, r.j.co.left, r.j.co.day], [540, 540, 510]);
pushed.length = 0; r = await call(t1, "ess/apply", { kind: "leave", type: "CO", from: day, to: day, reason: "Family function" });
assert.equal(r.status, 200); assert.equal(r.j.app.type, "CO"); assert.deepEqual(H.waitingOn(r.j.app), ["HR"]);
assert.match(pushed.find((x) => x.to === "Priya").body, /Comp off[\s\S]*Waiting for HR \(comp off\)\. HOD: for your information/);
r = await call(t1, "ess/me"); assert.deepEqual([r.j.co.left, r.j.co.pend], [540, 510]);
const x = new Date(day + "T00:00:00Z"); let day2 = day; for (let i = 1; i < 10; i++) { x.setUTCDate(x.getUTCDate() + 1); if (x.getUTCDay() !== 0) { day2 = x.toISOString().slice(0, 10); break; } }
assert.match((await call(t1, "ess/apply", { kind: "leave", type: "CO", from: day2, to: day2, reason: "Family function" })).j.error, /Not enough/, "the waiting comp off is counted");
await db.end();
console.log("compoff ok");
