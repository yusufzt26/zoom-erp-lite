// ZPO_DB_URL=postgres://... node test/poutapi.test.mjs : payout records are private (HR of the plant, Director, Admin) and only the Director
// or the Admin may change or approve them; MY ZT gets only the employee's own approved payout once payslips are switched over
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { poutOf } from "../netlify/ess.mjs";
// pure part first
const set = { live: true, from: "2026-11" }, rec = { ok: { by: "Dir", per: { e1: { a: 4321.4, s: 210.5, p: 2, by: "vmc" }, e2: { a: 900 } } } };
assert.equal(poutOf(null, rec, "e1", "2026-11"), null, "no settings: the sheet's payout stays");
assert.equal(poutOf({ live: false }, rec, "e1", "2026-11"), null, "beside the sheets");
assert.equal(poutOf(set, rec, "e1", "2026-10"), null, "before the switch-over month");
assert.equal(poutOf(set, { chg: {} }, "e1", "2026-11"), null, "month not approved");
assert.deepEqual(poutOf(set, rec, "e1", "2026-11"), { a: 4321, s: 210.5, p: 2, by: "vmc" });
assert.deepEqual(poutOf(set, rec, "e2", "2026-11"), { a: 900, s: null, p: null, by: "" });
assert.deepEqual(poutOf(set, rec, "e9", "2026-11"), { a: 0, s: null, p: null, by: "" }, "not in the approved list: no payout");
// payout settings (Rules, live switch, Show to employees): the Director or the Admin only; HR of both plants only views them (owner 2026-12-27)
const { poutSetOK } = await import("../netlify/functions/api.mjs");
const hrP1 = { name: "Priya", role: "Staff", dept: "HR", plant: "P1", plants: "own" }, s1 = { id: "set-P1", data: { plant: "P1", live: true, from: "2026-12" } };
assert.equal(poutSetOK({ role: "Director" }, s1), true); assert.equal(poutSetOK({ role: "Admin" }, s1), true); assert.equal(poutSetOK(hrP1, s1), false, "HR of the plant: view only");
assert.equal(poutSetOK({ ...hrP1, rights: ["v2", "sal.view", "sal.edit"] }, s1), false, "even with salary edit");
assert.equal(poutSetOK(hrP1, { id: "set-P2", data: { plant: "P2" } }), false, "HR of the other plant");
assert.equal(poutSetOK(hrP1, { id: "set-P2", data: { plant: "P1" } }), false, "plant must match the record");
assert.equal(poutSetOK(hrP1, { id: "P1-2026-12", data: { plant: "P1" } }), false, "month figures and approval: not HR");
assert.equal(poutSetOK(hrP1, { ...s1, deleted: true }), false);
assert.equal(poutSetOK({ name: "Raj", role: "Purchase", dept: "Purchase" }, s1), false);
assert.equal(poutSetOK({ name: "Acc", role: "Accounts", dept: "Accounts" }, s1), false);
assert.equal(poutSetOK({ name: "Anil", role: "Accounts", dept: "Accounts", rights: ["v2", "sal.view"] }, s1), false, "may see salaries, not switch the payout");
if (!process.env.ZPO_DB_URL) { console.log("poutapi: database part skipped (set ZPO_DB_URL to a test database)"); process.exit(0); }
const pg = (await import("pg")).default;
const db = new pg.Pool({ connectionString: process.env.ZPO_DB_URL });
const sql = (t, p) => db.query(t, p).then((r) => r.rows);
const dir = new URL("../netlify/database/migrations/", import.meta.url);
await sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
for (const f of readdirSync(dir).sort()) await sql(readFileSync(new URL(f, dir), "utf8"));
const masters = { users: [{ name: "Yusuf", role: "Admin" }, { name: "Dir", role: "Director" }, { name: "Priya", role: "Staff", dept: "HR", plant: "P1", plants: "own" }, { name: "Asha", role: "Staff", dept: "HR", plant: "P2", plants: "own" }, { name: "Raj", role: "Purchase", dept: "Purchase" }],
  depts: [{ name: "HR", hod: "" }], projects: [], plants: [{ id: "P1", name: "Plant 1", short: "P1" }, { id: "P2", name: "Plant 2", short: "P2" }] };
await sql("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES('masters','_',$1,nextval('rev_seq'),currval('rev_seq'),'Yusuf')", [JSON.stringify(masters)]);
const tok = {}; for (const n of ["Yusuf", "Dir", "Priya", "Asha", "Raj"]) { await sql("INSERT INTO logins(name,pass_hash) VALUES($1,'x')", [n]); tok[n] = "t-" + n; await sql("INSERT INTO sessions(token_hash,name,expires_at) VALUES($1,$2,NOW()+interval '1 day')", [createHash("sha256").update(tok[n]).digest("hex"), n]); }
const api = (await import("../netlify/functions/api.mjs")).default;
const call = async (who, path, body) => { const r = await api(new Request("http://x/api/" + path, body ? { method: "POST", headers: { authorization: "Bearer " + tok[who], "content-type": "application/json" }, body: JSON.stringify(body) } : { headers: { authorization: "Bearer " + tok[who] } })); return r.json(); };
const put = async (who, id, data) => (await call(who, "sync", { changes: [{ coll: "pout", id, data: { id, ...data } }] })).results[0];
const sees = async (who) => (await call(who, "sync?since=0")).records.filter((x) => x.coll === "pout" && !x.deleted).map((x) => x.id).sort();
// HR of the plant may not change or approve it, nor anyone else but the Director and the Admin
assert.match((await put("Priya", "P1-2026-10", { plant: "P1", m: "2026-10", pct: 30 })).error, /Only the Admin or the Director/);
assert.match((await put("Raj", "P1-2026-10", { plant: "P1", m: "2026-10", pct: 30 })).error, /Only the Admin or the Director/);
assert.ok((await put("Dir", "P1-2026-10", { plant: "P1", m: "2026-10", pct: 26, ok: { by: "Dir", per: { e1: { a: 5000 } } } })).rev, "the Director approves");
assert.ok((await put("Yusuf", "set-P1", { plant: "P1", kind: "set", live: false })).rev, "the Admin too");
// settings (Rules, live switch): HR of the plant may not either (owner 2026-12-27: view only)
assert.match((await put("Priya", "set-P1", { plant: "P1", kind: "set", live: true, from: "2026-12" })).error, /Only the Admin or the Director/, "HR of P1 may not switch P1 live");
assert.match((await put("Priya", "set-P1", { plant: "P1", kind: "set", fx: [{ n: "Rent", a: 1 }] })).error, /Only the Admin or the Director/, "nor change the rules");
assert.match((await put("Asha", "set-P1", { plant: "P1", kind: "set", live: false })).error, /Only the Admin or the Director/, "HR of P2 may not touch P1");
assert.match((await put("Raj", "set-P1", { plant: "P1", kind: "set", live: false })).error, /Only the Admin or the Director/);
assert.ok((await put("Dir", "P2-2026-10", { plant: "P2", m: "2026-10", pct: 25 })).rev);
// who sees it: HR of that plant only, the Director and the Admin
assert.deepEqual(await sees("Priya"), ["P1-2026-10", "set-P1"]);
assert.deepEqual(await sees("Asha"), ["P2-2026-10"]);
assert.deepEqual(await sees("Raj"), []);
assert.deepEqual(await sees("Dir"), ["P1-2026-10", "P2-2026-10", "set-P1"]);
assert.deepEqual(await sees("Yusuf"), ["P1-2026-10", "P2-2026-10", "set-P1"]);
// only the Admin deletes HR records
assert.ok((await call("Dir", "sync", { changes: [{ coll: "pout", id: "P2-2026-10", deleted: true }] })).results[0].error);
// the daily production log is an ordinary record anyone signed in may save
const pl = await call("Raj", "sync", { changes: [{ coll: "plog", id: "vmc|P2|2026-10-03", data: { id: "vmc|P2|2026-10-03", kind: "vmc", plant: "P2", date: "2026-10-03", rows: [{ op: "e1", opn: "A", prog: 5 }] } }] });
assert.ok(pl.results[0].rev);
console.log("poutapi ok");
await db.end(); process.exit(0);
