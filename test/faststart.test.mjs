// ZPO_DB_URL=postgres://... node test/faststart.test.mjs : fast start. Server: sync pages with upto, plan=1 page ends (cuts), vk that changes with the
// user's rights. Browser: getSync keeps the server's answers on the device and next time asks only for changes; full load fetches pages side by side.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import pg from "pg";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
for (const s of ['"&plan=1"', "ztCacheDrop", 'indexedDB.open(DBN,1)', "await window.ztCacheDrop()", 'grpBy("invoices:jw",invoices,v=>v.jw)']) assert.ok(app.includes(s), "missing " + s);
assert.ok(!app.includes("invoices.filter(v=>String(v.jw)===String(no)"), "job work billed sum must not walk every invoice per line");

/* browser side, with a fake server and a fake IndexedDB */
const src = app.slice(app.indexOf("  const PAGE=3000,DBN="), app.indexOf("  function runMain(b)"));
function fakeServer(recs, opts = {}) {
  const S = { recs, calls: [], vk: "v1", me: "Boss" };
  S.fetch = async (u) => { const q = new URL(u, "http://x").searchParams; S.calls.push(u);
    const since = +q.get("since") || 0, limit = +q.get("limit") || 0, upto = +q.get("upto") || Infinity;
    const all = S.recs.filter((r) => r.rev > since && r.rev <= upto).sort((a, b) => a.rev - b.rev); const rows = limit ? all.slice(0, limit) : all;
    const top = Math.max(0, ...S.recs.map((r) => r.rev)); const o = { records: rows, rev: top, logins: [], me: S.me, vk: opts.noVk ? undefined : S.vk };
    if (limit) { o.more = rows.length === limit; o.last = rows.length ? rows[rows.length - 1].rev : since; }
    if (limit && o.more && q.get("plan") === "1" && !opts.noPlan) { o.cuts = []; for (let n = limit * 2; n <= all.length; n += limit) o.cuts.push(all[n - 1].rev); }
    return { ok: true, status: 200, text: async () => JSON.stringify(o) }; };
  return S;
}
function makeEnv(S, store) {
  const indexedDB = { open() { const q = {}; setTimeout(() => { q.result = { createObjectStore() {}, close() {}, transaction() { const x = { objectStore: () => ({
      get() { const r = {}; setTimeout(() => { r.result = store.d; r.onsuccess(); }); return r; },
      put(v) { store.d = v == null ? v : JSON.parse(JSON.stringify(v)); setTimeout(() => x.oncomplete && x.oncomplete()); } }) }; return x; } }; q.onsuccess(); }); return q; } };
  const win = {}; const timers = [];
  const f = new Function("fetch", "indexedDB", "window", "setTimeout", src + ";return getSync;");
  const getSync = f((u) => S.fetch(u), indexedDB, win, (fn, ms) => (ms > 100 ? timers.push(fn) : setTimeout(fn, ms)));
  return { getSync, win, flush: async () => { while (timers.length) await timers.shift()(); } };
}
const mk = (n) => Array.from({ length: n }, (_, i) => ({ coll: i % 2 ? "saved" : "grns", id: String(i), data: { no: i }, deleted: false, rev: i + 1, created_rev: i + 1 }));
const store = {};
let S = fakeServer(mk(10000)); let E = makeEnv(S, store);
let d = await E.getSync("t");
assert.equal(d.records.length, 10000); assert.equal(d.rev, 10000); assert.equal(d.me, "Boss");
assert.ok(S.calls[0].includes("plan=1")); assert.ok(S.calls.some((u) => u.includes("upto=")), "pages fetched by range");
await E.flush(); assert.ok(store.d && store.d.rev === 10000 && store.d.vk === "v1", "copy kept on the device");
// next start: one call for changes, merged over the copy (edit, delete, new)
S.recs[5] = { ...S.recs[5], data: { no: 5, edited: true }, rev: 10001 }; S.recs[7] = { ...S.recs[7], data: null, deleted: true, rev: 10002 };
S.recs.push({ coll: "saved", id: "new", data: { no: "new" }, deleted: false, rev: 10003, created_rev: 10003 });
S.calls = []; E = makeEnv(S, store); d = await E.getSync("t");
assert.equal(S.calls.length, 1); assert.ok(S.calls[0].startsWith("/api/sync?since=10000&"));
const by = new Map(d.records.map((r) => [r.coll + ":" + r.id, r]));
assert.equal(d.records.length, 10001); assert.equal(by.get("saved:5").data.edited, true); assert.equal(by.get("saved:7").deleted, true); assert.ok(by.get("saved:new"));
assert.equal(d.rev, 10003); await E.flush(); assert.equal(store.d.rev, 10003);
// nothing changed: one call, copy not rewritten
S.calls = []; const before = store.d; E = makeEnv(S, store); d = await E.getSync("t"); await E.flush();
assert.equal(S.calls.length, 1); assert.equal(store.d, before); assert.equal(d.records.length, 10001);
// rights changed (vk) or another person: everything again
S.vk = "v2"; S.calls = []; E = makeEnv(S, store); d = await E.getSync("t"); assert.ok(S.calls.length > 1 && S.calls[1].includes("plan=1")); await E.flush(); assert.equal(store.d.vk, "v2");
S.me = "Other"; S.calls = []; E = makeEnv(S, store); d = await E.getSync("t"); assert.ok(S.calls[1].includes("plan=1")); assert.equal(d.me, "Other"); await E.flush();
// logout drops the copy
await E.win.ztCacheDrop(); assert.equal(store.d, null);
// old server (no vk, no plan): works page by page, keeps no copy
const st2 = {}; S = fakeServer(mk(7000), { noVk: true, noPlan: true }); E = makeEnv(S, st2); d = await E.getSync("t"); await E.flush();
assert.equal(d.records.length, 7000); assert.equal(S.calls.length, 3); assert.equal(st2.d, undefined);
// login expired: null, copy dropped
const st3 = { d: { v: 1, vk: "v1", me: "Boss", rev: 1, texts: ["{}"] } }; S = fakeServer(mk(10)); S.fetch = async () => ({ ok: false, status: 401 });
E = makeEnv(S, st3); assert.equal(await E.getSync("t"), null); await new Promise((r) => setTimeout(r, 20)); assert.equal(st3.d, null);

/* server side */
if (!process.env.ZPO_DB_URL) { console.log("fast start ok (server part skipped: set ZPO_DB_URL)"); process.exit(0); }
const db = new pg.Pool({ connectionString: process.env.ZPO_DB_URL });
const sql = (t, p) => db.query(t, p).then((r) => r.rows);
const dir = new URL("../netlify/database/migrations/", import.meta.url);
await sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
for (const f of readdirSync(dir).sort()) await sql(readFileSync(new URL(f, dir), "utf8"));
const masters = { users: [{ name: "Yusuf", role: "Admin" }, { name: "Sam", role: "Store", rights: ["v2", "page.po"] }], depts: [], projects: [] };
await sql("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES('masters','_',$1,nextval('rev_seq'),currval('rev_seq'),'Yusuf')", [JSON.stringify(masters)]);
await sql("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) SELECT 'saved',g::text,jsonb_build_object('no',g),nextval('rev_seq'),currval('rev_seq'),'Yusuf' FROM generate_series(1,250) g");
const tok = {}; for (const n of ["Yusuf", "Sam"]) { await sql("INSERT INTO logins(name,pass_hash) VALUES($1,'x')", [n]); tok[n] = "t-" + n; await sql("INSERT INTO sessions(token_hash,name,expires_at) VALUES($1,$2,NOW()+interval '1 day')", [createHash("sha256").update(tok[n]).digest("hex"), n]); }
const api = (await import("../netlify/functions/api.mjs")).default;
const get = async (who, qs) => (await api(new Request("http://x/api/sync?" + qs, { headers: { authorization: "Bearer " + tok[who] } }), {})).json();
const p1 = await get("Sam", "since=0&limit=100&plan=1");
assert.equal(p1.records.length, 100); assert.equal(p1.more, true); assert.equal(p1.cuts.length, 1, "251 records in pages of 100: ends of page 2 only");
const bounds = [p1.last, ...p1.cuts]; let n = p1.records.length;
for (let k = 0; k < bounds.length; k++) { const p = await get("Sam", "since=" + bounds[k] + "&limit=200" + (k + 1 < bounds.length ? "&upto=" + bounds[k + 1] : "")); n += p.records.length; if (k + 1 < bounds.length) assert.equal(p.records.at(-1).rev, bounds[k + 1]); }
assert.equal(n, 251);
assert.equal((await get("Sam", "since=0&limit=100")).cuts, undefined, "cuts only with plan=1");
const vk1 = p1.vk; assert.match(vk1, /^[0-9a-f]{16}$/); assert.equal((await get("Sam", "since=9999")).vk, vk1);
assert.notEqual((await get("Yusuf", "since=9999")).vk, vk1, "each person has their own");
masters.users[1].rights.push("page.grn");
await sql("UPDATE records SET data=$1 WHERE coll='masters'", [JSON.stringify(masters)]);
assert.notEqual((await get("Sam", "since=9999")).vk, vk1, "rights changed: new vk");
await db.end(); console.log("fast start ok");
process.exit(0);
