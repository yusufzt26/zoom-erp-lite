// Accounts > Party ledger (Tally sync 1.3): party ledger rows, the view with running balance, the push in parts, rights, and the page.
// ZPO_DB_URL=postgres://... node test/partyledger.test.mjs (DB part skipped without ZPO_DB_URL)
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { ledgerRows, ledgerView } from "../netlify/tally.mjs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const apiSrc = readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8");
const help = readFileSync(new URL("../public/help.js", import.meta.url), "utf8");

// pure part
const A1 = { n: "A One Industries", k: "cust", op: 1000, cl: 1500, e: [
  { d: "2026-10-03", no: "Z1607/26-27", vt: "Sales", dr: 1180, by: "Sales GST 18%", nar: "ZT2377" },
  { d: "2025-05-01", no: "Z10", vt: "Sales", dr: 500, by: "Sales GST 18%" },
  { d: "2026-11-20", no: "410", vt: "Receipt", dr: -1180, by: "HDFC Bank", nar: "NEFT" },
  { d: "bad", dr: 9 }, { d: "2026-11-21", dr: 0 }] };
const part = { co: "Zoom Technologies", from: "2025-04-01", to: "2026-12-09", off: 0, parties: [A1, { n: "Kirti Alloys", k: "sup", op: 0, cl: -88000, e: [{ d: "2026-11-05", no: "88", vt: "Purchase", dr: -118000, by: "Purchase" }, { d: "2026-11-18", vt: "Payment", dr: 30000, by: "HDFC Bank" }] }, { n: "", k: "cust" }, { n: "X", k: "bank" }] };
let L = ledgerRows({ ...part, last: true, keep: ["A One Industries", "Kirti Alloys"] });
assert.equal(L.rows.size, 2, "nameless and non-party rows skipped");
const a1 = [...L.rows.values()][0];
assert.equal(a1.n, 3, "bad date and zero lines dropped"); assert.equal(a1.e[0][0], "2025-05-01", "sorted by date");
assert.ok(L.keep.has(a1.id)); assert.equal(L.st.t, "ls");
assert.equal(ledgerRows({ ...part, keep: ["A One Industries"] }).keep, null, "keep only counts on the last part");
assert.equal(ledgerRows({}), null);
// this year only: last year's sale goes into the opening
let v = ledgerView(a1, "2026-04-01", "2026-12-09");
assert.equal(v.open, 1500); assert.equal(v.rows.length, 2); assert.equal(v.rows[0].bal, 2680); assert.equal(v.close, 1500);
assert.equal(v.dr, 1180); assert.equal(v.cr, 1180); assert.equal(v.adds, true, "opening + entries = Tally closing");
v = ledgerView(a1, "2026-11-01", "2026-11-30"); assert.equal(v.open, 2680); assert.equal(v.rows.length, 1); assert.equal(v.close, 1500);
v = ledgerView(a1, "2020-01-01", ""); assert.equal(v.from, "2025-04-01", "cannot start before the data"); assert.equal(v.open, 1000); assert.equal(v.rows.length, 3);
assert.equal(ledgerView({ ...a1, cl: 99 }, "", "").adds, false, "a ledger that does not add up is flagged");
const k1 = [...L.rows.values()][1]; v = ledgerView(k1, "2026-04-01", "2026-12-09"); assert.equal(v.close, -88000); assert.equal(v.kind, "sup");

// the page
assert.ok(app.includes('<section id="view-pled"'), "Party ledger page");
assert.ok(app.includes('(v==="pled"?pledCan():false)'), "page rights");
assert.ok(/Accounts:\["acct","rcv","pled"/.test(app), "menu: right after Accounts");
assert.ok(app.includes('api("tally/ledger")') && app.includes("tally/ledger?id="), "one party at a time from the server");
assert.ok((app.match(/data-pledgo="\$\{esc\((vendSel|csSel)\)\}"/g) || []).length === 3, "Full ledger buttons on Vendor payments and both customer statement views");
assert.ok(app.includes("docPartyLedger=withDocPlant(docPartyLedger"), "printed ledger uses the company header");
assert.ok(/NOSYNC = \[[^\]]*"tallyled"/.test(apiSrc), "ledgers are not sent to every browser");
assert.ok(help.includes('id: "party-ledger"'), "Help answer");

if (!process.env.ZPO_DB_URL) { console.log("partyledger: pure part ok, DB part skipped (set ZPO_DB_URL to a test database)"); process.exit(0); }
const pg = (await import("pg")).default;
const db = new pg.Pool({ connectionString: process.env.ZPO_DB_URL });
const sql = (t, p) => db.query(t, p).then((x) => x.rows);
const dir = new URL("../netlify/database/migrations/", import.meta.url);
await sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
for (const f of readdirSync(dir).sort()) await sql(readFileSync(new URL(f, dir), "utf8"));
const masters = { users: [{ name: "Yusuf", role: "Admin" }, { name: "Ravi", role: "Accounts", dept: "Accounts" }, { name: "Store1", role: "Store" },
  { name: "Acc2", role: "Store", rights: ["v2", "acct.view"] }] };
await sql("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES('masters','_',$1,nextval('rev_seq'),currval('rev_seq'),'Yusuf')", [JSON.stringify(masters)]);
const tok = {}; for (const n of ["Yusuf", "Ravi", "Store1", "Acc2"]) { await sql("INSERT INTO logins(name,pass_hash) VALUES($1,'x')", [n]); tok[n] = "t-" + n; await sql("INSERT INTO sessions(token_hash,name,expires_at) VALUES($1,$2,NOW()+interval '1 day')", [createHash("sha256").update(tok[n]).digest("hex"), n]); }
const api = (await import("../netlify/functions/api.mjs")).default;
const call = async (path, { who, key, body, method = "POST" } = {}) => { const h = { "content-type": "application/json" }; if (who) h.authorization = "Bearer " + tok[who]; if (key) h["x-sync-key"] = key;
  const res = await api(new Request("http://x/api/" + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined })); return { status: res.status, j: await res.json() }; };
const key = (await call("tally/key", { who: "Yusuf", body: { action: "new", label: "Accounts PC" } })).j.secret;

assert.equal((await call("tally/ledgers", { body: part })).status, 401, "needs the sync key");
// two parts: the first without keep, the last names every party
let r = await call("tally/ledgers", { key, body: { ...part, parties: [part.parties[0]] } }); assert.equal(r.status, 200); assert.equal(r.j.changed, 1);
r = await call("tally/ledgers", { key, body: { ...part, parties: [part.parties[1]], last: true, keep: ["A One Industries", "Kirti Alloys"] } }); assert.equal(r.j.changed, 1); assert.equal(r.j.removed, 0);
const rows = async () => sql("SELECT id,data FROM records WHERE coll='tallyled' AND NOT deleted ORDER BY id");
assert.equal((await rows()).length, 3, "2 parties + company status");
assert.equal((await rows()).find((x) => x.id.startsWith("ls:")).data.entries, 5);
// the same again: nothing written
r = await call("tally/ledgers", { key, body: { ...part, last: true, keep: ["A One Industries", "Kirti Alloys"] } }); assert.equal(r.j.changed, 0);
// the sync GET does not carry the ledgers
const g = await call("sync?since=0", { who: "Ravi", method: "GET" }); assert.ok(!g.j.records.some((x) => x.coll === "tallyled"), "not in every browser");
// users cannot write them
const sv = await call("sync", { who: "Yusuf", body: { changes: [{ coll: "tallyled", id: "e:x", data: { x: 1 } }] } }); assert.ok(sv.j.results[0].error);
// list and one party
assert.equal((await call("tally/ledger", { who: "Store1", method: "GET" })).status, 403, "Store cannot see ledgers");
assert.equal((await call("tally/ledger", { who: "Acc2", method: "GET" })).status, 200, "v2 right acct.view can");
const list = (await call("tally/ledger", { who: "Ravi", method: "GET" })).j;
assert.equal(list.parties.length, 2); assert.ok(!("e" in list.parties[0]), "list without entries"); assert.equal(list.status.length, 1);
const id = list.parties.find((p) => p.name === "A One Industries").id;
const one = (await call(`tally/ledger?id=${id}&from=2026-04-01&to=2026-12-09`, { who: "Ravi", method: "GET" })).j;
assert.equal(one.open, 1500); assert.equal(one.rows.length, 2); assert.equal(one.close, 1500);
assert.equal((await call("tally/ledger?id=../x", { who: "Ravi", method: "GET" })).status, 404);
// Dashboard > Cash flow: sums per party and voucher type, summed in the database; pre = before the cut date
const sm = (await call("tally/ledger?sum=1&from=2026-04-01&to=2026-12-31&cut=2026-11-01", { who: "Ravi", method: "GET" })).j;
const rc = sm.rows.find((x) => x[1] === "A One Industries" && x[3] === "Receipt"), sl = sm.rows.find((x) => x[1] === "A One Industries" && x[3] === "Sales");
assert.deepEqual(rc && [rc[4], rc[5], rc[6]], [0, 1180, 0], "receipt = credit, after the cut"); assert.deepEqual(sl && [sl[4], sl[6]], [1180, 1], "sales before the cut, 2025 entry left out");
assert.ok(!sm.rows.some((x) => !Array.isArray(x) || x.length !== 7) && Array.isArray(sm.status));
assert.equal((await call("tally/ledger?sum=1", { who: "Store1", method: "GET" })).status, 403, "Store cannot see the sums");
assert.ok(app.includes("tally/ledger?sum=1") && app.includes('data-dtab="cf"') && app.includes('const cfCan=()=>!!me&&isRole("Admin","Director")'), "Cash flow tab for Admin and Director");
// a party removed from Tally goes on the next last part
r = await call("tally/ledgers", { key, body: { ...part, parties: [part.parties[0]], last: true, keep: ["A One Industries"] } }); assert.equal(r.j.removed, 1);
assert.equal((await call("tally/ledger", { who: "Ravi", method: "GET" })).j.parties.length, 1);
console.log("partyledger: ok");
await db.end(); process.exit(0);
