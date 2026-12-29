// payout details in Employee master (weightage, worked out by, supervisor, CAM sheet, MY ZT Payout page): only the Admin or the Director
// change them (owner 2026-12-29). The server keeps the stored values for anyone else; the page locks the boxes.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const { empPoutKeep, EMP_POUT } = await import("../netlify/functions/api.mjs");
assert.deepEqual(EMP_POUT, ["pw", "pby", "psup", "pcam"]);
const old = { code: "E1", name: "A", dept: "VMC", pw: "2", pby: "vmc", psup: "", mypg: { pout: 1, kz: 0 } };
// HR changes the department and tries the weightage, payout way, supervisor and the MY ZT Payout page: only the department goes through
assert.deepEqual(empPoutKeep(old, { ...old, dept: "CAM", pw: "5", pby: "cam", psup: "1", pcam: "1", mypg: { pout: 0, kz: 1 } }),
  { code: "E1", name: "A", dept: "CAM", pw: "2", pby: "vmc", psup: "", mypg: { pout: 1, kz: 1 } });
// clearing them is kept back too
const { pw, pby, mypg, ...noPay } = old;
assert.deepEqual(empPoutKeep(old, noPay), { ...noPay, pw: "2", pby: "vmc", mypg: { pout: 1 } });
// a new employee from HR: no payout details at all
assert.deepEqual(empPoutKeep(null, { code: "E2", name: "B", pw: "3", pby: "prod", psup: "1", mypg: { pout: 1 } }), { code: "E2", name: "B" });
assert.deepEqual(empPoutKeep(null, { code: "E2", name: "B", mypg: { pout: 1, ot: 0 } }), { code: "E2", name: "B", mypg: { ot: 0 } });
// other MY ZT pages stay HR's to change
assert.deepEqual(empPoutKeep({ code: "E3" }, { code: "E3", mypg: { leave: 0 } }), { code: "E3", mypg: { leave: 0 } });
// the page: boxes locked, Payout page column locked, import leaves payout columns out, the sync applies the rule for non-Admin non-Director
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8"), api = readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8");
assert.match(app, /const EMP_POUT=\["pw","pby","psup","pcam"\],empPoutEd=\(\)=>isRole\("Admin","Director"\)/);
assert.match(app, /dis=ro\|\|pRO&&EMP_POUT\.includes\(k\)\?" disabled":""/);
assert.match(app, /if\(!empPoutEd\(\)\)\{const x=e\.id&&emps\.find/);
assert.match(app, /ed&&\(k!=="pout"\|\|empPoutEd\(\)\)\?"":" disabled"/);
assert.match(app, /t\.dataset\.pgk==="pout"&&!empPoutEd\(\)/);
assert.match(app, /emps,!empPoutEd\(\)\);empPv=/);
assert.match(api, /if \(!\(u && u\.role === "Director"\)\) \{ const ex = new Map\(\(await q\("SELECT id,data FROM records WHERE coll='emps'/);
console.log("emppout ok");
if (!process.env.ZPO_DB_URL) { console.log("emppout: database part skipped (set ZPO_DB_URL to a test database)"); process.exit(0); }
const { readdirSync } = await import("node:fs"), { createHash } = await import("node:crypto");
const pg = (await import("pg")).default, db = new pg.Pool({ connectionString: process.env.ZPO_DB_URL }), sql = (t, p) => db.query(t, p).then((r) => r.rows);
const dir = new URL("../netlify/database/migrations/", import.meta.url);
await sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
for (const f of readdirSync(dir).sort()) await sql(readFileSync(new URL(f, dir), "utf8"));
const masters = { users: [{ name: "Yusuf", role: "Admin" }, { name: "Dir", role: "Director" }, { name: "Arati", role: "Staff", dept: "HR", plant: "P1", plants: "own" }], depts: [{ name: "HR", hod: "" }], projects: [], plants: [{ id: "P1", name: "Plant 1" }] };
await sql("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES('masters','_',$1,nextval('rev_seq'),currval('rev_seq'),'Yusuf')", [JSON.stringify(masters)]);
const tok = {}; for (const n of ["Yusuf", "Dir", "Arati"]) { await sql("INSERT INTO logins(name,pass_hash) VALUES($1,'x')", [n]); tok[n] = "t-" + n; await sql("INSERT INTO sessions(token_hash,name,expires_at) VALUES($1,$2,NOW()+interval '1 day')", [createHash("sha256").update(tok[n]).digest("hex"), n]); }
const H = (await import("../netlify/functions/api.mjs")).default;
const put = async (who, data) => (await (await H(new Request("http://x/api/sync", { method: "POST", headers: { authorization: "Bearer " + tok[who], "content-type": "application/json" }, body: JSON.stringify({ changes: [{ coll: "emps", id: data.id, data }] }) }))).json()).results[0];
const get = async (id) => (await sql("SELECT data FROM records WHERE coll='emps' AND id=$1", [id]))[0].data;
assert.ok((await put("Yusuf", { id: "e1", code: "E1", name: "A", pw: "2", pby: "vmc" })).rev, "the Admin sets the weightage");
assert.ok((await put("Arati", { id: "e1", code: "E1", name: "A", dept: "VMC", pw: "9", pby: "cam", psup: "1", mypg: { pout: 1 } })).rev, "HR's save goes through");
assert.deepEqual(await get("e1"), { id: "e1", code: "E1", name: "A", dept: "VMC", pw: "2", pby: "vmc" }, "but without the payout changes");
assert.ok((await put("Arati", { id: "e2", code: "E2", name: "B", pw: "4" })).rev);
assert.deepEqual(await get("e2"), { id: "e2", code: "E2", name: "B" }, "new employee by HR: no payout details");
assert.ok((await put("Dir", { id: "e1", code: "E1", name: "A", dept: "VMC", pw: "3", pby: "vmc", mypg: { pout: 1 } })).rev);
assert.deepEqual(await get("e1"), { id: "e1", code: "E1", name: "A", dept: "VMC", pw: "3", pby: "vmc", mypg: { pout: 1 } }, "the Director changes them");
console.log("emppout db ok");
await db.end(); process.exit(0);
