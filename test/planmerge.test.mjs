// node test/planmerge.test.mjs (DB part: ZPO_DB_URL=postgres://... ): a plan saved from an older copy no longer puts back what others changed.
// Owner 2027-01-02: "If vmc hod modifying programmer name and allowing to someone else, in few hours, it is automatically going to planned person".
// Cause: every page saves the whole plan; a page holding a copy from before the HOD's change (idle, slept, plan window open for hours) wrote it back.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { planMerge } from "../netlify/plan-merge.mjs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const src = /function pplMerge3\(b,c,n\)\{[\s\S]*?return o\}\n/.exec(app); assert.ok(src, "pplMerge3 in app.html");
const pplMerge3 = new Function(src[0] + "return pplMerge3")();
const C = (x) => JSON.parse(JSON.stringify(x));
const step = (id, op, who, x) => ({ id, op, plate: "CORE PLATE", who, ps: "2027-01-05", pe: "2027-01-05", ...x });
const base = { id: "ZT2458", plant: "P2", s1: { prog: "Randhir Jadhav", plan: "Sarvesh Kumar Singh" }, at: "t0", by: "SARVESH",
  steps: [step("a", "Roughing programming", "Randhir Jadhav"), step("b", "VMC roughing", "Vishwas Sale", { mac: "VMC/04" }), step("c", "Finishing programming", "Randhir Jadhav"), step("d", "Bench work", "Mustakim Ansari")],
  log: [{ at: "2027-01-02T06:00:00Z", by: "SARVESH", what: "Stage 2 plan saved" }], moves: [] };
// HOD (server copy now): programmer of a + c changed to Santosh, logged
const cur = C(base); cur.steps[0].who = "Santosh Magadum"; cur.steps[2].who = "Santosh Magadum"; cur.at = "t1"; cur.by = "VISHWAS";
cur.log.push({ at: "2027-01-02T06:54:16Z", by: "VISHWAS", what: "Person changed by VISHWAS: Roughing programming · CORE PLATE Randhir Jadhav → Santosh Magadum" });
cur.moves.push({ at: "2027-01-02T06:54:16Z", by: "VISHWAS", sid: "a", kind: "who", from: { v: "Randhir Jadhav" }, to: { v: "Santosh Magadum" } });
cur.steps.push(step("e", "Feature inspection", "Mayuri Dige")); // QC added a step
// planner's old copy, hours later: moves b to another day, removes d, ticks a remark; knows nothing of the HOD's change
const inc = C(base); inc.steps[1].ps = "2027-01-07"; inc.steps[1].pe = "2027-01-07"; inc.steps.splice(3, 1); inc.s1.rem = "rush"; inc.at = "t2";
inc.log.push({ at: "2027-01-02T09:30:00Z", by: "SARVESH", what: "Moved in Machine load" });

for (const [name, merge] of [["server planMerge", planMerge], ["app pplMerge3", pplMerge3]]) {
  const m = merge(C(base), C(cur), C(inc)), S = new Map(m.steps.map((s) => [s.id, s]));
  assert.equal(S.get("a").who, "Santosh Magadum", name + ": HOD's programmer stays");
  assert.equal(S.get("c").who, "Santosh Magadum", name + ": HOD's programmer stays (2)");
  assert.equal(S.get("b").ps, "2027-01-07", name + ": planner's move kept");
  assert.equal(S.get("b").mac, "VMC/04");
  assert.ok(!S.has("d"), name + ": step the planner removed stays removed");
  assert.ok(S.has("e"), name + ": step QC added is kept");
  assert.deepEqual(m.steps.map((s) => s.id), ["a", "b", "c", "e"], name + ": order");
  assert.equal(m.log.length, 3, name + ": both log lines kept"); assert.equal(m.log[1].by, "VISHWAS"); assert.equal(m.log[2].by, "SARVESH");
  assert.equal(m.moves.length, 1, name + ": HOD's move kept (planner's Pick list shows it)");
  assert.equal(m.s1.rem, "rush"); assert.equal(m.s1.prog, "Randhir Jadhav"); assert.equal(m.at, "t2");
  // both changed the same field: the later save (the page's) wins, as before
  const inc2 = C(inc); inc2.steps[0].who = "Binay Bala";
  assert.equal(merge(C(base), C(cur), inc2).steps[0].who, "Binay Bala", name + ": the saver's own change wins");
  // a field the page removed stays removed (delete s.mA), one only the server has stays
  const b3 = C(base); b3.steps[1].mA = 1; const c3 = C(b3); c3.steps[1].fixd = { d: "2027-01-06" }; const n3 = C(b3); delete n3.steps[1].mA;
  const s3 = merge(b3, c3, n3).steps[1]; assert.ok(!("mA" in s3)); assert.deepEqual(s3.fixd, { d: "2027-01-06" });
  // nothing changed on the server since: the page's copy as it is
  assert.deepEqual(merge(C(base), C(base), C(inc)), C(inc));
}
assert.ok(app.includes("pplMerge3(W.o,o,W.p)"), "the plan window's Save merges with the plan as it is now");
assert.ok(app.includes("nx&&!x.merged"), "a merged answer keeps the next edit's base");
console.log("planmerge unit ok");

if (!process.env.ZPO_DB_URL) { console.log("planmerge db: skipped (set ZPO_DB_URL to a test database)"); process.exit(0); }
const pg = (await import("pg")).default;
const db = new pg.Pool({ connectionString: process.env.ZPO_DB_URL });
const sql = (t, p) => db.query(t, p).then((r) => r.rows);
const dir = new URL("../netlify/database/migrations/", import.meta.url);
await sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
for (const f of readdirSync(dir).sort()) await sql(readFileSync(new URL(f, dir), "utf8"));
const masters = { users: [{ name: "Yusuf", role: "Admin" }, { name: "SARVESH", role: "Planner" }, { name: "VISHWAS", role: "Department head", dept: "VMC" }] };
await sql("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES('masters','_',$1,nextval('rev_seq'),currval('rev_seq'),'Yusuf')", [JSON.stringify(masters)]);
const tok = {}; for (const n of masters.users.map((u) => u.name)) { await sql("INSERT INTO logins(name,pass_hash) VALUES($1,'x')", [n]); tok[n] = "t-" + n; await sql("INSERT INTO sessions(token_hash,name,expires_at) VALUES($1,$2,NOW()+interval '1 day')", [createHash("sha256").update(tok[n]).digest("hex"), n]); }
globalThis.fetch = async () => new Response(JSON.stringify({ ok: false }));
const api = (await import("../netlify/functions/api.mjs")).default;
const call = async (who, b) => { const r = await api(new Request("https://erp.example/api/sync", { method: "POST", headers: { authorization: "Bearer " + tok[who], "content-type": "application/json" }, body: JSON.stringify(b) }), { waitUntil: () => {} }); return r.json(); };
const r0 = (await call("SARVESH", { changes: [{ coll: "plans", id: "ZT2458", data: C(base) }] })).results[0]; assert.ok(r0.rev);
const r1 = (await call("VISHWAS", { changes: [{ coll: "plans", id: "ZT2458", data: C(cur), base: r0.rev }] })).results[0]; assert.ok(r1.rev); assert.ok(!r1.merged, "nothing to merge");
const r2 = (await call("SARVESH", { changes: [{ coll: "plans", id: "ZT2458", data: C(inc), base: r0.rev }] })).results[0];
assert.ok(r2.rev && r2.merged, "the planner's old copy is merged"); assert.equal(r2.data.steps[0].who, "Santosh Magadum");
const row = (await sql("SELECT data FROM records WHERE coll='plans' AND id='ZT2458'"))[0].data;
assert.equal(row.steps[0].who, "Santosh Magadum", "saved: HOD's programmer stays"); assert.equal(row.steps[1].ps, "2027-01-07", "saved: planner's move too");
assert.equal(row.log.length, 3);
// without a base (old page / first save) it is written as before
const r3 = (await call("SARVESH", { changes: [{ coll: "plans", id: "ZT2458", data: C(inc) }] })).results[0]; assert.ok(r3.rev && !r3.merged);
assert.equal((await sql("SELECT data FROM records WHERE coll='plans' AND id='ZT2458'"))[0].data.steps[0].who, "Randhir Jadhav");
// a base the history does not have: written as sent
const r4 = (await call("SARVESH", { changes: [{ coll: "plans", id: "ZT2458", data: C(cur), base: 999999 }] })).results[0]; assert.ok(r4.rev && !r4.merged);
// a new plan with a base (deleted meanwhile): still saved
await sql("UPDATE records SET deleted=TRUE WHERE coll='plans' AND id='ZT2458'");
const r5 = (await call("SARVESH", { changes: [{ coll: "plans", id: "ZT2458", data: C(inc), base: r3.rev }] })).results[0]; assert.ok(r5.rev, "saved again after delete");
await db.end(); console.log("planmerge db ok");
