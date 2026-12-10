// ZPO_DB_URL=postgres://... node test/cashlock.test.mjs : a closed cash book entry is locked for HR (owner 2026-12-10):
// no Reopen / Edit / Delete on screen, and the server refuses any change to it from anyone but the Admin
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('const ed=has("hr.edit"),del=isRole("Admin")'), "Reopen and Delete for the Admin only");
assert.ok(app.includes('${del&&!cashOpen(c)?`<button class="btn" type="button" data-cashro'), "Reopen only with del (Admin)");
assert.ok(app.includes('${ed&&!cashLocked(c)?`<button class="btn" type="button" data-cashed'), "Edit hidden on closed rows for non-Admin");
assert.ok(app.includes('${cashLocked(c)?`<span class="note" title="Closed entries can be changed or reopened by the Admin only">🔒 Locked</span>`'), "locked mark");
const { sameJSON, cashIsOpen } = await import("../netlify/functions/api.mjs");
assert.ok(sameJSON({ a: 1, b: { c: [1, 2] } }, { b: { c: [1, 2] }, a: 1 }), "key order does not matter");
assert.ok(!sameJSON({ a: 1 }, { a: 2 }));
assert.ok(cashIsOpen({ st: "Open" }) && !cashIsOpen({ st: "Closed" }) && !cashIsOpen({}), "no status = old entry = closed");
if (!process.env.ZPO_DB_URL) { console.log("cashlock: database part skipped (set ZPO_DB_URL to a test database)"); process.exit(0); }
const pg = (await import("pg")).default;
const db = new pg.Pool({ connectionString: process.env.ZPO_DB_URL });
const sql = (t, p) => db.query(t, p).then((r) => r.rows);
const dir = new URL("../netlify/database/migrations/", import.meta.url);
await sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
for (const f of readdirSync(dir).sort()) await sql(readFileSync(new URL(f, dir), "utf8"));
const masters = { users: [{ name: "Yusuf", role: "Admin" }, { name: "Amol", role: "Department head", dept: "HR" }], depts: [{ name: "HR", hod: "" }], projects: [], plants: [{ id: "P1", name: "Plant 1", short: "P1" }] };
await sql("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES('masters','_',$1,nextval('rev_seq'),currval('rev_seq'),'Yusuf')", [JSON.stringify(masters)]);
const tok = {}; for (const n of ["Yusuf", "Amol"]) { await sql("INSERT INTO logins(name,pass_hash) VALUES($1,'x')", [n]); tok[n] = "t-" + n; await sql("INSERT INTO sessions(token_hash,name,expires_at) VALUES($1,$2,NOW()+interval '1 day')", [createHash("sha256").update(tok[n]).digest("hex"), n]); }
const api = (await import("../netlify/functions/api.mjs")).default;
const call = async (who, body) => (await api(new Request("http://x/api/sync", { method: "POST", headers: { authorization: "Bearer " + tok[who], "content-type": "application/json" }, body: JSON.stringify(body) }))).json();
const put = async (who, data) => (await call(who, { changes: [{ coll: "cash", id: data.id, data }] })).results[0];
const del = async (who, id) => (await call(who, { changes: [{ coll: "cash", id, deleted: true }] })).results[0];
const stored = async (id) => (await sql("SELECT data FROM records WHERE coll='cash' AND id=$1 AND NOT deleted", [id]))[0]?.data;
const e1 = { id: "c1", date: "2026-12-09", type: "out", amt: 500, head: "Tea and snacks", plant: "P1", by: "Amol", st: "Open" };
assert.ok((await put("Amol", e1)).rev, "HR adds an open entry");
assert.ok((await put("Amol", { ...e1, amt: 550 })).rev, "HR edits an open entry");
assert.ok((await put("Amol", { ...e1, amt: 550, st: "Closed", clBy: "Amol", clAt: "2026-12-10T03:00:00Z", clNote: "bill 12" })).rev, "HR closes it");
assert.match((await put("Amol", { ...e1, amt: 900, st: "Closed", clBy: "Amol" })).error, /closed/, "HR cannot change a closed entry");
assert.match((await put("Amol", { ...e1, amt: 550 })).error, /closed/, "HR cannot reopen it");
assert.ok((await del("Amol", "c1")).error, "HR cannot delete it");
assert.equal((await stored("c1")).amt, 550); assert.equal((await stored("c1")).st, "Closed");
// sending back exactly what is stored (any key order) is not a change
const same = { clNote: "bill 12", clAt: "2026-12-10T03:00:00Z", clBy: "Amol", st: "Closed", ...e1, amt: 550 }; same.st = "Closed";
assert.ok((await put("Amol", same)).rev, "unchanged row is accepted");
// old entries with no status count as closed
const old = { id: "c0", date: "2026-11-30", type: "in", amt: 1000, head: "Cash from office", plant: "P1" };
assert.ok((await put("Yusuf", old)).rev);
assert.match((await put("Amol", { ...old, amt: 10 })).error, /closed/, "old entry locked for HR");
// the Admin may still correct, reopen and delete
assert.ok((await put("Yusuf", { ...e1, amt: 560, st: "Open" })).rev, "Admin reopens and corrects");
assert.ok((await put("Amol", { ...e1, amt: 565, st: "Open" })).rev, "once reopened, HR may edit again");
assert.ok((await del("Yusuf", "c0")).rev, "Admin deletes");
await db.end();
console.log("cashlock ok");
