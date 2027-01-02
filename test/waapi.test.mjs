// ZPO_DB_URL=postgres://... node test/waapi.test.mjs : WhatsApp through the API with a stand-in for Meta (never the live service) and made-up numbers (skipped without ZPO_DB_URL)
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash, createHmac } from "node:crypto";
import pg from "pg";
if (!process.env.ZPO_DB_URL) { console.log("waapi: skipped (set ZPO_DB_URL to a test database)"); process.exit(0); }
const db = new pg.Pool({ connectionString: process.env.ZPO_DB_URL });
const sql = (t, p) => db.query(t, p).then((r) => r.rows);
const dir = new URL("../netlify/database/migrations/", import.meta.url);
await sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
for (const f of readdirSync(dir).sort()) await sql(readFileSync(new URL(f, dir), "utf8"));
const masters = { users: [{ name: "Yusuf", role: "Admin" }, { name: "Raj", role: "Purchase", dept: "Purchase" }, { name: "Acc", role: "Accounts" }, { name: "Asha", role: "Staff", dept: "QC" }], depts: [], projects: [] };
await sql("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES('masters','_',$1,nextval('rev_seq'),currval('rev_seq'),'Yusuf')", [JSON.stringify(masters)]);
const tok = {}; for (const n of masters.users.map((u) => u.name)) { await sql("INSERT INTO logins(name,pass_hash) VALUES($1,'x')", [n]); tok[n] = "t-" + n; await sql("INSERT INTO sessions(token_hash,name,expires_at) VALUES($1,$2,NOW()+interval '1 day')", [createHash("sha256").update(tok[n]).digest("hex"), n]); }

// stand-in for Meta's Graph API (and Telegram, for the accounts alert)
const meta = [], tgSent = []; let n = 0, refuse = false;
globalThis.fetch = async (u, o) => {
  const s = String(u), b = JSON.parse(o.body || "{}");
  if (s.startsWith("https://api.telegram.org/")) { if (/sendMessage$/.test(s)) tgSent.push(b); return new Response(JSON.stringify({ ok: true, result: {} })); }
  assert.equal(s, "https://graph.facebook.com/v26.0/100000000000001/messages"); assert.equal(o.headers.authorization, "Bearer test-token");
  if (refuse) return new Response(JSON.stringify({ error: { code: 131030, message: "Recipient phone number not in allowed list" } }), { status: 400 });
  meta.push(b); return new Response(JSON.stringify({ messaging_product: "whatsapp", contacts: [{ wa_id: b.to }], messages: [{ id: "wamid.T" + ++n }] }));
};
// a Monday, 11 AM in India
let NOW = Date.parse("2027-01-04T05:30:00Z"); Date.now = () => NOW;
const api = (await import("../netlify/functions/api.mjs")).default;
const call = async (who, path, b) => { const r = await api(new Request("https://erp.example/api/" + path, { method: b ? "POST" : "GET", headers: { authorization: "Bearer " + tok[who], "content-type": "application/json" }, body: b ? JSON.stringify(b) : undefined })); return { status: r.status, j: await r.json() }; };
const SECRET = "test-app-secret";
const hook = async (payload, sig) => { const raw = JSON.stringify(payload); return (await api(new Request("https://erp.example/api/whatsapp/hook", { method: "POST", headers: { "content-type": "application/json", "x-hub-signature-256": sig ?? "sha256=" + createHmac("sha256", SECRET).update(raw).digest("hex") }, body: raw }))).status; };
const inMsg = (from, id, m) => ({ object: "whatsapp_business_account", entry: [{ changes: [{ field: "messages", value: { contacts: [{ wa_id: from, profile: { name: "X" } }], messages: [{ from, id, timestamp: String(Math.floor(NOW / 1000)), ...m }] } }] }] });
const status = (id, st) => ({ entry: [{ changes: [{ field: "messages", value: { statuses: [{ id, status: st, recipient_id: "x", timestamp: String(Math.floor(NOW / 1000)) }] } }] }] });

// switched off: the Admin sees what is still to be set, nothing can be sent, Meta's address answers Not found
let r = await call("Yusuf", "whatsapp");
assert.equal(r.status, 200); assert.equal(r.j.ready, false); assert.deepEqual(r.j.missing, ["WHATSAPP_ON", "WHATSAPP_TOKEN", "WHATSAPP_PHONE_ID", "WHATSAPP_APP_SECRET", "WHATSAPP_VERIFY_TOKEN"]); assert.equal(r.j.hook, "https://erp.example/api/whatsapp/hook");
assert.equal((await call("Raj", "whatsapp")).status, 403, "only the Admin");
assert.equal(await hook({}), 404);
// agreement can be recorded while it is off
const add = async (p) => (await call("Yusuf", "whatsapp", { action: "save", ...p }));
assert.match((await add({ kind: "staff", name: "Bad", phone: "12345" })).j.error, /10-digit/);
assert.match((await add({ kind: "customer", name: "No party", phone: "9000000099", topics: ["orders"], agreed_on: "2027-01-02" })).j.error, /Pick the customer/);
await add({ kind: "staff", name: "Yusuf", phone: "9000000010", ref: "Yusuf", topics: ["work"], agreed_on: "2027-01-02", agreed_how: "Signed paper" });
await add({ kind: "staff", name: "Asha", phone: "90000 00001", ref: "Asha", topics: ["work"], agreed_on: "2027-01-02", agreed_how: "Signed paper" });
await add({ kind: "staff", name: "Ravi", phone: "9000000003", ref: "Ravi" }); // not agreed yet
await add({ kind: "customer", name: "Mr. Orders", phone: "9000000004", ref: "Test Customer Ltd", topics: ["orders", "work"], agreed_on: "2027-01-02", agreed_how: "Replied YES by mail" });
r = await add({ kind: "customer", name: "Ms. Accounts", phone: "9000000005", ref: "TEST CUSTOMER LTD.", topics: ["orders", "invoices", "payments"], agreed_on: "2027-01-02", agreed_how: "Replied YES by mail" });
assert.equal(r.j.people.length, 5); assert.deepEqual(r.j.people.find((p) => p.name === "Mr. Orders").topics, ["orders"], "work is for staff only");
assert.match((await add({ kind: "staff", name: "Twice", phone: "9000000001" })).j.error, /already in the list for Asha/);
assert.match((await call("Yusuf", "whatsapp", { action: "test" })).j.error, /switched off/);
assert.equal(meta.length, 0);

// switched on with made-up keys
Object.assign(process.env, { WHATSAPP_ON: "on", WHATSAPP_TOKEN: "test-token", WHATSAPP_PHONE_ID: "100000000000001", WHATSAPP_APP_SECRET: SECRET, WHATSAPP_VERIFY_TOKEN: "test-verify" });
assert.equal((await call("Yusuf", "whatsapp")).j.ready, true);
// Meta's first check
let v = await api(new Request("https://erp.example/api/whatsapp/hook?hub.mode=subscribe&hub.verify_token=test-verify&hub.challenge=12345"));
assert.equal(v.status, 200); assert.equal(await v.text(), "12345");
assert.equal((await api(new Request("https://erp.example/api/whatsapp/hook?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=1"))).status, 403);

// test goes to the Admin only
assert.equal((await call("Yusuf", "whatsapp", { action: "test" })).status, 200);
assert.equal(meta.length, 1); assert.equal(meta[0].to, "919000000010"); assert.equal(meta[0].template.name, "zt_team_task");

// Claude: reading for every key, sending only with the owner's key
const { callTool, handleRpc } = await import("../netlify/claude-mcp.mjs");
const q = sql;
r = await handleRpc(q, { jsonrpc: "2.0", id: 1, method: "tools/list" }, {});
assert.ok(r.result.tools.some((t) => t.name === "whatsapp_people") && !r.result.tools.some((t) => t.name === "send_whatsapp"));
r = await handleRpc(q, { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "send_whatsapp", arguments: { to: "Asha", text: "x" } } }, {});
assert.ok(r.error, "no send tool for other keys");
const ppl = await callTool(q, "whatsapp_people", {});
assert.equal(ppl.switched_on, true); assert.equal(ppl.people.find((p) => p.name === "Ravi").can_message, false); assert.equal(ppl.people.find((p) => p.name === "Asha").phone, "+91 90000 00001");
const asha = ppl.people.find((p) => p.name === "Asha").id;
const ctx = { doer: "Yusuf" };
let s = await callTool(q, "send_whatsapp", { to: String(asha), format: "zt_team_task", values: ["Asha", "Upload the inspection report", "JOB-1001", "January 8, 5 PM"] }, ctx);
assert.equal(s.sent, true); const taskId = s.id;
assert.deepEqual(meta.at(-1).template.components[0].parameters.map((p) => p.text), ["Asha", "Upload the inspection report", "JOB-1001", "January 8, 5 PM"]);
assert.match((await callTool(q, "send_whatsapp", { to: "Ravi", format: "zt_team_task", values: ["Ravi", "a", "b", "c"] }, ctx)).why, /No agreement/, "not agreed: refused");
assert.match((await callTool(q, "send_whatsapp", { to: "Mr. Orders", format: "zt_payment_due", values: ["Mr. Orders", "Test Customer Ltd", "ZT0001", "1,000", "January 15, 2027"] }, ctx)).why, /did not agree to payment reminders/);
assert.match((await callTool(q, "send_whatsapp", { to: "Asha", text: "Call me" }, ctx)).why, /24 hours/);
// a department: one copy each, the rest reported
s = await callTool(q, "send_whatsapp_team", { dept: "QC", format: "zt_team_reminder", values: ["x", "Calibrate gauges", "QC-7", "Today 5 PM"] }, ctx);
assert.equal(s.sent, 1); assert.equal(meta.at(-1).template.components[0].parameters[0].text, "Asha", "each person's own name");

// replies: wrong signature refused; a button press is kept against the task; Meta sending it again keeps one
assert.equal(await hook(inMsg("919000000001", "wamid.in1", { type: "button", context: { id: taskId }, button: { text: "Done", payload: "Done" } }), "sha256=" + "0".repeat(64)), 401);
assert.equal((await sql("SELECT COUNT(*)::int n FROM wa_inbox"))[0].n, 0);
const done = inMsg("919000000001", "wamid.in1", { type: "button", context: { id: taskId }, button: { text: "Done", payload: "Done" } });
assert.equal(await hook(done), 200); assert.equal(await hook(done), 200);
const ib = await callTool(q, "whatsapp_inbox", {});
assert.equal(ib.count, 1); assert.equal(ib.messages[0].button, "Done"); assert.match(ib.messages[0].answers, /Upload the inspection report/);
// delivery status moves forward only
await hook(status(taskId, "delivered")); await hook(status(taskId, "read")); await hook(status(taskId, "delivered"));
assert.equal((await sql("SELECT status FROM wa_log WHERE msg_id=$1", [taskId]))[0].status, "read");
// now she wrote, free text is open
assert.equal((await callTool(q, "send_whatsapp", { to: "Asha", text: "Thank you, noted" }, ctx)).sent, true);
assert.match((await callTool(q, "send_whatsapp", { to: "Asha", text: "Thank you, noted" }, ctx)).why, /10 minutes/);
// STOP: marked at once, one confirmation, nothing after
const before = meta.length;
await hook(inMsg("919000000001", "wamid.in2", { type: "text", text: { body: "STOP" } }));
assert.equal(meta.length, before + 1); assert.match(meta.at(-1).text.body, /not get any more/);
await hook(inMsg("919000000001", "wamid.in3", { type: "text", text: { body: "stop" } })); assert.equal(meta.length, before + 1, "no second confirmation");
assert.match((await callTool(q, "send_whatsapp", { to: "Asha", format: "zt_team_task", values: ["Asha", "a", "b", "c"] }, ctx)).why, /STOP/);

// payment reminder: read again from the Tally copy just before sending
await sql("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES('tally','b:1',$1,nextval('rev_seq'),currval('rev_seq'),'sync')", [JSON.stringify({ t: "b", kind: "cust", ledger: "Test Customer Ltd", bill: "ZT/0001/26-27", due: 1000 })]);
const rem = (inv) => callTool(q, "send_whatsapp", { to: "Ms. Accounts", format: "zt_payment_due", values: ["Ms. Accounts", "Test Customer Ltd", inv, "1,000", "January 15, 2027"] }, ctx);
assert.match((await rem("ZT0002")).why, /ZT0002 is paid or not in the Tally copy/);
assert.equal((await rem("ZT0001")).sent, true);
assert.match((await rem("ZT0001")).why, /one a day/);
// customers: only 10 AM to 6 PM, Monday to Saturday
NOW = Date.parse("2027-01-03T05:30:00Z");
assert.match((await callTool(q, "send_whatsapp", { to: "Mr. Orders", format: "zt_order_update", values: ["Mr. Orders", "PO-1", "Mould base", "Order accepted", "January 29, 2027"] }, ctx)).why, /10 AM to 6 PM/);
NOW = Date.parse("2027-01-04T06:30:00Z");
// a refused send is logged and shown, not tried again
refuse = true; s = await callTool(q, "send_whatsapp", { to: "Mr. Orders", format: "zt_order_update", values: ["Mr. Orders", "PO-1", "Mould base", "Order accepted", "January 29, 2027"] }, ctx); refuse = false;
assert.equal(s.sent, false); assert.match(s.why, /131030/);
assert.equal((await callTool(q, "whatsapp_log", { status: "failed" })).count, 1);

// a new sales order / invoice prepares the customer's message; it goes only on the owner's Send; dispatch waits for the material to leave
const meta0 = meta.length;
await call("Raj", "sync", { changes: [{ coll: "sorders", id: "so7", isNew: true, data: { no: "Z/SO/0007/26-27", cust: "Test Customer Ltd", custPO: "PO-77", due: "2027-01-29", lines: [{ desc: "Mould base", qty: 1 }] } }] });
await call("Raj", "sync", { changes: [{ coll: "invoices", id: "inv12", isNew: true, data: { pre: "ZT", no: 12, date: "2027-01-04", payDays: 30, cust: "Test Customer Ltd", custPO: "PO-77", gst: 18, lines: [{ desc: "Mould base", qty: 1, rate: 100000 }] } }] });
r = await call("Yusuf", "whatsapp");
assert.equal(meta.length, meta0, "nothing sent by itself");
assert.deepEqual(r.j.drafts.map((d) => [d.tpl, r.j.people.find((p) => p.id === d.person_id).name]).sort(), [["zt_dispatch_invoice", "Ms. Accounts"], ["zt_order_update", "Mr. Orders"], ["zt_order_update", "Ms. Accounts"]]);
const dInv = r.j.drafts.find((d) => d.tpl === "zt_dispatch_invoice"), dSo = r.j.drafts.find((d) => d.tpl === "zt_order_update" && d.phone === "919000000004");
assert.match(dInv.text, /Invoice: ZT0012\nInvoice amount: Rs 1,18,000\nPayment due date: February 3, 2027/);
assert.equal((await call("Raj", "whatsapp", { action: "approve", id: dSo.id })).status, 403);
assert.match((await call("Yusuf", "whatsapp", { action: "approve", id: dInv.id })).j.error, /material has not left/);
await call("Raj", "sync", { changes: [{ coll: "invoices", id: "inv12", data: { pre: "ZT", no: 12, date: "2027-01-04", payDays: 30, cust: "Test Customer Ltd", custPO: "PO-77", gst: 18, vehicle: "MH14 XX 0000", lines: [{ desc: "Mould base", qty: 1, rate: 100000 }] } }] });
assert.equal((await call("Yusuf", "whatsapp", { action: "approve", id: dInv.id })).status, 200);
assert.equal(meta.at(-1).template.name, "zt_dispatch_invoice"); assert.equal(meta.at(-1).to, "919000000005");
assert.equal((await call("Yusuf", "whatsapp", { action: "approve", id: dSo.id })).status, 200);
r = await call("Yusuf", "whatsapp", { action: "drop", id: r.j.drafts.find((d) => d.tpl === "zt_order_update" && d.phone === "919000000005").id });
assert.equal(r.j.drafts.length, 0);

// "Talk to accounts" -> the accounts people get the usual ERP alert
Object.assign(process.env, { TELEGRAM_ALERTS: "on", TELEGRAM_BOT_TOKEN: "123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw8" });
await sql("INSERT INTO tg_links(name,chat_id,tg_name) VALUES('Acc','105','Acc')");
await hook(inMsg("919000000005", "wamid.in9", { type: "button", context: { id: "wamid.T1" }, button: { text: "Talk to accounts", payload: "Talk to accounts" } }));
assert.equal(tgSent.length, 1); assert.equal(tgSent[0].chat_id, "105"); assert.match(tgSent[0].text, /Ms\. Accounts · TEST CUSTOMER LTD\./);

// Admin stops / starts again / removes
const rv = (await call("Yusuf", "whatsapp")).j.people.find((p) => p.name === "Ravi");
r = await call("Yusuf", "whatsapp", { action: "remove", id: rv.id }); assert.ok(!r.j.people.some((p) => p.name === "Ravi"));
await db.end();
console.log("waapi: all ok");
