// node test/loginpw.test.mjs : Admin can read every login password except admin logins (owner 2026-12-19)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sealer } from "../netlify/mail.mjs";
const api = readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const S = sealer("login-pw:k"); assert.equal(S.open(S.seal("abc 123")), "abc 123"); assert.throws(() => sealer("login-pw:other").open(S.seal("x")), "other key cannot open");
const lp = api.slice(api.indexOf("async function loginPasswords("), api.indexOf("const mxOf"));
assert.ok(lp.includes("if (!(await isAdmin(me)))") && lp.includes("403"), "only the Admin may read passwords");
assert.ok(lp.includes("A.has(r.name)"), "admin logins never opened");
assert.ok(/async function keepPass[^]*?has\(name\) \? ""/.test(api), "admin logins never sealed");
assert.equal((api.match(/await keepPass\(/g) || []).length, 4, "kept on admin set, email reset, own change, first login");
assert.ok(api.includes('path === "logins/pw" && m === "GET"'), "own call, not in sync");
const sync = api.slice(api.indexOf('const logins = await q("SELECT name,active FROM logins")'), api.indexOf("return json(out);"));
assert.ok(!sync.includes("pass_seen"), "passwords never go out with data sync");
assert.ok(app.includes('id="lg-pw"') && app.includes('api("logins/pw")'), "Show passwords button");
assert.ok(/const XL_SKIP=[^\n]*\.tablebox:has\(table\.pwon\)/.test(app), "no Export to Excel while passwords are shown");
console.log("loginpw ok");
if (!process.env.ZPO_DB_URL) { console.log("loginpw: database part skipped (set ZPO_DB_URL to a test database)"); process.exit(0); }
const { readdirSync } = await import("node:fs"); const { createHash } = await import("node:crypto");
const pg = (await import("pg")).default; const db = new pg.Pool({ connectionString: process.env.ZPO_DB_URL }); const sql = (t, p) => db.query(t, p).then((r) => r.rows);
const dir = new URL("../netlify/database/migrations/", import.meta.url);
await sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public"); for (const f of readdirSync(dir).sort()) await sql(readFileSync(new URL(f, dir), "utf8"));
const masters = { users: [{ name: "Yusuf", role: "Admin" }, { name: "Sohail", role: "Admin", dept: "Sales" }, { name: "Sima", role: "Staff", dept: "Design" }, { name: "Deepu", role: "Department head", dept: "Tool Room" }, { name: "Old", role: "Staff" }], depts: [], projects: [] };
await sql("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES('masters','_',$1,nextval('rev_seq'),currval('rev_seq'),'Yusuf')", [JSON.stringify(masters)]);
const tok = {}; for (const n of ["Yusuf", "Sima"]) { await sql("INSERT INTO logins(name,pass_hash) VALUES($1,'x')", [n]); tok[n] = "t-" + n; await sql("INSERT INTO sessions(token_hash,name,expires_at) VALUES($1,$2,NOW()+interval '1 day')", [createHash("sha256").update(tok[n]).digest("hex"), n]); }
const H = (await import("../netlify/functions/api.mjs")).default;
const call = async (who, path, body) => { const r = await H(new Request("http://x/api/" + path, { method: body ? "POST" : "GET", headers: { ...(who ? { authorization: "Bearer " + tok[who] } : {}), "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined })); return { status: r.status, j: await r.json() }; };
for (const [n, p] of [["Sohail", "sohail-pw"], ["Sima", "sima-pw1"], ["Deepu", "deepu-pw"]]) assert.ok((await call("Yusuf", "logins", { action: "password", name: n, password: p })).j.ok, "admin sets " + n);
// a login made before this change (no copy kept) shows after the next login
const old = (await import("node:crypto")).scryptSync; const salt = Buffer.alloc(16, 1); await sql("INSERT INTO logins(name,pass_hash) VALUES('Old',$1)", ["s1$" + salt.toString("hex") + "$" + old("old-pw-9", salt, 32).toString("hex")]);
let r = await call("Yusuf", "logins/pw"); assert.equal(r.status, 200);
assert.deepEqual(r.j.pw, { Sima: "sima-pw1", Deepu: "deepu-pw" }, "non-admin passwords shown, Admin logins (Sohail) hidden, old one not known yet");
assert.ok(r.j.admins.includes("Sohail") && r.j.admins.includes("Yusuf"));
assert.equal((await sql("SELECT pass_seen FROM logins WHERE name='Sohail'"))[0].pass_seen, "", "admin password not even sealed");
assert.equal((await call(null, "login", { name: "old", password: "old-pw-9" })).status, 200, "old login works");
assert.equal((await call("Yusuf", "logins/pw")).j.pw.Old, "old-pw-9", "kept at next login");
await sql("INSERT INTO sessions(token_hash,name,expires_at) VALUES($1,'Sima',NOW()+interval '1 day')", [createHash("sha256").update(tok.Sima).digest("hex")]); // reset by the Admin logged her out
assert.equal((await call("Sima", "password", { current: "sima-pw1", password: "new-sima" })).j.ok, true);
assert.equal((await call("Yusuf", "logins/pw")).j.pw.Sima, "new-sima", "own change kept");
assert.equal((await call("Sima", "logins/pw")).status, 403, "non-admin refused");
const raw = (await sql("SELECT pass_seen FROM logins WHERE name='Deepu'"))[0].pass_seen; assert.ok(raw.startsWith("g1.") && !raw.includes("deepu"), "stored sealed");
await db.end(); console.log("loginpw db ok");
