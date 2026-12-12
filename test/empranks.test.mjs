// ZPO_DB_URL=postgres://... node test/empranks.test.mjs : Dashboard > Employees (owner 2026-12-12): MY ZT score and rank of every employee for
// Admin / Director (whole plant), an HOD (own team only, ranked within the plant), nobody else; month or April-March year; time at work from punches
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import pg from "pg";
import { workedOf } from "../netlify/ess.mjs";
const HRC = globalThis.HRC;
// time at work: in to out punches; no punches on a day at work = shift length
{ const R = HRC.month("2026-11", { emp: {}, rec: { d: { "02": { st: "P", in: "09:00", out: "19:30" }, "03": { st: "P" }, "04": { st: "A" } } }, hols: [], set: {}, upto: "2026-11-04" });
  const w = workedOf(R); assert.equal(w.punch, 1); assert.ok(w.min > 630 && w.min < 630 + 24 * 60, "10.5 h + one shift: " + w.min); }
assert.deepEqual(workedOf(null), { min: 0, punch: 0 });
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.match(app, /data-dtab="emp"/, "Dashboard tab Employees");
assert.match(app, /api\("empranks\?/, "the tab asks the server for the MY ZT ranks");
assert.ok(app.includes("b.hidden=!myD||(boss&&edD)") && app.includes("data-eddash"), "People tab moved into Employees for Admin/Director (owner 2026-12-12): ERP work box + full view with Back");
if (!process.env.ZPO_DB_URL) { console.log("empranks: pure parts ok; API skipped (set ZPO_DB_URL to a test database)"); process.exit(0); }
const db = new pg.Pool({ connectionString: process.env.ZPO_DB_URL });
const sql = (t, p) => db.query(t, p).then((r) => r.rows);
const dir = new URL("../netlify/database/migrations/", import.meta.url);
await sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
for (const f of readdirSync(dir).sort()) await sql(readFileSync(new URL(f, dir), "utf8"));
const put = (coll, id, data) => sql("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES($1,$2,$3,nextval('rev_seq'),currval('rev_seq'),'t')", [coll, id, JSON.stringify(data)]);
const masters = { users: [{ name: "Yusuf", role: "Admin" }, { name: "Boss", role: "Director" }, { name: "Ravi", role: "Department head", dept: "Tool Room" }, { name: "Sam", role: "Staff", dept: "CNC" }], plants: [{ id: "P1", name: "Plant 1" }, { id: "P2", name: "Plant 2" }] };
await put("masters", "_", masters);
const tok = {}; for (const n of masters.users.map((u) => u.name)) { await sql("INSERT INTO logins(name,pass_hash) VALUES($1,'x')", [n]); tok[n] = "t-" + n; await sql("INSERT INTO sessions(token_hash,name,expires_at) VALUES($1,$2,NOW()+interval '1 day')", [createHash("sha256").update(tok[n]).digest("hex"), n]); }
const m = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 7), prev = HRC.addMon(m, -1);
const full = (f) => { const d = {}; for (let k = 1; k <= 28; k++) d[String(k).padStart(2, "0")] = f(k); return { d }; };
const E = [["e1", "E001", "P1", "Tool Room", "08:55", "20:00"], ["e2", "E002", "P1", "Tool Room", "09:40", "17:30"], ["e3", "E003", "P1", "CNC", "08:50", "17:30"], ["e4", "E004", "P2", "CNC", "08:50", "17:30"]];
for (const [id, code, plant, dept, tin, tout] of E) {
  await put("emps", id, { id, code, name: "Name " + code, dept, plant, status: "Active" });
  for (const mo of [m, prev]) await put("att", code + "|" + mo, { id: code + "|" + mo, d: full(() => ({ st: "P", in: tin, out: tout })).d });
}
await put("kz", "1", { no: 1, eid: "e3", status: "Approved", at: m + "-01T00:00:00Z" });
const api = (await import("../netlify/functions/api.mjs")).default;
const call = async (t, path) => { const r = await api(new Request("https://erp.example/api/" + path, { headers: { authorization: "Bearer " + t } })); return { status: r.status, j: await r.json() }; };
assert.equal((await call("bad", "empranks")).status, 401);
assert.equal((await call(tok.Sam, "empranks")).status, 403, "staff: no");
let r = await call(tok.Boss, "empranks?plant=P1&m=" + m);
assert.equal(r.status, 200); assert.equal(r.j.rows.length, 3, "plant 1 only"); assert.deepEqual(r.j.months, [m]);
const by = Object.fromEntries(r.j.rows.map((x) => [x.code, x]));
assert.equal(by.E002.rank, 3, "late every day: last"); assert.equal(by.E003.rank, 1, "kaizen: first"); assert.equal(by.E002.drank, 2); assert.equal(by.E002.dof, 2);
assert.ok(by.E001.d.workMin > by.E003.d.workMin, "E001 stays till 8 pm"); assert.ok(by.E001.d.otMin > 0);
assert.ok(by.E001.parts.att > 0 && by.E001.s === undefined && by.E001.R === undefined, "only figures go back");
r = await call(tok.Ravi, "empranks?plant=P1&m=" + m);
assert.equal(r.status, 200); assert.deepEqual(r.j.rows.map((x) => x.code).sort(), ["E001", "E002"], "HOD: own department only"); assert.equal(r.j.rows.find((x) => x.code === "E002").of, 3, "ranked within the plant");
r = await call(tok.Yusuf, "empranks?plant=P2&m=" + m); assert.deepEqual(r.j.rows.map((x) => x.code), ["E004"]);
const fy = +m.slice(5) >= 4 ? m.slice(0, 4) : String(+m.slice(0, 4) - 1);
r = await call(tok.Boss, "empranks?plant=P1&y=" + fy);
assert.ok(r.j.months.includes(m) && r.j.months.includes(prev) || r.j.months[0] === m, "year: April to this month");
const y2 = r.j.rows.find((x) => x.code === "E001"); assert.equal(Object.keys(y2.months).length, r.j.months.filter((x) => x === m || x === prev).length);
await db.end(); console.log("empranks ok");
