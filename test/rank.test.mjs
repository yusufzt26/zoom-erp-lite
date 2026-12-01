// ZPO_DB_URL=postgres://... node test/rank.test.mjs : MY ZT home dashboard score and rank (ess/rank): own rank only, same plant, nothing private about others
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import pg from "pg";
import { scoreOf, rankIn, cleanSteps } from "../netlify/ess.mjs";
const HRC = globalThis.HRC;
// pure parts: full marks for a perfect month; late marks, absence without information and kaizens move it
const rec = (f) => { const d = {}; for (let k = 1; k <= 20; k++) { const dt = "2026-11-" + String(k).padStart(2, "0"); if (new Date(dt + "T00:00:00Z").getUTCDay() === 0) continue; d[String(k).padStart(2, "0")] = f(k); } return { d }; };
const M = (r, leaves = []) => HRC.month("2026-11", { emp: {}, rec: r, leaves, hols: [], set: {}, upto: "2026-11-20" });
const perfect = scoreOf(M(rec(() => ({ st: "P", in: "08:55", out: "17:30" }))), 3);
assert.equal(perfect.score, 95, "40 + 25 + 15 + 15, no extra working");
const late = scoreOf(M(rec((k) => ({ st: "P", in: k % 2 ? "09:30" : "08:55", out: "19:30" }))), 0);
assert.ok(late.parts.find((p) => p.k === "time").pts < 15 && late.parts.find((p) => p.k === "extra").pts === 5);
const awi = scoreOf(M(rec((k) => k === 3 ? { st: "A" } : { st: "P", in: "08:55" })), 0);
assert.equal(awi.parts.find((p) => p.k === "info").pts, 7.5);
const told = scoreOf(M(rec((k) => k === 3 ? { st: "A" } : { st: "P", in: "08:55" }), [{ kind: "leave", status: "Approved", from: "2026-11-03", to: "2026-11-03", type: "L" }]), 0);
assert.ok(told.score > awi.score, "leave applied for scores better than absent without information");
assert.equal(scoreOf(M(null), 0), null, "nothing marked: no score");
assert.deepEqual(rankIn([{ id: "a", score: 90 }, { id: "b", score: 80 }, { id: "c", score: 80 }, { id: "d", score: 50 }], "c"), { rank: 2, of: 4, gap: 10, top: 50, avg: 75 });
assert.equal(rankIn([{ id: "a", score: 90 }], "a").gap, 0);
// steps typed by the employee: last 7 days only, a sensible number
assert.deepEqual(cleanSteps({ date: "2026-12-01", n: "8,234" }, "2026-12-01"), { date: "2026-12-01", n: 8234 });
assert.match(cleanSteps({ date: "2026-12-02", n: 1 }, "2026-12-01").error, /7 days/);
assert.match(cleanSteps({ date: "2026-11-24", n: 1 }, "2026-12-01").error, /7 days/);
assert.match(cleanSteps({ date: "2026-12-01", n: 200000 }, "2026-12-01").error, /number/);

if (!process.env.ZPO_DB_URL) { console.log("rank: pure parts ok; API skipped (set ZPO_DB_URL to a test database)"); process.exit(0); }
const db = new pg.Pool({ connectionString: process.env.ZPO_DB_URL });
const sql = (t, p) => db.query(t, p).then((r) => r.rows);
const dir = new URL("../netlify/database/migrations/", import.meta.url);
await sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
for (const f of readdirSync(dir).sort()) await sql(readFileSync(new URL(f, dir), "utf8"));
const put = (coll, id, data) => sql("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES($1,$2,$3,nextval('rev_seq'),currval('rev_seq'),'t')", [coll, id, JSON.stringify(data)]);
await put("masters", "_", { users: [{ name: "Yusuf", role: "Admin" }], plants: [{ id: "P1", name: "Plant 1" }, { id: "P2", name: "Plant 2" }] });
const m = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 7), prev = HRC.addMon(m, -1);
const full = (mo, f) => { const d = {}; for (let k = 1; k <= 28; k++) d[String(k).padStart(2, "0")] = f(k); return { d }; };
const E = [["e1", "E001", "P1", "Tool Room", "08:55"], ["e2", "E002", "P1", "Tool Room", "09:40"], ["e3", "E003", "P1", "CNC", "08:50"], ["e4", "E004", "P2", "CNC", "08:50"], ["e5", "E005", "P1", "CNC", "08:50", "Left"]];
for (const [id, code, plant, dept, tin, status] of E) {
  await put("emps", id, { id, code, name: "Name " + code, dept, plant, status: status || "Active" });
  await put("sal", id, { id, hist: [{ from: "2020-01", type: "Monthly", rate: 99999 }] });
  for (const mo of [m, prev]) await put("att", code + "|" + mo, { id: code + "|" + mo, d: full(mo, () => ({ st: "P", in: tin, out: "17:30" })).d });
}
await put("kz", "1", { no: 1, eid: "e3", status: "Approved", at: m + "-01T00:00:00Z" });
for (const id of ["e1", "e2"]) { await sql("INSERT INTO emp_logins(emp_id,pin_hash,active,must_change) VALUES($1,'x',TRUE,FALSE)", [id]); await sql("INSERT INTO emp_sessions(token_hash,emp_id,expires_at) VALUES($1,$2,NOW()+interval '1 day')", [createHash("sha256").update("t-" + id).digest("hex"), id]); }
const api = (await import("../netlify/functions/api.mjs")).default;
const call = async (t, path) => { const r = await api(new Request("https://erp.example/api/" + path, { headers: { authorization: "Bearer " + t } })); return { status: r.status, j: await r.json() }; };
assert.equal((await call("bad", "ess/rank")).status, 401);
let r = await call("t-e1", "ess/rank");
assert.equal(r.status, 200); assert.equal(r.j.m, m);
assert.equal(r.j.cur.of, 3, "same plant, working employees only (P2 and Left not counted)");
assert.equal(r.j.cur.rank, 2, "E003 has a kaizen, so is ahead"); assert.ok(r.j.cur.gap > 0);
assert.deepEqual(r.j.cur.dept, null, "department of fewer than 3 people: no department rank");
assert.equal(r.j.prev.m, prev); assert.equal(r.j.prev.of, 3);
const txt = JSON.stringify(r.j); assert.ok(!/E002|E003|Name|99999|e3"/.test(txt), "nothing about other employees: " + txt);
r = await call("t-e2", "ess/rank?m=" + m); assert.equal(r.j.cur.rank, 3); assert.equal(r.j.cur.late > 0, true);
assert.equal((await call("t-e1", "ess/rank?m=2099-01")).j.m, m, "a future month falls back to this month");
// steps: saved for the employee, shown back on ess/me, 0 removes the day; another employee does not see them
const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const post = async (t, path, b) => { const r = await api(new Request("https://erp.example/api/" + path, { method: "POST", headers: { authorization: "Bearer " + t, "content-type": "application/json" }, body: JSON.stringify(b) })); return { status: r.status, j: await r.json() }; };
assert.equal((await post("t-e1", "ess/steps", { date: today, n: 9100 })).status, 200);
assert.equal((await call("t-e1", "ess/me")).j.steps[today], 9100);
assert.deepEqual((await call("t-e2", "ess/me")).j.steps, {});
await post("t-e1", "ess/steps", { date: today, n: 0 }); assert.deepEqual((await call("t-e1", "ess/me")).j.steps, {});
assert.equal((await post("t-e1", "ess/steps", { date: "2020-01-01", n: 5 })).status, 400);
await db.end(); console.log("rank ok");
