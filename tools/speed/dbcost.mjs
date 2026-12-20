// Database and network cost of the ERP's background checks (Netlify bills database bandwidth = bytes the database sends to the functions).
// Runs the real netlify/functions/api.mjs against a local Postgres, through a small TCP proxy that counts the bytes Postgres sends back.
//   node tools/speed/gen3.mjs > /tmp/data3.json
//   ZPO_DB_URL=postgres://postgres:pg@localhost:5432/zpobench node tools/speed/dbcost.mjs /tmp/data3.json
// The database named in ZPO_DB_URL is wiped. Prints one JSON line with the figures (bytes per call).
import net from "node:net";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import pg from "pg";

const URL0 = process.env.ZPO_DB_URL; if (!URL0) { console.error("set ZPO_DB_URL"); process.exit(1); }
const data = JSON.parse(readFileSync(process.argv[2] || "/tmp/data3.json", "utf8"));
const u = new URL(URL0), PORT = 5499;
let down = 0;
const proxy = net.createServer((c) => { const s = net.connect(+u.port || 5432, u.hostname); c.pipe(s); s.on("data", (b) => { down += b.length; c.write(b); }); s.on("end", () => c.end()); c.on("error", () => s.destroy()); s.on("error", () => c.destroy()); });
await new Promise((r) => proxy.listen(PORT, r));
const db = new pg.Pool({ connectionString: URL0 }); const sql = (t, p) => db.query(t, p).then((r) => r.rows);
await sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
const dir = new URL("../../netlify/database/migrations/", import.meta.url);
for (const f of readdirSync(dir).sort()) await sql(readFileSync(new URL(f, dir), "utf8"));
// masters like the live one: 32 users with their own rights in two plants, departments, settings, older project list
const R = Array.from({ length: 160 }, (_, i) => ["po", "grn", "inv", "sal", "att", "lv", "ppl", "mnt", "qc", "acct"][i % 10] + "." + ["view", "create", "edit", "delete", "approve", "x" + i][i % 6]);
const users = Array.from({ length: 32 }, (_, i) => ({ name: "User " + i, role: i ? ["Store", "Buyer", "Accounts", "HOD", "Planner"][i % 5] : "Admin", dept: "Dept " + (i % 9), email: "user" + i + "@example.com", plant: i % 2 ? "P2" : "P1",
  rights: ["v2", ...R.slice(0, 40 + (i * 7) % 120)], prights: { P1: R.slice(0, 30 + (i * 5) % 100), P2: R.slice(10, 50 + (i * 3) % 100) }, dash: { home: ["a", "b", "c"], eff: 1 }, hods: [] }));
const masters = { users, depts: Array.from({ length: 12 }, (_, i) => ({ name: "Dept " + i, hod: "User " + i })), plants: [{ id: "P1", name: "Talawade" }, { id: "P2", name: "Jadhavwadi" }],
  projects: Array.from({ length: 900 }, (_, i) => ({ no: "ZT" + (1500 + i), desc: "Mould for part " + i, cust: "Customer " + (i % 80), status: i % 3 ? "Closed" : "Active" })),
  fmtCfg: Object.fromEntries(Array.from({ length: 9 }, (_, i) => ["doc" + i, { terms: "Terms and conditions line ".repeat(40), foot: "Footer ".repeat(20) }])),
  gdRates: Array.from({ length: 60 }, (_, i) => ({ dia: 4 + i / 2, rate: 10 + i })), machines: Array.from({ length: 52 }, (_, i) => ({ id: "M" + i, name: "VMC " + i, dept: "VMC" })) };
const MS = JSON.stringify(masters).length;
const recs = [...new Map(data.records.filter((r) => r.coll !== "masters").map((r) => [r.coll + "\u0001" + r.id, r])).values()];
for (let i = 0; i < recs.length; i += 2000) await sql("INSERT INTO records(coll,id,data,deleted,rev,created_rev,updated_by) SELECT x.coll,x.id,x.data,FALSE,nextval('rev_seq'),currval('rev_seq'),'User 0' FROM jsonb_to_recordset($1::jsonb) AS x(coll text,id text,data jsonb)", [JSON.stringify(recs.slice(i, i + 2000).map((r) => ({ coll: r.coll, id: r.id, data: r.data })))]);
await sql("INSERT INTO record_history(coll,id,data,deleted,rev,changed_by) SELECT coll,id,data,deleted,rev,updated_by FROM records");
await sql("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES('masters','_',$1,nextval('rev_seq'),currval('rev_seq'),'User 0')", [JSON.stringify(masters)]);
await sql("INSERT INTO record_history(coll,id,data,deleted,rev,changed_by) SELECT coll,id,data,deleted,rev,updated_by FROM records WHERE coll='masters'");
const tok = {}; for (const n of ["User 0", "User 3", "User 4"]) { await sql("INSERT INTO logins(name,pass_hash) VALUES($1,'x')", [n]); tok[n] = "t-" + n; await sql("INSERT INTO sessions(token_hash,name,expires_at) VALUES($1,$2,NOW()+interval '1 day')", [createHash("sha256").update(tok[n]).digest("hex"), n]); }

process.env.ZPO_DB_URL = URL0.replace(/:(\d+)\//, ":" + PORT + "/").replace("@" + u.host + "/", "@" + u.hostname + ":" + PORT + "/");
const api = (await import("../../netlify/functions/api.mjs")).default;
const call = async (who, path, body) => { const r = await api(new Request("http://x/api/" + path, body ? { method: "POST", headers: { authorization: "Bearer " + tok[who], "content-type": "application/json" }, body: JSON.stringify(body) } : { headers: { authorization: "Bearer " + tok[who] } }), {}); const t = await r.text(); return { t, j: JSON.parse(t), up: body ? JSON.stringify(body).length : 0 }; };
const measure = async (fn) => { const d0 = down; const r = await fn(); return { db: down - d0, out: r.t.length, up: r.up, j: r.j }; };
const P = (process.env.PATCH === "1") ? "&p=1" : "";
const top = async () => Number((await sql("SELECT MAX(rev) AS r FROM records"))[0].r);

await call("User 3", "sync?since=" + (await top())); // warm up (first call opens the pool)
// 1) a check when nothing has changed
let since = await top(); const idle = []; for (let i = 0; i < 5; i++) idle.push(await measure(() => call("User 3", "sync?since=" + since + P)));
// 2) someone marks one step done on a plan (the browser sends the whole plan, as today); the others' next check
const plan = (await sql("SELECT id,data FROM records WHERE coll='plans' ORDER BY pg_column_size(data) DESC LIMIT 1"))[0];
const planKB = JSON.stringify(plan.data).length;
const save = []; const after = [];
for (let i = 0; i < 5; i++) {
  since = await top();
  const d = plan.data; d.steps = d.steps || []; if (d.steps[i]) d.steps[i] = { ...d.steps[i], done: "2026-12-20", doneBy: "User 4" }; d.log = [...(d.log || []), { at: "2026-12-20T10:0" + i, by: "User 4", what: "Step done" }];
  save.push(await measure(() => call("User 4", "sync", { changes: [{ coll: "plans", id: plan.id, data: d }] })));
  after.push(await measure(() => call("User 3", "sync?since=" + since + P)));
}
// 3) the employee app's background check in the night (nothing new)
const avg = (L, k) => Math.round(L.reduce((a, x) => a + x[k], 0) / L.length);
const out = { mastersKB: Math.round(MS / 1024), planKB: Math.round(planKB / 1024), patch: !!P,
  idleCheck: { dbBytes: avg(idle, "db"), toBrowser: avg(idle, "out") },
  planSave: { fromBrowser: avg(save, "up"), dbBytes: avg(save, "db") },
  checkAfterPlanSave: { dbBytes: avg(after, "db"), toBrowser: avg(after, "out"), patched: after.at(-1).j.records.filter((r) => r.patch).length } };
if (process.env.DEBUG) { const x = after.at(-1).j.records.find((r) => r.patch); if (x) console.error(Object.entries(x.patch).map(([k, v]) => k + ":" + JSON.stringify(v).length).join(" ")); }
console.log(JSON.stringify(out));
await db.end(); proxy.close(); process.exit(0);
