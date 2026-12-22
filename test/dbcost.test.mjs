// Netlify bill (2026-12-20: 8,083 credits, plan has 3,000): database awake day and night + 92 GB database bandwidth.
//  - the masters document (users and rights, ~100-200 KB) is kept in the function's memory, read again only when its row changed (xmin)
//  - the regular check (sync?p=1) sends a big changed record as only its changed parts against the version the page holds
//  - the page checks every 90 s, and not while hidden or unused for 10 minutes
//  - MY ZT alerts every 15 min day and night, skipped when nothing could be new; the phone app is told "nothing new" without the database
// ZPO_DB_URL=postgres://... node test/dbcost.test.mjs (the server part needs the database)
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { alertsDue, appQuiet, markWrite, wakeState, QUIET_MS } from "../netlify/wake.mjs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
for (const s of ["if(!Number.isFinite(cloud.rev))return;", "!Number.isFinite(+d.rev))throw", "CLOUD_POLL=90000", "CLOUD_IDLE=10*60000", '"sync?since="+cloud.rev+"&p=1"', '"sync/full"', "!cloudIdle()&&"]) assert.ok(app.includes(s), "missing " + s);
assert.ok(!/cloudPull\(\);if\(opjRun\.day[^\n]*},45000\)/.test(app), "the 45 s check is gone");
assert.match(readFileSync(new URL("../netlify/functions/ess-alerts.mjs", import.meta.url), "utf8"), /schedule: "\*\/15 \* \* \* \*"/);

/* when must the alerts run, when may the phone app be answered without the database (times in IST = UTC + 5:30) */
const T = (s) => Date.parse(s + "+05:30"), M = 60000;
assert.equal(alertsDue(T("2026-12-20T02:00:00"), 0, null), "first");
assert.equal(alertsDue(T("2026-12-20T02:15:00"), T("2026-12-20T02:05:00"), { at: T("2026-12-20T02:00:00") }), "write", "night shift saved something: run");
assert.equal(alertsDue(T("2026-12-20T02:15:00"), T("2026-12-20T01:59:00"), { at: T("2026-12-20T02:00:00") }), "write", "a mark up to a minute late still counts");
assert.equal(alertsDue(T("2026-12-20T02:15:00"), T("2026-12-19T23:00:00"), { at: T("2026-12-20T02:00:00") }), "", "nothing written: database left asleep");
assert.equal(alertsDue(T("2026-12-21T00:00:00"), T("2026-12-20T22:00:00"), { at: T("2026-12-20T23:45:00") }), "day", "new day: RCA due today / overdue");
assert.equal(alertsDue(T("2026-12-25T10:00:00"), T("2026-12-25T01:00:00"), { at: T("2026-12-25T09:45:00") }), "friday", "Friday 10 am payout note");
assert.equal(alertsDue(T("2026-12-25T10:15:00"), T("2026-12-25T01:00:00"), { at: T("2026-12-25T10:00:00") }), "", "only once a Friday");
assert.equal(alertsDue(T("2026-12-20T09:00:00"), T("2026-12-19T22:00:00"), { at: T("2026-12-20T02:59:00") }), "backstop");
const run = { at: T("2026-12-20T02:00:00"), news: T("2026-12-20T00:00:00") };
assert.equal(appQuiet(T("2026-12-20T03:00:00"), T("2026-12-20T01:00:00"), run), true, "quiet night: no database");
assert.equal(appQuiet(T("2026-12-20T01:30:00"), T("2026-12-20T01:00:00"), run), false, "saved 30 min ago: ask the database");
assert.equal(appQuiet(T("2026-12-20T00:30:00"), T("2026-12-19T20:00:00"), run), false, "new day's alerts run 30 min ago");
assert.equal(appQuiet(T("2026-12-20T03:00:00"), 0, run), false, "no mark yet: database");
assert.equal(QUIET_MS, 40 * M);
// without Netlify Blobs (here): nothing stored, every check goes to the database as before
assert.equal(await markWrite(), false); assert.equal(await wakeState(), null);

/* browser: putting a patch on the copy the page holds */
const src = app.slice(app.indexOf("const cloudRv="), app.indexOf("async function cloudFlush(){"));
const cloud = { shadow: {}, rv: {} };
const { cloudPatch } = new Function("cloud", src + ";return{cloudPatch}")(cloud);
const base = { no: 7, steps: [{ n: "A" }, { n: "B" }, { n: "C" }], log: [{ t: 1 }], vers: ["big"], gone: 1 };
cloud.shadow.plans = { "7": JSON.stringify(base) }; cloud.rv.plans = { "7": 50 };
const want = { no: 7, steps: [{ n: "A" }, { n: "B", done: 1 }, { n: "C" }], log: [{ t: 1 }, { t: 2 }], vers: ["big"], st: "x" };
let f = cloudPatch({ coll: "plans", id: "7", rev: 60, base: 50, patch: { st: "x" }, apatch: { steps: { n: 3, s: { 1: { n: "B", done: 1 } } }, log: { n: 2, s: { 1: { t: 2 } } } }, drop: ["gone"] });
assert.deepEqual(f.data, want); assert.equal(f.rev, 60);
assert.equal(JSON.parse(cloud.shadow.plans["7"]).gone, 1, "the copy itself is changed only by cloudApply");
assert.deepEqual(cloudPatch({ coll: "plans", id: "7", rev: 60, base: 40, patch: {} }), null, "page holds another version: ask for the whole record");
assert.deepEqual(cloudPatch({ coll: "plans", id: "8", rev: 60, base: 50, patch: {} }), null, "page does not hold it");
assert.deepEqual(cloudPatch({ coll: "plans", id: "7", rev: 60, base: 50, apatch: { steps: { n: 5, s: { 4: 1 } } } }), null, "a gap in a list: whole record");
assert.deepEqual(cloudPatch({ coll: "plans", id: "7", rev: 60, base: 50, apatch: { steps: { n: 1, s: {} } } }).data.steps, [{ n: "A" }], "shorter list");

/* server */
if (!process.env.ZPO_DB_URL) { console.log("dbcost ok (server part skipped: set ZPO_DB_URL)"); process.exit(0); }
const pg = (await import("pg")).default;
const db = new pg.Pool({ connectionString: process.env.ZPO_DB_URL }); const sql = (t, p) => db.query(t, p).then((r) => r.rows);
await sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
const dir = new URL("../netlify/database/migrations/", import.meta.url);
for (const f of readdirSync(dir).sort()) await sql(readFileSync(new URL(f, dir), "utf8"));
const masters = { users: [{ name: "Boss", role: "Admin" }, { name: "Sam", role: "Store", rights: ["v2", "page.po"] }], depts: [], projects: [], pad: "x".repeat(50000) };
await sql("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES('masters','_',$1,nextval('rev_seq'),currval('rev_seq'),'Boss')", [JSON.stringify(masters)]);
const tok = {}; for (const n of ["Boss", "Sam"]) { await sql("INSERT INTO logins(name,pass_hash) VALUES($1,'x')", [n]); tok[n] = "t-" + n; await sql("INSERT INTO sessions(token_hash,name,expires_at) VALUES($1,$2,NOW()+interval '1 day')", [createHash("sha256").update(tok[n]).digest("hex"), n]); }
const api = (await import("../netlify/functions/api.mjs")).default;
const call = async (who, path, body) => (await api(new Request("http://x/api/" + path, body ? { method: "POST", headers: { authorization: "Bearer " + tok[who], "content-type": "application/json" }, body: JSON.stringify(body) } : { headers: { authorization: "Bearer " + tok[who] } }), {})).json();
const top = async () => Number((await sql("SELECT MAX(rev) r FROM records"))[0].r);

// masters: kept in memory, but a change made anywhere (even straight in the database) is seen at once
assert.equal((await call("Sam", "sync?since=" + (await top()))).me, "Sam");
await sql("UPDATE records SET data=jsonb_set(data,'{users,1,role}','\"Buyer\"') WHERE coll='masters'");
const vk1 = (await call("Sam", "sync?since=" + (await top()))).vk;
await sql("UPDATE records SET data=jsonb_set(data,'{users,1,role}','\"Store\"') WHERE coll='masters'");
assert.notEqual((await call("Sam", "sync?since=" + (await top()))).vk, vk1, "masters changed outside the app: read again");

// "since=NaN" (a page whose rev went bad) once sent the whole database every 45 s (2026-12-20): refused now
for (const bad of ["NaN", "undefined", "-1", "1e3", ""]) { const r = await api(new Request("http://x/api/sync?since=" + bad, { headers: { authorization: "Bearer " + tok.Sam } }), {}); assert.equal(r.status, 400, "since=" + bad); }
// a big plan: saved whole by one person, the other's regular check gets only what changed
const plan = { id: "ZT1", no: "ZT1", plant: "P1", steps: Array.from({ length: 60 }, (_, i) => ({ n: "Step " + i, who: "Sam", h: i })), log: [{ at: "1", t: "made" }], vers: [Array.from({ length: 3000 }, (_, i) => (i * 7919 % 10007).toString(36)).join(",")], old: 1 };
assert.ok((await call("Boss", "sync", { changes: [{ coll: "plans", id: "ZT1", data: plan }] })).results[0].rev);
const small = { no: 5, status: "Draft" }; await call("Boss", "sync", { changes: [{ coll: "saved", id: "5", data: small }] });
let since = await top(); const v1 = JSON.parse(JSON.stringify(plan));
const p2 = JSON.parse(JSON.stringify(plan)); p2.steps[3].done = "2026-12-20"; p2.log.push({ at: "2", t: "Step 3 done" }); delete p2.old; p2.st = "Running";
await call("Boss", "sync", { changes: [{ coll: "plans", id: "ZT1", data: p2 }, { coll: "saved", id: "5", data: { no: 5, status: "Approved" } }] });
let d = await call("Sam", "sync?since=" + since + "&p=1");
const rp = d.records.find((r) => r.coll === "plans"), rs = d.records.find((r) => r.coll === "saved");
assert.equal(rp.data, undefined); assert.ok(rp.base <= since && rp.base > 0);
assert.deepEqual(rp.patch, { st: "Running" }); assert.deepEqual(rp.drop, ["old"]);
assert.deepEqual(rp.apatch, { steps: { n: 60, s: { 3: p2.steps[3] } }, log: { n: 2, s: { 1: { at: "2", t: "Step 3 done" } } } });
assert.ok(JSON.stringify(rp).length < 600, "a few hundred bytes instead of ~35 KB");
assert.deepEqual(rs.data, { no: 5, status: "Approved" }, "a small record comes whole");
cloud.shadow.plans = { ZT1: JSON.stringify(v1) }; cloud.rv.plans = { ZT1: rp.base };
assert.deepEqual(cloudPatch(rp).data, p2, "the page ends with exactly the saved plan");
// without p=1 (start-up load, older pages): whole records as before
assert.deepEqual((await call("Sam", "sync?since=" + since)).records.find((r) => r.coll === "plans").data, p2);
// the page held an older version: patch is against the version at its since, sync/full gives the whole record
d = await call("Sam", "sync?since=0&p=1"); assert.deepEqual(d.records.find((r) => r.coll === "plans").data, p2, "new to the page: whole");
const full = await call("Sam", "sync/full", { keys: [{ coll: "plans", id: "ZT1" }, { coll: "kzimg", id: "1|a" }, { coll: "nope", id: "1" }] });
assert.equal(full.records.length, 1); assert.deepEqual(full.records[0].data, p2); assert.equal(typeof full.records[0].rev, "number");
// deleted, and private records (salaries): never patched, still hidden from people without the right
since = await top();
await call("Boss", "sync", { changes: [{ coll: "sal", id: "E1", data: { eid: "E1", plant: "P1", pad: "y" + Array.from({ length: 900 }, (_, i) => (i * 7919 % 10007).toString(36)).join("") } }] });
const s1 = await top();
await call("Boss", "sync", { changes: [{ coll: "sal", id: "E1", data: { eid: "E1", plant: "P1", pad: "z" + Array.from({ length: 900 }, (_, i) => (i * 7907 % 10007).toString(36)).join("") } }, { coll: "plans", id: "ZT1", deleted: true }] });
d = await call("Boss", "sync?since=" + s1 + "&p=1");
assert.ok(d.records.every((r) => r.base == null)); assert.equal(d.records.find((r) => r.coll === "sal").data.pad[0], "z"); assert.equal(d.records.find((r) => r.coll === "plans").deleted, true);
d = await call("Sam", "sync?since=" + since + "&p=1"); assert.equal(d.records.find((r) => r.coll === "sal").data, null, "Sam may not see salaries");
assert.equal((await call("Sam", "sync/full", { keys: [{ coll: "sal", id: "E1" }] })).records[0].data, null);
// PC activity: a PC that is only idle (left on at night) is held aside (Blobs on Netlify), saved with its next push that has use
const { pcaDevice } = await import("../netlify/pcact.mjs");
await sql("INSERT INTO sync_keys(key_hash,label,created_by,kind) VALUES($1,'Accounts-P1','Boss','pca')", [createHash("sha256").update("PCKEYxxxxxxxxxxxxxxxxxxxxxxxx").digest("hex")]);
const H = new Map(), held = { get: async (k) => H.get(k) || null, set: async (k, v) => { H.set(k, v); }, del: async (k) => { H.delete(k); } };
const minute = (m, i) => ({ t: new Date(Date.now() - (30 - m) * 60000).toISOString(), a: i ? "explorer.exe" : "excel.exe", w: "x", i: i ? 1 : 0, u: "acct" });
const push = (mins) => pcaDevice({ query: (t, p) => db.query(t, p) }, new Request("https://erp.test/pca/push", { method: "POST", headers: { "x-sync-key": "PCKEYxxxxxxxxxxxxxxxxxxxxxxxx" }, body: JSON.stringify({ v: "1.0.0", mins }) }), held).then((r) => r.json());
assert.equal((await push([0, 1, 2, 3, 4].map((m) => minute(m, 1)))).held, true);
assert.equal((await push([5, 6, 7, 8, 9].map((m) => minute(m, 1)))).held, true);
assert.equal((await sql("SELECT COUNT(*)::int n FROM pc_min"))[0].n, 0, "idle night: nothing written to the database");
assert.equal([...H.values()][0].length, 10);
const r1 = await push([10, 11].map((m) => minute(m, 0)));
assert.equal(r1.pc, "Accounts-P1"); assert.equal((await sql("SELECT COUNT(*)::int n FROM pc_min"))[0].n, 12, "held minutes saved with the first push that has use"); assert.equal(H.size, 0);
await db.end(); console.log("dbcost ok");
process.exit(0);
