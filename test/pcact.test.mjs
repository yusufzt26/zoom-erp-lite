// node test/pcact.test.mjs : PC activity (ZT-Activity on office PCs) with a fake database
import assert from "node:assert/strict";
import { istMin, cleanMins, labelOf, summarize, pcaDevice, pcaApi, pcDay } from "../netlify/pcact.mjs";
import { callDo } from "../netlify/claude-do.mjs";
import { createHash } from "node:crypto";

const now = Date.parse("2026-12-14T09:00:00Z"); // 14:30 IST
assert.equal(istMin("2026-12-14T14:05:31+05:30", now), "2026-12-14 14:05");
assert.equal(istMin("2026-12-14T08:35:00Z", now), "2026-12-14 14:05");
assert.equal(istMin("2026-12-15T14:05:00+05:30", now), null); // future
assert.equal(istMin("2026-10-01T14:05:00+05:30", now), null); // too old
assert.equal(istMin("nonsense", now), null);
const c = cleanMins([{ t: "2026-12-14T14:05:00+05:30", a: "C:\\Program Files\\Google\\Chrome.EXE", w: "Song - YouTube - Google Chrome", i: 0, u: "accounts" },
  { t: "2026-12-14T14:05:40+05:30", a: "excel.exe", w: "Book1 - Excel", i: 0, u: "accounts" }, { t: "x" }, null], now);
assert.equal(c.length, 1); assert.equal(c[0].app, "excel.exe"); // same minute sent twice: the last one counts

assert.equal(labelOf("chrome.exe", "Song name - YouTube - Google Chrome"), "Chrome: YouTube");
assert.equal(labelOf("msedge.exe", "Purchase orders - ZT-ERP LITE and 3 more pages - Work - Microsoft\u200b Edge"), "Edge: ZT-ERP");
assert.equal(labelOf("chrome.exe", "Rates of steel - steelmint.com - Google Chrome"), "Chrome: steelmint.com");
assert.equal(labelOf("EXCEL.EXE", "x"), "Excel");
assert.equal(labelOf("tallyprime.exe", ""), "Tally");
assert.equal(labelOf("foo.exe", ""), "foo");

const rows = [
  { at: "2026-12-14 09:58", app: "tallyprime.exe", title: "Tally", idle: false, usr: "acc" },
  { at: "2026-12-14 09:59", app: "tallyprime.exe", title: "Tally", idle: false, usr: "acc" },
  { at: "2026-12-14 10:00", app: "chrome.exe", title: "x - YouTube - Google Chrome", idle: false, usr: "acc" },
  { at: "2026-12-14 10:01", app: "chrome.exe", title: "x - YouTube - Google Chrome", idle: true, usr: "acc" },
  { at: "2026-12-14 13:30", app: "(locked)", title: "", idle: false, usr: "acc" },
  { at: "2026-12-14 17:45", app: "excel.exe", title: "b", idle: false, usr: "acc" }];
const s = summarize(rows);
assert.equal(s.first, "09:58"); assert.equal(s.last, "17:45"); assert.equal(s.active, 4); assert.equal(s.idle, 2);
assert.deepEqual(s.apps[0], { name: "Tally", min: 2 }); assert.deepEqual(s.hours["10"], { active: 1, idle: 1 }); assert.deepEqual(s.users, ["acc"]);

// fake database
const sha = (t) => createHash("sha256").update(t).digest("hex");
const keys = [{ id: 7, key_hash: sha("SECRET7xxxxxxxxxxxxxxxxxxxx"), label: "Accounts-P2", kind: "pca", revoked: false, last_pc: "", created_by: "YUSUF" }];
let mins = [];
const pool = { query: async (sql, p = []) => ({ rows: await Q(sql, p) }) };
async function Q(sql, p) {
  if (sql.startsWith("UPDATE sync_keys SET last_used_at")) { const k = keys.find((k) => k.key_hash === p[0] && !k.revoked); if (k) k.last_pc = p[1]; return k ? [{ id: String(k.id), label: k.label }] : []; }
  if (sql.startsWith("INSERT INTO pc_min")) { for (const x of JSON.parse(p[1])) { mins = mins.filter((m) => !(m.kid === p[0] && m.at === x.at)); mins.push({ kid: p[0], ...x }); } return []; }
  if (sql.startsWith("DELETE FROM pc_min")) return [];
  if (sql.startsWith("SELECT id,label,person,created_by")) return keys.map((k) => ({ ...k, id: String(k.id) }));
  if (sql.startsWith("SELECT kid,")) return mins.filter((m) => m.at.startsWith(p[0]) && (!sql.includes("kid=$2") || m.kid === Number(p[1]))).map((m) => ({ ...m, kid: String(m.kid) }));
  if (sql.startsWith("SELECT COUNT(*)")) return [{ n: keys.filter((k) => !k.revoked).length }];
  if (sql.startsWith("SELECT 1 FROM sync_keys")) return keys.filter((k) => !k.revoked && k.label.toLowerCase() === p[0].toLowerCase());
  if (sql.startsWith("INSERT INTO sync_keys")) { keys.push({ id: keys.length + 7, key_hash: p[0], label: p[1], created_by: p[2], kind: "pca", revoked: false, person: p[3] }); return []; }
  if (sql.startsWith("UPDATE sync_keys SET person")) { const k = keys.find((k) => k.id === p[0]); if (k) k.person = p[1]; return []; }
  if (sql.startsWith("UPDATE sync_keys SET revoked")) { const k = keys.find((k) => k.id === p[0]); if (k) k.revoked = true; return []; }
  if (sql.includes("coll='masters'")) return [{ data: { users: [{ name: "YUSUF", role: "Admin" }] } }];
  throw new Error("unexpected " + sql);
}
const H = (k) => ({ "x-sync-key": k, "x-sync-pc": "DESKTOP-ACC" });
let r = await pcaDevice(pool, new Request("https://erp.test/pca/ping", { headers: H("bad") }));
assert.equal(r.status, 401);
r = await pcaDevice(pool, new Request("https://erp.test/pca/ping", { headers: H("SECRET7xxxxxxxxxxxxxxxxxxxx") }));
assert.equal(r.status, 200); assert.match(await r.text(), /Accounts-P2/); assert.equal(keys[0].last_pc, "DESKTOP-ACC");
const t0 = new Date(Date.now() - 3 * 60000); const T = (d) => new Date(t0.getTime() + d * 60000).toISOString();
r = await pcaDevice(pool, new Request("https://erp.test/pca/push", { method: "POST", headers: H("SECRET7xxxxxxxxxxxxxxxxxxxx"),
  body: JSON.stringify({ v: "1.0.0", mins: [{ t: T(0), a: "excel.exe", w: "Rates.xlsx - Excel", i: 0, u: "acc" }, { t: T(1), a: "chrome.exe", w: "x - YouTube - Google Chrome", i: 0, u: "acc" }, { t: T(2), a: "excel.exe", w: "", i: 1, u: "acc" }] }) }));
assert.equal(r.status, 200); assert.equal((await r.json()).saved, 3); assert.equal(mins.length, 3);
const today = mins[0].at.slice(0, 10);
const d = await pcDay(async (sql, p) => Q(sql, p), today);
assert.equal(d.pcs.length, 1); assert.equal(d.pcs[0].pc, "Accounts-P2"); assert.equal(d.pcs[0].active_min, 2); assert.equal(d.pcs[0].idle_min, 1); assert.equal(d.pcs[0].windows_pc, "DESKTOP-ACC");

// Admin API: make a key for a PC, the setup code carries the site
r = await pcaApi(pool, "YUSUF", "POST", new Request("https://erp.test/api/pca", { method: "POST", body: JSON.stringify({ action: "new", label: "Sales-P2" }) }), new URL("https://erp.test/api/pca"));
let j = await r.json(); assert.ok(j.ok); const [z, site, sec] = j.code.split(".");
assert.equal(z, "ZTA1"); assert.equal(Buffer.from(site, "base64url").toString(), process.env.URL || "https://erp.test"); assert.ok(sec.length >= 30);
r = await pcaApi(pool, "YUSUF", "POST", new Request("https://erp.test/api/pca", { method: "POST", body: JSON.stringify({ action: "new", label: "sales-p2" }) }), new URL("https://erp.test/api/pca"));
assert.equal(r.status, 400);
r = await pcaApi(pool, "YUSUF", "GET", new Request("https://erp.test/api/pca?day=" + today + "&pc=7"), new URL("https://erp.test/api/pca?day=" + today + "&pc=7"));
j = await r.json(); assert.equal(j.pcs.length, 1); assert.ok(j.pcs[0].hours); assert.ok(j.pcs[0].titles.length);

// owner's Claude
r = await callDo(async (sql, p) => Q(sql, p), "pc_activity", { day: today, pc: "accounts" }, { doer: "YUSUF" });
assert.equal(r.pcs[0].pc, "Accounts-P2"); assert.ok(r.pcs[0].top.some((x) => x.name === "Chrome: YouTube"));
r = await callDo(async (sql, p) => Q(sql, p), "pc_activity", { pc: "nothere" }, { doer: "YUSUF" }); assert.match(r.problem, /No PC/);

// person who uses the PC (owner 2026-12-14): typed at Add PC, changed with ✎, shown in the report and found by Claude
r = await pcaApi(pool, "YUSUF", "POST", new Request("https://erp.test/api/pca", { method: "POST", body: JSON.stringify({ action: "new", label: "Store-P2", person: "  Ravi   Patil " }) }), new URL("https://erp.test/api/pca"));
j = await r.json(); assert.equal(j.keys.find((k) => k.label === "Store-P2").person, "Ravi Patil");
r = await pcaApi(pool, "YUSUF", "POST", new Request("https://erp.test/api/pca", { method: "POST", body: JSON.stringify({ action: "person", id: 7, person: "Shweta" }) }), new URL("https://erp.test/api/pca"));
j = await r.json(); assert.equal(j.keys.find((k) => k.id === 7).person, "Shweta");
assert.equal((await pcDay(async (sql, p) => Q(sql, p), today)).pcs.find((x) => x.id === 7).person, "Shweta");
r = await callDo(async (sql, p) => Q(sql, p), "pc_activity", { day: today, pc: "shweta" }, { doer: "YUSUF" }); assert.equal(r.pcs[0].pc, "Accounts-P2");
console.log("pcact: all ok");
