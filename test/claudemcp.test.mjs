// node test/claudemcp.test.mjs : Claude connector (/mcp/<key>, netlify/claude-mcp.mjs) with a fake database: key check, MCP handshake, tools, nothing private sent
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mcpHandler, clean, MCP_COLLS, TOOLS } from "../netlify/claude-mcp.mjs";

const KEY = "k".repeat(32), sha = (t) => createHash("sha256").update(t).digest("hex");
const masters = { users: [{ name: "Yusuf", role: "Admin", plant: "P1", email: "y@zt" }, { name: "Raj", role: "Store", plant: "P2" }], depts: [{ name: "Stores", hod: "Raj" }] };
const recs = [
  { coll: "emps", id: "e1", data: { name: "Rahul", code: "T01", plant: "P1", mobile: "9800000001", dept: "Stores", bankAcc: "123", ifsc: "SBIN0", aadhaar: "1111", salary: 30000, photo: "data:image/png;base64,AAAA" } },
  { coll: "saved", id: "9056", data: { no: "9056", date: "2026-11-09", plant: "P1", status: "Approved", sup: "R A Tools", lines: [{ desc: "EGP", qty: 2, unit: "NOS" }] } },
  { coll: "saved", id: "9057", data: { no: "9057", date: "2026-11-20", plant: "P2", status: "Pending", sup: "Apex", lines: [] } },
  { coll: "sal", id: "s1", data: { emp: "e1", basic: 1 } },
];
const calls = [];
// a tiny fake of the few queries the connector makes
const q = async (sql, p = []) => {
  calls.push(sql);
  if (sql.startsWith("UPDATE sync_keys")) return p[0] === sha(KEY) && p[1] === "claude" ? [{ id: 1, label: "test" }] : [];
  if (sql.includes("coll='masters'")) return [{ data: masters }];
  if (sql.includes("GROUP BY coll ORDER BY coll")) { const m = {}; for (const r of recs) if (p[0].includes(r.coll)) m[r.coll] = (m[r.coll] || 0) + 1; return Object.entries(m).map(([coll, n]) => ({ coll, n })); }
  if (sql.includes("GROUP BY 1,2,3")) return [{ coll: "saved", status: "Approved", plant: "P1", n: 1 }];
  if (sql.includes("coll='emps'")) return recs.filter((r) => r.coll === "emps").map((r) => ({ id: r.id, data: r.data }));
  if (sql.includes("WHERE coll=$1 AND id=$2")) return recs.filter((r) => r.coll === p[0] && r.id === p[1]).map((r) => ({ id: r.id, data: r.data, updated_at: "2026-11-20", updated_by: "Raj" }));
  if (sql.includes("WHERE coll=$1")) { let r = recs.filter((x) => x.coll === p[0]); if (sql.includes("data->>'plant' = $")) r = r.filter((x) => x.data.plant === p[sql.includes("ILIKE") ? 2 : 1]); return r.map((x) => ({ id: x.id, data: x.data })); }
  throw new Error("unexpected query " + sql);
};
const rpc = async (msg, key = KEY, method = "POST") => { const r = await mcpHandler(q, new Request("https://erp.example/mcp/" + key, { method, headers: { "content-type": "application/json" }, body: method === "POST" ? JSON.stringify(msg) : undefined })); return { status: r.status, j: r.status === 202 || r.status === 204 ? null : await r.json().catch(() => null) }; };

// wrong or missing key: refused before anything else
assert.equal((await rpc({ jsonrpc: "2.0", id: 1, method: "tools/list" }, "x".repeat(32))).status, 401);
assert.equal((await mcpHandler(q, new Request("https://erp.example/mcp", { method: "POST", body: "{}" }))).status, 401);

// handshake
let r = await rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "claude" } } });
assert.equal(r.status, 200); assert.equal(r.j.result.protocolVersion, "2025-06-18"); assert.ok(r.j.result.capabilities.tools);
assert.equal((await rpc({ jsonrpc: "2.0", method: "notifications/initialized" })).status, 202);
r = await rpc({ jsonrpc: "2.0", id: 2, method: "tools/list" }); assert.deepEqual(r.j.result.tools.map((t) => t.name), TOOLS.map((t) => t.name));
// Bearer header works too
assert.equal((await mcpHandler(q, new Request("https://erp.example/mcp", { method: "POST", headers: { authorization: "Bearer " + KEY }, body: JSON.stringify({ jsonrpc: "2.0", id: 3, method: "ping" }) }))).status, 200);
assert.equal((await rpc(null, KEY, "GET")).status, 405);

const tool = async (name, args) => { const x = await rpc({ jsonrpc: "2.0", id: 9, method: "tools/call", params: { name, arguments: args } }); return { err: !!x.j.result.isError, out: x.j.result.content[0].text }; };

// overview and users
let t = await tool("erp_overview", {}); const ov = JSON.parse(t.out); assert.equal(ov.collections.saved.records, 2); assert.ok(!ov.collections.sal, "salaries are not even counted");
t = JSON.parse((await tool("list_users", { plant: "P2" })).out); assert.deepEqual(t.users.map((u) => u.name), ["Raj"]); assert.equal(t.depts[0].hod, "Raj");

// employees: contact details yes, bank / ID / pay / photo never
t = (await tool("list_employees", {})).out; assert.match(t, /Rahul/); assert.match(t, /9800000001/);
for (const bad of ["123", "SBIN0", "1111", "30000", "base64"]) assert.ok(!t.includes(bad), "employee data leaked: " + bad);

// search and get
t = JSON.parse((await tool("search_records", { coll: "saved", plant: "P2" })).out); assert.deepEqual(t.records.map((x) => x.id), ["9057"]);
t = JSON.parse((await tool("search_records", { coll: "saved" })).out); assert.equal(t.records[0].lines, 1); assert.deepEqual(t.records[0].items, ["EGP 2 NOS"]);
t = JSON.parse((await tool("get_record", { coll: "saved", id: "9056" })).out); assert.equal(t.data.sup, "R A Tools");
assert.equal(JSON.parse((await tool("get_record", { coll: "saved", id: "nope" })).out).found, false);

// private collections are refused
for (const c of ["sal", "adv", "fb", "pout", "kzimg", "mrimg", "masters"]) { assert.ok(!MCP_COLLS[c]); const x = await tool("search_records", { coll: c }); assert.ok(x.err, c + " must be refused"); }
assert.ok(!calls.some((s) => /coll='sal'|'sal'/.test(s)), "never queried salaries");

// clean(): files cut out, long text shortened
assert.equal(clean({ a: "data:application/pdf;base64,QUJD" }).a, "[file]"); assert.ok(clean("x".repeat(5000)).length < 1600); assert.equal(clean({ pass_hash: "h", design: "ok" }).design, "ok"); assert.ok(!("pass_hash" in clean({ pass_hash: "h" })));
// unknown method and bad JSON
assert.equal((await rpc({ jsonrpc: "2.0", id: 5, method: "nope" })).j.error.code, -32601);
assert.ok(MCP_COLLS.tally, "Tally copy is readable");
console.log("claudemcp: all ok");

// Telegram: send to a linked ERP user or a contact, never without a chat, text escaped and headed
{
  const { callTool } = await import("../netlify/claude-mcp.mjs");
  const sent = [];
  const tq = async (sql, p = []) => {
    if (sql.includes("FROM tg_links WHERE lower(name)")) return p[0].toLowerCase() === "siddhu" ? [{ name: "SIDDHU", chat_id: "111" }] : [];
    if (sql.includes("FROM tg_contacts WHERE chat_id=$1 UNION")) return p[0] === "222" ? [{ chat_id: "222", n: "Driver Ramesh" }] : [];
    if (sql.startsWith("SELECT name, tg_name")) return [{ name: "SIDDHU", tg_name: "Sid" }];
    if (sql.startsWith("SELECT chat_id, tg_name, phone")) return [{ chat_id: "222", tg_name: "Ramesh", phone: "919800000001", label: "" }];
    if (sql.startsWith("SELECT chat_id, title")) return [];
    if (sql.startsWith("SELECT at, chat_id")) return [{ at: "2026-12-09", chat_id: "111", from_name: "SIDDHU", text: "done" }];
    if (sql.startsWith("UPDATE tg_contacts")) return [{ chat_id: p[0] }];
    throw new Error("unexpected " + sql);
  };
  const ctx = { send: async (c, t) => { sent.push([c, t]); return true; } };
  let r = await callTool(tq, "send_telegram", { to: "Siddhu", text: "Send GRN <report> by 4 PM" }, ctx);
  assert.equal(r.sent, true); assert.equal(sent[0][0], "111"); assert.match(sent[0][1], /From Yusuf/); assert.match(sent[0][1], /&lt;report&gt;/);
  r = await callTool(tq, "send_telegram", { to: "222", text: "Collect courier" }, ctx); assert.equal(r.to, "Driver Ramesh"); assert.equal(sent[1][0], "222");
  r = await callTool(tq, "send_telegram", { to: "NOBODY", text: "x" }, ctx); assert.equal(r.sent, false); assert.equal(sent.length, 2);
  r = await callTool(tq, "telegram_people", {}); assert.equal(r.erp_users[0].to, "SIDDHU"); assert.equal(r.contacts[0].phone, "919800000001");
  r = await callTool(tq, "telegram_inbox", {}); assert.equal(r.messages[0].text, "done");
  assert.equal((await callTool(tq, "label_contact", { id: "222", label: "Ramesh driver" })).ok, true);
}
console.log("claudemcp telegram: all ok");
