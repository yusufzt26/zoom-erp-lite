// ZPO_DB_URL=postgres://... node test/dupnumberdb.test.mjs : two people saving a new request with the same number at the same moment.
// Before 2026-12-26 the server checked "is the number free?" and then wrote, so both could pass the check and the second overwrote the first.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import pg from "pg";
if (!process.env.ZPO_DB_URL) { console.log("dupnumberdb: skipped (set ZPO_DB_URL to a test database)"); process.exit(0); }
const db = new pg.Pool({ connectionString: process.env.ZPO_DB_URL });
const sql = (t, p) => db.query(t, p).then((r) => r.rows);
const dir = new URL("../netlify/database/migrations/", import.meta.url);
await sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
for (const f of readdirSync(dir).sort()) await sql(readFileSync(new URL(f, dir), "utf8"));
const masters = { users: [{ name: "Yusuf", role: "Admin" }, { name: "Arati", role: "Purchase" }, { name: "Suvarna", role: "Staff", dept: "Design" }], depts: [{ name: "Design" }] };
await sql("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES('masters','_',$1,nextval('rev_seq'),currval('rev_seq'),'Yusuf')", [JSON.stringify(masters)]);
const tok = {}; for (const n of masters.users.map((u) => u.name)) { await sql("INSERT INTO logins(name,pass_hash) VALUES($1,'x')", [n]); tok[n] = "t-" + n; await sql("INSERT INTO sessions(token_hash,name,expires_at) VALUES($1,$2,NOW()+interval '1 day')", [createHash("sha256").update(tok[n]).digest("hex"), n]); }
globalThis.fetch = async () => new Response(JSON.stringify({ ok: false }));
const api = (await import("../netlify/functions/api.mjs")).default;
const call = async (who, b) => { const r = await api(new Request("https://erp.example/api/sync", { method: "POST", headers: { authorization: "Bearer " + tok[who], "content-type": "application/json" }, body: JSON.stringify(b) }), { waitUntil: () => {} }); return r.json(); };
const req = (no, by, item) => ({ coll: "reqs", id: no, isNew: true, data: { no, by, status: "Approved", lines: [{ desc: item }] } });
for (let n = 0; n < 5; n++) {
  const no = String(436 + n);
  const [a, b] = await Promise.all([call("Arati", { changes: [req(no, "Arati", "STAMP")] }), call("Suvarna", { changes: [req(no, "Suvarna", "CAVITY_HOUSING")] })]);
  const won = [a, b].filter((x) => x.results[0].rev), lost = [a, b].filter((x) => x.results[0].conflict);
  assert.equal(won.length, 1, "only one of the two is written"); assert.equal(lost.length, 1, "the other is told the number is taken");
  const row = (await sql("SELECT data FROM records WHERE coll='reqs' AND id=$1", [no]))[0].data;
  assert.equal(row.by, won[0] === a ? "Arati" : "Suvarna", "the one that was told it was saved is the one kept");
}
// a number whose record was deleted can be used again; an edit (not new) still saves over its own record
await call("Yusuf", { changes: [{ coll: "reqs", id: "436", deleted: true }] });
assert.ok((await call("Arati", { changes: [req("436", "Arati", "STAMP")] })).results[0].rev);
assert.ok((await call("Arati", { changes: [{ coll: "reqs", id: "436", data: { no: "436", by: "Arati", status: "Closed" } }] })).results[0].rev);
assert.equal((await sql("SELECT data FROM records WHERE coll='reqs' AND id='436'"))[0].data.status, "Closed");
assert.equal((await sql("SELECT count(*)::int AS n FROM record_history WHERE coll='reqs' AND id='436'"))[0].n, 4, "every write is in the history");
await db.end(); console.log("dupnumberdb ok");
