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
// one-time data fix for request 436 / PO Z/0126/26-27 (live 2026-12-26): runs on the records as found, and again does nothing
const fix = readFileSync(new URL("20261226160000_fix_req436_po126.sql", dir), "utf8");
const put = (coll, id, d) => sql("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES($1,$2,$3,nextval('rev_seq'),currval('rev_seq'),'x') ON CONFLICT (coll,id) DO UPDATE SET data=EXCLUDED.data,deleted=FALSE", [coll, id, JSON.stringify(d)]);
await put("reqs", "436", { no: "436", by: "SUVARNA", job: "ZT2466", plant: "P2", status: "PO approved", lines: [{ desc: "CAVITY_HOUSING" }, { desc: "CORE_HOUSING" }] });
await put("saved", "Z/0126/26-27", { no: "Z/0126/26-27", sup: "ISHWARI ENTERPRISES", plant: "P1", reqNo: "436", reqNos: ["436"], status: "Approved", history: [{ by: "ARATI", action: "Made on Make PO" }],
  lines: [{ desc: "STAMP", rq: 0, rqNo: "436", qty: 4 }, { desc: "Cotton Waste T- Shirt", rq: 1, rqNo: "436", qty: 50 }, { desc: "DuraCell Ultra AA", rq: 2, rqNo: "436", qty: 10 }] });
const rev0 = +(await sql("SELECT max(rev) AS r FROM records"))[0].r;
await sql(fix);
const po = (await sql("SELECT data,rev FROM records WHERE coll='saved' AND id='Z/0126/26-27'"))[0], rq = (await sql("SELECT data,rev FROM records WHERE coll='reqs' AND id='436'"))[0];
assert.equal(po.data.reqNo, ""); assert.deepEqual(po.data.reqNos, []); assert.deepEqual(po.data.lines.map((l) => [l.desc, l.rqNo, l.rq, l.qty]), [["STAMP", undefined, undefined, 4], ["Cotton Waste T- Shirt", undefined, undefined, 50], ["DuraCell Ultra AA", undefined, undefined, 10]]);
assert.equal(po.data.history.length, 2); assert.equal(po.data.history[1].action, "Unlinked from request 436"); assert.equal(po.data.status, "Approved");
assert.equal(rq.data.status, "Approved"); assert.equal(rq.data.lines.length, 2); assert.ok(+po.rev > rev0 && +rq.rev > rev0, "new rev, so every open page picks it up");
assert.equal((await sql("SELECT count(*)::int AS n FROM record_history WHERE changed_by='Data fix (request 436)'"))[0].n, 2);
await sql(fix); assert.equal((await sql("SELECT count(*)::int AS n FROM record_history WHERE changed_by='Data fix (request 436)'"))[0].n, 2, "second run changes nothing");
await db.end(); console.log("dupnumberdb ok");
