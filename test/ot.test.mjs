// node test/ot.test.mjs (ZPO_DB_URL=postgres://... for the API part): overtime applied in MY ZT, approved by the HOD (HR told),
// checked by HR against the biometric punch, final time on the salary slip
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import "../public/hr-calc.js";
import { cleanApp, todayIST } from "../netlify/ess.mjs";
const H = globalThis.HRC;
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");

// ---------- the application (server check) ----------
const E = { id: "1", code: "E1", name: "A", plant: "P1" }, T = "2026-12-02";
assert.equal(cleanApp({ kind: "ot", from: "2026-12-03", tFrom: "17:30", tTo: "20:00", reason: "Urgent mould" }, E, T).app.mins, 150);
assert.equal(cleanApp({ kind: "ot", from: "2026-12-03", tFrom: "18:00", tTo: "01:30", reason: "Urgent mould" }, E, T).app.mins, 450, "past midnight");
assert.match(cleanApp({ kind: "ot", from: "2026-12-03", tFrom: "18:00", tTo: "18:10", reason: "Urgent mould" }, E, T).error, /15 minutes/);
assert.match(cleanApp({ kind: "ot", from: "2026-12-03", tFrom: "18:00", tTo: "18:00", reason: "Urgent mould" }, E, T).error, /starts and ends/);
assert.match(cleanApp({ kind: "ot", from: "2026-12-03", tFrom: "06:00", tTo: "23:30", reason: "Urgent mould" }, E, T).error, /16 hours/);
assert.match(cleanApp({ kind: "ot", from: "2026-12-03", tFrom: "17:30", tTo: "20:00", reason: "ok" }, E, T).error, /reason/);
assert.match(cleanApp({ kind: "ot", from: "2027-02-03", tFrom: "17:30", tTo: "20:00", reason: "Urgent mould" }, E, T).error, /month ahead/);
assert.match(cleanApp({ kind: "ot", from: "2026-11-20", tFrom: "17:30", tTo: "20:00", reason: "Urgent mould" }, E, T).error, /week ago/);

// ---------- owner 2026-12-09: from hrset.wbFrom an own / company rate uses the workbook hour (salary ÷ 26 ÷ shift hours) ----------
{ const S = { wo: [4], shift: "08:30", end: "18:30" }, rec = { d: { "02": { st: "P", in: "08:22", out: "20:39" }, "03": { st: "P", in: "08:25", out: "18:32" } } };
  const L = [{ kind: "ot", status: "Approved", from: "2026-12-02", tFrom: "18:30", tTo: "20:40", fin: { mins: 129 } }, { kind: "ot", status: "Approved", from: "2026-12-03", tFrom: "08:30", tTo: "18:30", fin: { mins: 600 } }];
  const run = (emp, m, set) => H.month(m || "2026-12", { set: { ...S, ...(set || {}) }, emp, rec, leaves: L.map((a) => ({ ...a, from: (m || "2026-12") + a.from.slice(7) })), sal: { type: "Monthly", rate: 20000 }, upto: "2027-12-31" }).ot;
  const wb = run({ plant: "P2", otm: "" }); assert.equal(wb.hour, 77); assert.equal(wb.amt, Math.round(77 * (129 + 600 * 1.5) / 60), "workbook: weekly off 1.5x");
  const one = run({ plant: "P2", otm: "1" }); assert.equal(one.hour, 77, "own single rate: same hour as the workbook, not salary ÷ 31"); assert.equal(one.amt, Math.round(77 * 729 / 60));
  assert.equal(run({ plant: "P1", otm: "1.5" }).amt, Math.round(77 * 729 * 1.5 / 60));
  assert.equal(run({ plant: "P2" }, "2026-12", { otPay: 2 }).hour, 77, "company double rate: workbook hour too");
  assert.equal(run({ plant: "P2", otm: "1" }, "2026-12", { wbFrom: "off" }).hour, 64.52, "workbook rule off: one day's pay ÷ shift hours as before"); }
assert.ok(app.includes('const otCanFix=a=>!!me&&(isRole("Admin","Director")||hasIn("lv.edit",a.plant));'), "final overtime: HR, Admin, Director only"); assert.match(app, /const otManual=/); assert.match(app, /✏ Corrected by HR: /); assert.match(app, /"Corrected by HR":otManual\(a\)/); assert.match(app, /function otExcel\(/); assert.match(app, /id="ot-xl"/); assert.match(app, /id="ot-own"/); assert.match(app, /Over 12 hours applied/);
assert.match(my, /over 12 hours: check AM \/ PM/); assert.match(my, /pick the date the night started/);

// ---------- approval: the HOD only (HR when there is no HOD) ----------
const ot = { kind: "ot", from: "2026-12-03", tFrom: "17:30", tTo: "20:00", status: "Pending", hod: "Singh", hodOk: null, hrOk: null };
assert.deepEqual(H.waitingOn(ot), ["HOD"]);
assert.deepEqual(H.waitingOn({ ...ot, hod: "" }), ["HR"]);
{ const a = H.approve({ ...ot }, "HOD", "Singh", "t"); assert.equal(a.status, "Approved", "HR does not need to approve: HR is told"); }
assert.deepEqual(H.waitingOn({ kind: "leave", status: "Pending", hod: "Singh" }), ["HOD", "HR"], "leave unchanged");

// ---------- applied against the punch ----------
const rec = { d: { "03": { st: "P", in: "08:55", out: "19:10" }, "06": { st: "P", in: "09:00", out: "14:30" }, "07": { st: "P", in: "07:00", out: "18:00" }, "08": { st: "P", in: "09:00", out: "02:00" }, "09": { st: "P", in: "09:00" } } };
const R = H.month("2026-12", { emp: { code: "E1", plant: "P1" }, rec, leaves: [], set: {}, upto: "2026-12-31" });
let c = H.otCheck(ot, R);
assert.deepEqual([c.applied, c.actual, c.suggest, c.in, c.out], [150, 105, 100, "08:55", "19:10"], "left at 19:10: 1h 40m of the 2h 30m applied is covered (5 min early in is extra, but not applied for)");
c = H.otCheck({ ...ot, from: "2026-12-06", tFrom: "09:00", tTo: "15:00" }, R); assert.equal(R.days[5].off, true); assert.deepEqual([c.actual, c.suggest, c.off], [330, 330, true], "Sunday: all time worked is extra");
c = H.otCheck({ ...ot, from: "2026-12-07", tFrom: "07:00", tTo: "09:00" }, R); assert.deepEqual([c.actual, c.suggest], [120 + 30, 120], "came 2 hours early for applied early overtime");
c = H.otCheck({ ...ot, from: "2026-12-08", tFrom: "17:30", tTo: "01:00" }, R); assert.deepEqual([c.actual, c.suggest], [510, 450], "past midnight");
c = H.otCheck({ ...ot, from: "2026-12-09" }, R); assert.equal(c.actual, null); assert.match(c.why, /out punch/);
c = H.otCheck({ ...ot, from: "2026-12-10" }, R); assert.match(c.why, /No punch/);
c = H.otCheck({ ...ot, from: "2026-12-31" }, H.month("2026-12", { emp: { code: "E1" }, rec, set: {}, upto: "2026-12-04" })); assert.match(c.why, /not come/);
// an overtime application is not a leave: the day stays present, absent-without-information is not excused by it
{ const R2 = H.month("2026-12", { emp: { code: "E1" }, rec: { d: { "03": { st: "P", in: "09:00", out: "20:00" }, "04": { st: "A" } } }, leaves: [{ ...ot, status: "Approved" }, { ...ot, from: "2026-12-04", status: "Approved" }], set: {}, upto: "2026-12-31" });
  assert.equal(R2.days[2].st, "P"); assert.equal(R2.days[2].paidLv, 0); assert.equal(R2.days[3].awi, 1); assert.equal(R2.sum.leave, 0); }

// ---------- month total and pay: only HR's final time counts; single rate by default (owner 2026-12-02) ----------
const L = [{ ...ot, status: "Approved", fin: { mins: 100 } }, { ...ot, from: "2026-12-10", status: "Approved", fin: { mins: 80 } }, { ...ot, from: "2026-12-11", status: "Approved" }, { ...ot, from: "2026-12-12", status: "Pending" }, { ...ot, from: "2026-11-30", status: "Approved", fin: { mins: 60 } }];
const sal = { type: "Monthly", rate: 31000 };
let M = H.month("2026-12", { emp: { code: "E1" }, rec, leaves: L, sal, set: { otPay: 0 }, upto: "2026-12-31" });
assert.deepEqual([M.ot.n, M.ot.done, M.ot.wait, M.ot.mins, M.ot.amt], [3, 2, 1, 180, 0]);
let S = H.slip(M, {}); assert.deepEqual(S.ot, { mins: 180, amt: 0 }); assert.equal(S.gross, S.pay + S.adds.reduce((t, x) => t + x[1], 0), "hours only when HR sets 0");
assert.match(H.slipDoc([{ sl: S, emp: { name: "A" } }], {}), /<td>Overtime( ⚠)?<\/td>/, "owner 2026-12-09: no hours on the slip"); assert.doesNotMatch(H.slipDoc([{ sl: S, emp: { name: "A" } }], {}), /Overtime \(/);
M = H.month("2026-12", { emp: { code: "E1" }, rec, leaves: L, sal, set: { otPay: 2, wbFrom: "off" }, upto: "2026-12-31" });
// workbook rule off (from it the hour is salary ÷ 26 ÷ shift hours for every rate, owner 2026-12-09): day pay 31000 / 31 = 1000; shift 09:00-17:30 = 8.5 h; hour = 117.65; 3 h x 2 = 706
assert.equal(M.ot.amt, 706); S = H.slip(M, {}); assert.equal(S.gross, S.pay + S.adds.reduce((t, x) => t + x[1], 0) + 706); assert.equal(S.ot.amt, 706);
assert.equal(H.month("2026-12", { emp: { code: "E1" }, rec, leaves: L, sal, set: { otPay: 1, wbFrom: "off" }, upto: "2026-12-31" }).ot.amt, 353);
assert.equal(H.month("2026-12", { emp: { code: "E1" }, rec, leaves: L, sal, set: { otPay: 2 }, upto: "2026-12-31" }).ot.amt, 840, "Dec 2026 company double: 140 x 3 h x 2");
assert.equal(H.month("2026-12", { emp: { code: "E1" }, rec, leaves: L, sal, set: { wbFrom: "off" }, upto: "2026-12-31" }).ot.amt, 353, "single rate when nothing is set (workbook rule switched off)");
assert.equal(H.month("2026-12", { emp: { code: "E1" }, rec, leaves: L, sal, set: {}, upto: "2026-12-31" }).ot.amt, 420, "from Dec 2026: payroll workbook rule, 31000 / 26 / 8.5 h = 140 (whole rupees), single above 30,000");

// ---------- ERP and phone screens ----------
assert.ok(app.includes('const KINDL={leave:"Leave",short:"Short leave",gate:"Gate pass",ot:"Overtime"};'));
assert.ok(app.includes('if(a.kind==="ot"){if(w.includes("HOD")&&(lvHodOf(a)||isRole("Admin")))r.push("HOD");if(w.includes("HR")&&hasIn("lv.edit",a.plant))r.push("HR");return r}'), "HR does not approve an overtime that has a HOD");
assert.ok(app.includes('["ot",`Overtime check') && app.includes("function otTab(B)") && app.includes("H.otCheck(a,R)"));
assert.ok(app.includes('"Overtime to check","Approved by HOD: check against the punch and enter the final time","lv",true'));
assert.ok(app.includes("why the final time differs from the suggested"), "a changed final time needs a note");
assert.ok(app.includes("store.set(\"hrset\",Object.assign({},hrSet(),{otPay:v"));
const otP = (v) => { const m = app.match(/const otParse=(v=>\{[^\n]*?\});\n/); return eval(m[1])(v); };
assert.deepEqual(["1:40", "01:40", "1.40", "1.5", "90m", "0", "", "abc", "1:75"].map(otP), [100, 100, 100, 90, 90, 0, null, null, null]);
assert.ok(my.includes('const KL={leave:"Leave",short:"Short leave",gate:"Gate pass",ot:"Overtime"}'));
assert.ok(my.includes('if(a.kind==="ot"){const dl=a.status==="Deleted";return trail(') && my.includes('["HR checked punch"') && my.includes("Final overtime:"));

if (!process.env.ZPO_DB_URL) { console.log("ot: pure parts ok; API skipped (set ZPO_DB_URL to a test database)"); process.exit(0); }
// ---------- through the API: apply in MY ZT, HOD approves in the ERP, HR is told, HR saves the final time ----------
const pg = (await import("pg")).default, webpush = (await import("web-push")).default;
const db = new pg.Pool({ connectionString: process.env.ZPO_DB_URL });
const sql = (t, p) => db.query(t, p).then((r) => r.rows);
const dir = new URL("../netlify/database/migrations/", import.meta.url);
await sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
for (const f of readdirSync(dir).sort()) await sql(readFileSync(new URL(f, dir), "utf8"));
const masters = { users: [{ name: "Yusuf", role: "Admin" }, { name: "Priya", role: "Staff", dept: "HR", plant: "P1", plants: "own" }, { name: "Asha", role: "Staff", dept: "HR", plant: "P2", plants: "own" }, { name: "Singh", role: "Department head", dept: "Tool Room" }],
  depts: [{ name: "Tool Room", hod: "Singh" }], projects: [], plants: [{ id: "P1", name: "Plant 1" }, { id: "P2", name: "Plant 2" }] };
const put = (coll, id, data) => sql("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES($1,$2,$3,nextval('rev_seq'),currval('rev_seq'),'t')", [coll, id, JSON.stringify(data)]);
await put("masters", "_", masters);
const tok = {}; for (const n of masters.users.map((u) => u.name)) { await sql("INSERT INTO logins(name,pass_hash) VALUES($1,'x')", [n]); tok[n] = "t-" + n; await sql("INSERT INTO sessions(token_hash,name,expires_at) VALUES($1,$2,NOW()+interval '1 day')", [createHash("sha256").update(tok[n]).digest("hex"), n]); }
await put("emps", "e1", { id: "e1", code: "E001", name: "Suresh Patil", dept: "Tool Room", mobile: "98220 12345", plant: "P1", status: "Active" });
const pushed = []; webpush.sendNotification = async (s, payload) => { pushed.push({ to: s.endpoint.split("/").pop(), ...JSON.parse(payload) }); return { statusCode: 201 }; };
globalThis.fetch = async () => new Response(JSON.stringify({ ok: false }));
const api = (await import("../netlify/functions/api.mjs")).default;
const call = async (t, path, b) => { const r = await api(new Request("https://erp.example/api/" + path, { method: b ? "POST" : "GET", headers: { authorization: "Bearer " + t, "content-type": "application/json" }, body: b ? JSON.stringify(b) : undefined })); return { status: r.status, j: await r.json() }; };
const keys = { p256dh: "B" + "a".repeat(86), auth: "c".repeat(22) };
for (const n of ["Yusuf", "Priya", "Asha", "Singh"]) assert.equal((await call(tok[n], "push", { action: "subscribe", sub: { endpoint: "https://fcm.googleapis.com/fcm/send/" + n, keys } })).status, 200);
const pin = (await call(tok.Priya, "esslogins", { action: "make", ids: ["e1"] })).j.made[0].pin;
const t1 = (await call("", "ess/login", { id: "E001", pin })).j.token;
const day = todayIST();
// inside the own shift on a working day: refused, with the shift and the part allowed (owner 2026-12-27)
{ let wd = day; while (new Date(wd + "T00:00:00Z").getUTCDay() === 0) wd = new Date(Date.parse(wd + "T00:00:00Z") + 864e5).toISOString().slice(0, 10);
  const x = await call(t1, "ess/apply", { kind: "ot", from: wd, tFrom: "16:00", tTo: "20:00", reason: "Urgent mould trial" });
  assert.equal(x.status, 400); assert.match(x.j.error, /^Your shift that day is \d\d:\d\d–\d\d:\d\d\. Overtime is only the time before or after your shift: you can apply for /); }
pushed.length = 0; let r = await call(t1, "ess/apply", { kind: "ot", from: day, tFrom: "17:30", tTo: "20:00", reason: "Urgent mould trial" });
assert.equal(r.status, 200); assert.equal(r.j.app.kind, "ot"); assert.equal(r.j.app.mins, 150); assert.equal(r.j.app.hod, "Singh"); assert.equal(r.j.app.status, "Pending");
assert.deepEqual(pushed.map((x) => x.to).sort(), ["Priya", "Singh", "Yusuf"], "HOD, HR of the plant (told) and Admin");
assert.match(pushed.find((x) => x.to === "Priya").body, /HR: for your information/);
assert.equal((await call(t1, "ess/apply", { kind: "ot", from: day, tFrom: "19:00", tTo: "21:00", reason: "Urgent mould trial" })).status, 409, "the same overtime time twice (PR #726: only an overlapping time is refused)");
assert.equal((await call(t1, "ess/apply", { kind: "short", from: day, tFrom: "09:00", tTo: "10:00", reason: "Bank work" })).status, 200, "other kinds the same day are fine");
// the HOD approves in the ERP: approved at once; HR is asked to check it against the punch
const a = (await sql("SELECT data FROM records WHERE coll='leaves' AND id=$1", [String(r.j.app.no)]))[0].data;
pushed.length = 0; H.approve(a, "HOD", "Singh", new Date().toISOString()); assert.equal(a.status, "Approved");
assert.ok((await call(tok.Singh, "sync", { changes: [{ coll: "leaves", id: String(a.no), data: a }] })).j.results[0].rev);
assert.deepEqual(pushed.map((x) => x.to), ["Priya"]); assert.match(pushed[0].body, /check it against the punch/);
// HR saves the final time; the employee sees it and can no longer cancel
a.fin = { mins: 100, by: "Priya", at: new Date().toISOString(), note: "Left 19:10" };
assert.ok((await call(tok.Priya, "sync", { changes: [{ coll: "leaves", id: String(a.no), data: a }] })).j.results[0].rev);
r = await call(t1, "ess/me"); assert.equal(r.j.leaves.find((x) => x.kind === "ot").fin.mins, 100);
assert.match((await call(t1, "ess/cancel", { no: a.no })).j.error, /final/);
await db.end();
console.log("ot ok");
