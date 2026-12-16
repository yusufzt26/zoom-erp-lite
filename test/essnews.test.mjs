// ZPO_DB_URL=postgres://... node test/essnews.test.mjs : MY ZT alerts like WhatsApp — what is new since the last look, per channel (app / web)
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import pg from "pg";
import webpush from "web-push";
import { newsItems, newsDiff } from "../netlify/essnews.mjs";

// pure parts
const T = "2026-12-02";
const D0 = { leaves: [{ no: 5, kind: "leave", from: "2026-12-04", to: "2026-12-05", status: "Pending" }], advs: [{ no: 2, amt: 5000, status: "Pending" }], kz: [], mreqs: [{ no: 9, what: "VMC", status: "Open" }],
  capas: [], notices: [], paidList: [{ m: "2026-10" }] };
let r = newsDiff(null, newsItems(D0, T)); assert.deepEqual(r.out, [], "first look only takes the snapshot");
const snap = r.snap;
const D1 = { ...D0, leaves: [{ ...D0.leaves[0], status: "Approved" }], advs: [{ no: 2, amt: 5000, status: "Closed" }], mreqs: [{ no: 9, what: "VMC", action: "Belt changed", status: "Done" }],
  kz: [{ no: 3, status: "Approved", fin: { reward: 500 } }], capas: [{ no: 7, status: "Allotted", prob: "Burr on part", dueOn: "2026-12-03" }],
  notices: [{ id: "N1", title: "Holiday on 25 Dec", text: "Christmas" }], paidList: [{ m: "2026-11" }, { m: "2026-10" }] };
r = newsDiff(snap, newsItems(D1, T));
assert.deepEqual(r.out.map((x) => x.title), ["Leave LV-5 approved ✅", "Advance ADV-2 paid 💰", "Kaizen KZ-3 approved 🎉", "Machine report MR-9 done 🛠️", "RCA to write: CAPA-7 📋", "RCA for CAPA-7 is due tomorrow", "📢 Holiday on 25 Dec", "Salary slip for Nov 2026 is ready 💰"]);
assert.deepEqual(r.out.map((x) => x.t), ["apply", "pay", "kz", "mnt", "home", "home", "news", "pay"], "each alert opens its own screen (HR notice -> Notices tab, owner 2026-12-16)");
assert.match(r.out[2].body, /Reward ₹500/); assert.match(r.out[0].body, /4 Dec to 5 Dec/);
assert.deepEqual(newsDiff(r.snap, newsItems(D1, T)).out, [], "nothing new: nothing shown again");
// own new applications (waiting) never alert; a rejection does, with the reason
const D2 = { ...D1, leaves: [...D1.leaves, { no: 6, kind: "gate", from: T, tFrom: "11:00", status: "Pending" }] };
assert.deepEqual(newsDiff(r.snap, newsItems(D2, T)).out, []);
const D3 = { ...D2, leaves: [D1.leaves[0], { no: 6, kind: "gate", from: T, tFrom: "11:00", status: "Rejected", note: "Urgent order today" }] };
assert.deepEqual(newsDiff(newsDiff(r.snap, newsItems(D2, T)).snap, newsItems(D3, T)).out.map((x) => [x.title, x.body]), [["Gate pass LV-6 not approved ❌", "2 Dec, 11:00 · Urgent order today"]]);
// RCA due today / overdue are separate alerts
const due = (d) => newsItems({ capas: [{ no: 7, status: "Allotted", dueOn: d }] }, T).filter((i) => i.key.startsWith("capadue")).map((i) => i.title);
assert.deepEqual([due(T), due("2026-12-01"), due("2026-12-09")], [["RCA for CAPA-7 is due today"], ["RCA for CAPA-7 is overdue ⚠️"], []]);
assert.ok(newsDiff({}, Array(20).fill(0).map((_, i) => ({ key: "ntc:" + i, sig: "1", notify: true, title: "n", body: "", t: "home" }))).out.length === 8, "at most 8 at once");

// the app pages and the phone
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
assert.ok(my.includes('ZTApp.setToken') && my.includes('api("push"') && my.includes("ztapp-tab"), "MY ZT: token for the app, Turn on alerts, alerts open a tab");
const sw = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"); assert.ok(sw.includes("notificationclick"));
const kt = readFileSync(new URL("../android/app/src/main/java/com/zoomtech/myzt/NewsWorker.kt", import.meta.url), "utf8");
assert.ok(kt.includes("api/ess/news?ch=app") && kt.includes("PeriodicWorkRequest"));
console.log("essnews pure ok");

if (!process.env.ZPO_DB_URL) { console.log("essnews: API skipped (set ZPO_DB_URL to a test database)"); process.exit(0); }
const db = new pg.Pool({ connectionString: process.env.ZPO_DB_URL });
const sql = (t, p) => db.query(t, p).then((x) => x.rows);
const dir = new URL("../netlify/database/migrations/", import.meta.url);
await sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
for (const f of readdirSync(dir).sort()) await sql(readFileSync(new URL(f, dir), "utf8"));
const put = (coll, id, data) => sql("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES($1,$2,$3,nextval('rev_seq'),currval('rev_seq'),'t') ON CONFLICT (coll,id) DO UPDATE SET data=EXCLUDED.data,rev=nextval('rev_seq')", [coll, id, JSON.stringify(data)]);
await put("masters", "_", { users: [{ name: "Yusuf", role: "Admin" }], plants: [{ id: "P1", name: "Plant 1" }] });
await put("emps", "e1", { id: "e1", code: "E001", name: "Suresh Patil", dept: "Tool Room", mobile: "9822012345", plant: "P1", status: "Active" });
await put("emps", "e2", { id: "e2", code: "E002", name: "Ravi Jadhav", dept: "Tool Room", mobile: "9822012346", plant: "P1", status: "Active" });
const sha = (t) => createHash("sha256").update(t).digest("hex");
for (const e of ["e1", "e2"]) { await sql("INSERT INTO emp_logins(emp_id,pin_hash) VALUES($1,'x')", [e]); await sql("INSERT INTO emp_sessions(token_hash,emp_id,expires_at) VALUES($1,$2,NOW()+interval '1 day')", [sha("t-" + e), e]); }
await put("leaves", "5", { no: 5, eid: "e1", kind: "leave", from: "2026-12-20", to: "2026-12-20", status: "Pending", plant: "P1" });
const pushed = []; webpush.sendNotification = async (s, payload) => { pushed.push({ to: s.endpoint.split("/").pop(), ...JSON.parse(payload) }); return { statusCode: 201 }; };
globalThis.fetch = async () => new Response(JSON.stringify({ ok: false }));
const mod = await import("../netlify/functions/api.mjs"); const api = mod.default;
const call = async (t, path, b, method) => { const x = await api(new Request("https://erp.example/api/" + path, { method: method || (b ? "POST" : "GET"), headers: { authorization: "Bearer " + t, "content-type": "application/json" }, body: b ? JSON.stringify(b) : undefined }), {}); return { status: x.status, j: await x.json() }; };
// Android app channel
let a = await call("t-e1", "ess/news?ch=app"); assert.equal(a.status, 200); assert.deepEqual(a.j.items, [], "first check: snapshot only");
await put("leaves", "5", { no: 5, eid: "e1", kind: "leave", from: "2026-12-20", to: "2026-12-20", status: "Approved", plant: "P1" });
a = await call("t-e1", "ess/news?ch=app"); assert.deepEqual(a.j.items.map((x) => x.title), ["Leave LV-5 approved ✅"]);
assert.deepEqual((await call("t-e1", "ess/news?ch=app")).j.items, [], "shown once");
assert.deepEqual((await call("t-e2", "ess/news?ch=app")).j.items, [], "someone else's leave never reaches them");
assert.equal((await call("", "ess/news?ch=app")).status, 401);
// website pop-ups: turn on, then the scheduled run sends only what is new, only to that employee's phones
const keys = { p256dh: "B" + "a".repeat(86), auth: "c".repeat(22) };
assert.equal((await call("t-e1", "ess/push", { sub: { endpoint: "https://fcm.googleapis.com/fcm/send/suresh", keys } })).status, 200);
assert.equal((await call("t-e1", "ess/push", { sub: { endpoint: "https://evil.example/x", keys } })).status, 400);
assert.equal((await call("t-e1", "ess/push")).j.on, 1);
assert.deepEqual(await mod.essNewsRun(), { emps: 1, sent: 0 }, "turning on never sends old news");
await put("adv", "2", { no: 2, eid: "e1", amt: 3000, status: "Approved", plant: "P1" });
let run = await mod.essNewsRun(); assert.equal(run.sent, 1);
assert.deepEqual(pushed.map((p) => [p.to, p.title, p.url]), [["suresh", "Advance ADV-2 approved ✅", "/my#t=pay"]]);
assert.equal((await mod.essNewsRun()).sent, 0);
const sync = await sql("SELECT count(*)::int AS n FROM records WHERE coll='essnews'"); assert.equal(sync[0].n, 3, "app + web snapshots for e1, app for e2");
const apiSrc = readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8"); assert.ok(/const NOSYNC = \[[^\]]*"essnews"/.test(apiSrc), "snapshots stay out of the ERP sync");
assert.equal((await call("t-e1", "ess/push", {}, "DELETE")).status, 200); assert.equal((await call("t-e1", "ess/push")).j.on, 0);
await db.end();
console.log("essnews ok");
