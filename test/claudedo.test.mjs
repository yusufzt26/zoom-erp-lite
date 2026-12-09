// ZPO_DB_URL=postgres://... node test/claudedo.test.mjs : owner-only "do" tools of the Claude connector (netlify/claude-do.mjs) and the
// read fixes of 2026-12-09 (no MY ZT password, totals, attendance_day, wider status / date search, masters_view), on a real Postgres.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { rightsBlock } from "../tools/make-rights.mjs";

// the rights rules copied into netlify/rights.mjs must still be the ones in app.html
assert.ok(readFileSync(new URL("../netlify/rights.mjs", import.meta.url), "utf8").includes(rightsBlock()), "app.html rights rules changed: run node tools/make-rights.mjs");
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes("cdraft:{id:x=>String(x.id)}") && readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8").includes('"cdraft"]'), "invoice drafts are synced and stored");
assert.ok(/dataset\.cddel[\s\S]{0,300}zAsk\(/.test(app), "removing a Claude draft asks first");

if (!process.env.ZPO_DB_URL) { console.log("claudedo: file checks ok, DB part skipped (set ZPO_DB_URL to a test database)"); process.exit(0); }
const pg = (await import("pg")).default;
const db = new pg.Pool({ connectionString: process.env.ZPO_DB_URL });
const q = (t, p) => db.query(t, p).then((x) => x.rows);
const dir = new URL("../netlify/database/migrations/", import.meta.url);
await q("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
for (const f of readdirSync(dir).sort()) await q(readFileSync(new URL(f, dir), "utf8"));
const { mcpHandler } = await import("../netlify/claude-mcp.mjs");
const sha = (t) => createHash("sha256").update(t).digest("hex");
const put = (coll, id, data, by = "SHUBHAM") => q("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES($1,$2,$3,nextval('rev_seq'),currval('rev_seq'),$4) ON CONFLICT (coll,id) DO UPDATE SET data=EXCLUDED.data,rev=EXCLUDED.rev,deleted=FALSE,updated_by=EXCLUDED.updated_by", [coll, id, JSON.stringify(data), by]);
const M = { users: [{ name: "YUSUF", role: "Admin" }, { name: "SOHAIL", role: "Admin", dept: "Sales" }, { name: "ANUPMA", role: "Store", dept: "Store", plant: "P2" }], depts: [{ name: "Store", hod: "" }], projects: [{ no: "ZT2420", cust: "TEKNIC" }],
  plants: [{ id: "P2", pre: "J" }], salesCfg: { bank: "Name: Kotak\nIFSC: KKBK0001774" } };
await put("masters", "_", M, "YUSUF");
await put("suppliers", "MUFADDAL TRADERS", { name: "MUFADDAL TRADERS", code: "S0101", gstin: "27AAWFM4958M1Z6", state: "27", addr: "Bhosari", terms: "60 Days" });
await put("suppliers", "R A TOOLS", { name: "R A TOOLS", code: "S0102", gstin: "24AAAAA0000A1Z5", state: "24", addr: "Ahmedabad" });
await put("customers", "c1", { id: "c1", name: "DIVINE TOOLINGS", code: "C0007", gstin: "27AKOPP1612K1ZW", state: "27" });
await put("items", "i1", { id: "i1", name: "INSULATION SHEET", code: "ITM-0017", hsn: "39269099", gst: 18, unit: "NOS" });
await put("saved", "J/2545/26-27", { no: "J/2545/26-27", date: "2026-12-09", plant: "P2", status: "Approved", sup: "MUFADDAL TRADERS", lines: [{ desc: "X", qty: 2, rate: 100, tax: 18 }] });
await put("invoices", "26-27-1", { fy: "26-27", no: 1, date: "2026-12-02", plant: "P1", cust: "DIVINE TOOLINGS", gst: 18, lines: [{ desc: "Job work", qty: 2, rate: 500 }] });
await put("invoices", "26-27-2", { fy: "26-27", no: 2, date: "2026-12-05", plant: "P1", cust: "DIVINE TOOLINGS", gst: 18, cancelled: true, lines: [{ desc: "Job work", qty: 9, rate: 900 }] });
await put("emps", "e1", { name: "Rahul", code: "T01", plant: "P1", dept: "Stores", pw: "4321", status: "Active", emerg: "Mom 98" });
await put("emps", "e2", { name: "Seema", code: "T02", plant: "P1", dept: "Stores", status: "Active" });
await put("att", "T01|2026-12", { eid: "e1", emp: "T01", m: "2026-12", d: { "09": { st: "A" } } });
await put("att", "T02|2026-12", { eid: "e2", emp: "T02", m: "2026-12", d: { "09": { st: "P", in: "08:01", out: "20:02" } } });
await put("tallyled", "e:" + "a".repeat(24), { co: "Zoom", name: "DIVINE TOOLINGS", kind: "cust", from: "2025-04-01", to: "2026-12-09", op: 1000, cl: 1500, n: 2, e: [["2026-11-01", "Z1", "Sales", 1180, "Sales", ""], ["2026-11-20", "R1", "Receipt", -680, "Kotak", "NEFT"]] });
const KEYS = { own: "o".repeat(32), soh: "s".repeat(32) };
await q("INSERT INTO sync_keys(key_hash,label,created_by,kind) VALUES($1,'Yusuf','YUSUF','claude'),($2,'Sohail','SOHAIL','claude')", [sha(KEYS.own), sha(KEYS.soh)]);

const rpc = async (k, method, params) => (await (await mcpHandler(q, new Request("https://erp.example/mcp/" + KEYS[k], { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }))).json()).result;
const tool = async (k, name, args = {}) => { const r = await rpc(k, "tools/call", { name, arguments: args }); return { err: !!r.isError, j: (() => { try { return JSON.parse(r.content[0].text); } catch { return r.content[0].text; } })() }; };

// only the owner's key sees and runs the do tools; another Admin's key stays read only
const names = async (k) => (await rpc(k, "tools/list", {})).tools.map((t) => t.name);
assert.ok((await names("own")).includes("prepare_po") && (await names("own")).includes("totals"));
assert.ok(!(await names("soh")).some((n) => /^prepare_|confirm_action|party_ledger|bank_details/.test(n)), "Sohail's key has no do tools");
let t = await tool("soh", "prepare_po", { supplier: "MUFADDAL", plant: "P2", lines: [{ desc: "a", qty: 1, rate: 1 }] }); assert.ok(t.err && /only the owner/i.test(t.j));
assert.match((await rpc("own", "initialize", { protocolVersion: "2025-06-18" })).instructions, /confirm_action only after the owner says yes/);

// PO: preview first, nothing saved; confirm saves a Draft with the next number of the plant, logged as YUSUF (via Claude)
t = await tool("own", "prepare_po", { supplier: "mufaddal", plant: "P2", date: "2026-12-09", ref: "ZT2420", lines: [{ desc: "Insulation sheet 474x274x8", item: "ITM-0017", qty: 2, rate: 1700 }] });
assert.equal(t.j.saved, false); assert.match(t.j.preview["PO No."], /^J\/2546\/26-27/); assert.equal(t.j.preview.total, "₹ 4,012"); assert.equal((await q("SELECT 1 FROM records WHERE coll='saved' AND id='J/2546/26-27'")).length, 0, "preview saves nothing");
const poA = t.j.action_id;
assert.equal((await tool("own", "prepare_po", { supplier: "TOOLS", plant: "P2", lines: [{ desc: "a", qty: 1, rate: 1 }] })).j.saved, false);
assert.match((await tool("own", "prepare_po", { supplier: "NOBODY", plant: "P2", lines: [{ desc: "a", qty: 1, rate: 1 }] })).j.problem, /No supplier matches/);
assert.match((await tool("own", "prepare_po", { supplier: "MUFADDAL", plant: "P2", lines: [{ desc: "a", qty: 0, rate: 1 }] })).j.problem, /quantity/);
t = await tool("own", "confirm_action", { action_id: poA }); assert.equal(t.j.saved, true); assert.equal(t.j.number, "J/2546/26-27");
let po = (await q("SELECT data, updated_by FROM records WHERE coll='saved' AND id='J/2546/26-27'"))[0];
assert.equal(po.data.status, "Draft"); assert.equal(po.data.lines[0].hsn, "39269099"); assert.equal(po.data.gstmode, "intra"); assert.equal(po.data.total, 4012); assert.match(po.data.deliv, /Pune/);
assert.equal(po.updated_by, "YUSUF (via Claude)"); assert.equal((await q("SELECT changed_by FROM record_history WHERE coll='saved' AND id='J/2546/26-27'"))[0].changed_by, "YUSUF (via Claude)");
assert.equal((await tool("own", "confirm_action", { action_id: poA })).j.already, true, "a second confirm does not save twice");
// another key cannot confirm the owner's action
assert.ok((await tool("soh", "confirm_action", { action_id: poA })).err);
// undo: removed while unchanged; refused once someone changed it
t = await tool("own", "undo_action", { action_id: poA }); assert.equal(t.j.undone, true); assert.equal((await q("SELECT deleted FROM records WHERE coll='saved' AND id='J/2546/26-27'"))[0].deleted, true);
t = await tool("own", "prepare_po", { supplier: "R A TOOLS", plant: "P2", date: "2026-12-09", lines: [{ desc: "Drill", qty: 1, rate: 100 }] });
assert.match(t.j.preview.gst, /IGST/); assert.match(t.j.preview["PO No."], /^J\/2546\//, "the removed last number is given again");
const po2 = t.j.action_id; assert.equal((await tool("own", "confirm_action", { action_id: po2 })).j.saved, true);
await put("saved", "J/2546/26-27", { ...(await q("SELECT data FROM records WHERE coll='saved' AND id='J/2546/26-27'"))[0].data, status: "Pending approval" }, "SHUBHAM");
assert.match((await tool("own", "undo_action", { action_id: po2 })).j.problem, /SHUBHAM changed it/);
// the data changed between preview and yes: nothing saved, a new preview comes back
t = await tool("own", "prepare_po", { supplier: "MUFADDAL", plant: "P2", lines: [{ desc: "Bolt", qty: 1, rate: 10 }] });
await put("suppliers", "MUFADDAL TRADERS", { name: "MUFADDAL TRADERS", code: "S0101", gstin: "27AAWFM4958M1Z6", state: "27", addr: "New address", terms: "30 Days" });
let c = await tool("own", "confirm_action", { action_id: t.j.action_id }); assert.equal(c.j.saved, false); assert.equal(c.j.changed, true); assert.equal(c.j.preview.terms, "30 Days");
await q("UPDATE claude_actions SET created_at=NOW()-interval '31 minutes' WHERE id=$1", [c.j.action_id]);
assert.match((await tool("own", "confirm_action", { action_id: c.j.action_id })).j.problem, /30 minutes/);

// invoice: a draft without a number
t = await tool("own", "prepare_invoice", { customer: "divine", plant: "P1", custPO: "DS", lines: [{ desc: "Job work: gun drilling", hsn: "998898", qty: 1, rate: 1810 }] });
assert.equal(t.j.preview.total_rounded, "₹ 2,136"); assert.match(t.j.preview.gst, /CGST \+ SGST 18%/);
c = await tool("own", "confirm_action", { action_id: t.j.action_id }); assert.equal(c.j.saved, true);
const cd = (await q("SELECT data FROM records WHERE coll='cdraft'"))[0].data; assert.equal(cd.status, "Open"); assert.equal(cd.cust, "DIVINE TOOLINGS"); assert.ok(!("no" in cd), "no invoice number");

// masters
assert.match((await tool("own", "prepare_master", { kind: "supplier", fields: { name: "Mufaddal  traders" } })).j.problem, /already a supplier/);
assert.match((await tool("own", "prepare_master", { kind: "supplier", fields: { name: "New Co", gstin: "27AAWFM4958M1Z6" } })).j.problem, /already on supplier MUFADDAL/);
assert.match((await tool("own", "prepare_master", { kind: "customer", fields: { name: "X", gstin: "12345" } })).j.problem, /does not look right/);
t = await tool("own", "prepare_master", { kind: "supplier", fields: { name: "Shree Pest Control", gstin: "27AGTPT5037D1Z0", phone: "9881297587" } });
assert.equal(t.j.preview.stname, "Maharashtra"); c = await tool("own", "confirm_action", { action_id: t.j.action_id }); assert.equal(c.j.saved, true);
assert.equal((await q("SELECT data FROM records WHERE coll='suppliers' AND id='SHREE PEST CONTROL'"))[0].data.pan, "AGTPT5037D");
t = await tool("own", "prepare_master", { kind: "item", fields: { name: "Ejector pin 6x200", unit: "nos", hsn: "84807100" } }); assert.equal(t.j.preview.code, "ITM-0018");

// rights: one plant only, stored the Users & rights way; never the owner's own; undo puts it back
assert.match((await tool("own", "prepare_rights", { user: "YUSUF", role: "Staff" })).j.problem, /owner's own/);
assert.match((await tool("own", "prepare_rights", { user: "ANUPMA", add: ["po.fly"] })).j.problem, /Unknown right/);
assert.ok((await tool("own", "list_rights", { user: "ANUPMA" })).j.user.P2.includes("grn.create"));
t = await tool("own", "prepare_rights", { user: "anupma", add: ["po.view"], plant: "P2" }); assert.match(t.j.preview["Jadhavwadi (P2)"], /adds po.view/); assert.equal(t.j.preview["Talawade (P1)"], "no change");
c = await tool("own", "confirm_action", { action_id: t.j.action_id }); assert.equal(c.j.saved, true);
let an = (await q("SELECT data FROM records WHERE coll='masters'"))[0].data.users.find((u) => u.name === "ANUPMA");
assert.ok(an.prights.P2.includes("po.view") && !an.prights.P1.includes("po.view") && an.rights.includes("po.view"));
assert.equal((await tool("own", "undo_action", { action_id: t.j.action_id })).j.undone, true);
an = (await q("SELECT data FROM records WHERE coll='masters'"))[0].data.users.find((u) => u.name === "ANUPMA"); assert.deepEqual(an, M.users[2]);
assert.equal((await tool("own", "claude_actions", {})).j.actions.length, 5);

// party ledger and bank details
t = await tool("own", "party_ledger", { party: "divine" }); assert.equal(t.j.entries, 2); assert.equal(t.j.closing, "₹ 1,500 Dr"); assert.equal(t.j.matches_tally_closing, true);
t = await tool("own", "bank_details", { plant: "P2" }); assert.match(t.j.text_to_paste, /KKBK0001774/); assert.match(t.j.text_to_paste, /27AMAPD1813A1Z0/);

// read fixes: MY ZT password and emergency contact never leave; totals; who is absent; partial status; masters
for (const k of ["own", "soh"]) { const g = JSON.stringify((await tool(k, "get_record", { coll: "emps", id: "e1" })).j); assert.ok(!g.includes("4321") && !g.includes('"pw"') && !g.includes("Mom"), "password leaked"); }
assert.ok(!JSON.stringify((await tool("soh", "list_employees", {})).j).includes("4321"));
t = await tool("soh", "totals", { coll: "invoices", from: "2026-12-01", to: "2026-12-31", group_by: "party" });
assert.equal(t.j.total.before_gst, 1000); assert.equal(t.j.total.with_gst, 1180); assert.equal(t.j.cancelled_left_out, 1); assert.equal(t.j.groups[0].group, "DIVINE TOOLINGS");
t = await tool("soh", "attendance_day", { date: "2026-12-09" }); assert.deepEqual(t.j.rows.map((x) => x.name), ["Rahul"]); assert.equal(t.j.counts.Present, 1);
t = await tool("soh", "search_records", { coll: "saved", status: "pending" }); assert.deepEqual(t.j.records.map((x) => x.id), ["J/2546/26-27"], "part of the status, any case");
t = await tool("soh", "search_records", { coll: "saved", status: "approved, pending approval" }); assert.equal(t.j.count, 2);
t = await tool("soh", "search_records", { coll: "emps", from: "2020-01-01" }); assert.equal(t.err, false);
assert.ok((await tool("soh", "search_records", { coll: "saved", date_field: "x'); drop" })).err, "date_field is a plain name only");
t = await tool("soh", "masters_view", { part: "projects", q: "teknic" }); assert.equal(t.j.count, 1);
assert.ok((await tool("soh", "masters_view", { part: "users" })).err);

await db.end();
console.log("claudedo: all ok");
