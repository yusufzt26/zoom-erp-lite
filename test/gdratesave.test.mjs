// ZPO_DB_URL=postgres://... node test/gdratesave.test.mjs : Plant 1 customer drilling rates typed by Sales are kept (owner 2026-12-30
// "rates not applied on the invoice": the server refused every masters save from non-admins, so RAJA.N's 1.8/mm never got stored),
// and a rate typed for one job (jp.rt) wins over the quote and the customer rate.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes("const gdRateEdit=()=>gdCustEd();"), "the Rate card list edits for the same people as the server");
assert.ok(app.includes("function jwpValAuto(cust,w,q,rt,sm)") && app.includes("jwpValAuto(r.c.cust,jwpWork(r),jwpQuote(r),r.jp.rt,r.jp.sm)"), "rates and special material for this job go into the invoice value");
assert.ok(app.includes("const GD_SPEC=\"Special material\";") && app.includes("function jwpSpecAmt(cust,w,sm,rt)"), "special material extra per customer");
assert.ok(app.includes("function jwpSetRt(v,k,val)") && app.includes("data-jwprt="), "rate boxes for this job in the work content window");
const { canGdRates } = await import("../netlify/functions/api.mjs");
assert.ok(canGdRates({ name: "RAJA.N", role: "Department head", plant: "P1", prights: { P1: ["sales.edit"], P2: [] } }), "Sales with sales.edit in Plant 1");
assert.ok(canGdRates({ name: "D", role: "Director" }), "Director");
assert.ok(!canGdRates({ name: "SIDDHU", role: "Store", plant: "P1", prights: { P1: ["inv.create", "rgp.edit"], P2: [] } }), "Store with invoices only sees rates");
if (!process.env.ZPO_DB_URL) { console.log("gdratesave: database part skipped (set ZPO_DB_URL to a test database)"); process.exit(0); }
const pg = (await import("pg")).default;
const db = new pg.Pool({ connectionString: process.env.ZPO_DB_URL });
const sql = (t, p) => db.query(t, p).then((r) => r.rows);
const dir = new URL("../netlify/database/migrations/", import.meta.url);
await sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
for (const f of readdirSync(dir).sort()) await sql(readFileSync(new URL(f, dir), "utf8"));
const masters = { users: [{ name: "Yusuf", role: "Admin" }, { name: "Raja", role: "Department head", dept: "Sales", plant: "P1", prights: { P1: ["sales.view", "sales.edit"], P2: [] } }, { name: "Siddhu", role: "Store", dept: "Store", plant: "P1", prights: { P1: ["inv.create"], P2: [] } }], depts: [{ name: "Sales", hod: "Raja" }], projects: [{ no: "ZT1", desc: "x" }], plants: [{ id: "P1", name: "Plant 1", short: "P1" }], gdRates: [] };
await sql("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES('masters','_',$1,nextval('rev_seq'),currval('rev_seq'),'Yusuf')", [JSON.stringify(masters)]);
const tok = {}; for (const n of ["Yusuf", "Raja", "Siddhu"]) { await sql("INSERT INTO logins(name,pass_hash) VALUES($1,'x')", [n]); tok[n] = "t-" + n; await sql("INSERT INTO sessions(token_hash,name,expires_at) VALUES($1,$2,NOW()+interval '1 day')", [createHash("sha256").update(tok[n]).digest("hex"), n]); }
const api = (await import("../netlify/functions/api.mjs")).default;
const call = async (who, body) => (await api(new Request("http://x/api/sync", { method: "POST", headers: { authorization: "Bearer " + tok[who], "content-type": "application/json" }, body: JSON.stringify(body) }))).json();
const stored = async () => (await sql("SELECT data FROM records WHERE coll='masters' AND id='_'"))[0].data;
const rate = { cust: "MATRIX TOOLS & SOLUTIONS", type: "Cooling holes", dmin: "", dmax: "", rate: 1.8, upd: "2026-12-30", by: "Raja" };
// Raja sends the whole masters doc with a rate and (sneakily) a changed users list: only gdRates is taken
const r1 = (await call("Raja", { changes: [{ coll: "masters", id: "_", data: { ...masters, users: [{ name: "Raja", role: "Admin" }], gdRates: [rate] } }] })).results[0];
assert.ok(r1.rev, "Sales can save customer drilling rates: " + JSON.stringify(r1));
let m = await stored();
assert.equal(m.gdRates.length, 1); assert.equal(m.gdRates[0].rate, 1.8);
assert.equal(m.users.length, 3, "users list kept as stored"); assert.equal(m.users[1].role, "Department head");
const r2 = (await call("Siddhu", { changes: [{ coll: "masters", id: "_", data: { ...m, gdRates: [] } }] })).results[0];
assert.ok(r2.error, "Store cannot change rates");
assert.equal((await stored()).gdRates.length, 1, "rate still there");
await db.end(); console.log("ok");
