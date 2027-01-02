// Claude connector (MCP server) for ZT-ERP LITE: lets Claude read the ERP data as the owner's assistant.
// Claude adds it as a custom connector with the address https://<site>/mcp/<key>. The Admin makes and stops keys on
// Users & rights > Claude connector (only a hash is kept, in sync_keys with kind 'claude', like the Tally sync keys).
// Reads the ERP. Every key can read and send Telegram messages from the ERP's bot (send_telegram), which Claude does only after the owner approves the text.
// The owner's own key (netlify/claude-do.mjs) also gets the "do" tools: draft POs and invoices, masters additions, rights changes, party ledger, bank details,
// each shown as a preview and saved only after his yes. Salaries, advances, feedback, payout and photos are never sent.
// Passwords (MY ZT pw), PINs, keys, tokens, employee bank, ID and pay fields are removed before anything leaves the server.
import { createHash } from "node:crypto";
import { DO_TOOLS, DO_NAMES, callDo, doWho } from "./claude-do.mjs";
import { waService, PERSON_COLS } from "./wasend.mjs";
import { TEMPLATES as WA_TPL, TOPICS as WA_TOPICS, windowOpen, showPhone, waReady, waMissing } from "./whatsapp.mjs";

export const MCP_KIND = "claude";
const PROTOCOLS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const sha = (t) => createHash("sha256").update(t).digest("hex");

// collections Claude may read (the ERP's shared data less the private and image ones)
export const MCP_COLLS = {
  reqs: "Purchase requests", saved: "Purchase orders", grns: "GRNs (material inward)", pays: "Supplier payments", rgps: "Returnable gate passes",
  slips: "Stock issue slips", deletedPOs: "Deleted POs", suppliers: "Suppliers", rates: "Item rates", bins: "Store bins", costing: "Costing",
  items: "Items and services", customers: "Customers", deals: "RFQs and quotations", fups: "Sales follow-ups", sorders: "Sales orders",
  dchallans: "Delivery challans", invoices: "Tax invoices", jobs: "Jobs / projects", dnotes: "Debit notes", cnotes: "Credit notes",
  obills: "Old bills", bank: "Bank entries", jwins: "Job work inward", cash: "Cash book", emps: "Employees", macs: "Machines",
  mreqs: "Maintenance requests", pms: "Preventive maintenance", capa: "QC / CAPA", att: "Attendance", leaves: "Leave applications",
  hols: "Holidays", kz: "Kaizens", ntc: "Notices", pcr: "Petty cash requests", plog: "Production log", plans: "Production plans",
  tally: "Tally copy (read only, from the accounts PC): t=l party ledger with due = outstanding balance (kind cust/sup); t=b unpaid bill (bill, date, dueOn, due); t=v receipt/payment voucher (type rcpt/pay, amt); t=a ledger balances; co = Tally company",
};
// never leaves the server, whatever the collection
// pw / pwd = the MY ZT password on employee records (found 2026-12-09); also any key, token, OTP or PIN, wherever it sits
const DROP_KEY = /pass|^pwd?$|_pwd?$|hash|token|secret|otp|apikey|api_key|private|^key$|(^|_)(pin|mpin|sig|sign|signature|photo|img|image|logo|qr)$/i;
// extra fields removed from employee records
const EMP_DROP = /bank|acc(ount)?no|^acc$|ifsc|aadh?a?ar|^pan$|pan(no|num)|uan|esic|pf(no)?$|salary|basic|ctc|gross|wage|rate|hra|allow|deduct|advance|loan|dob|birth|blood|religion|caste|nominee|emergency|address|addr|^pin$|pincode|emerg|^otm(wo|hol)?$|^ot(rate|r)?$|^father|^spouse/i;
const MAX_STR = 1500;

export function clean(v, coll, depth = 0) {
  if (v == null || typeof v === "number" || typeof v === "boolean") return v;
  if (typeof v === "string") { if (/^data:[a-z]+\/[\w.+-]+;base64,/i.test(v)) return "[file]"; return v.length > MAX_STR ? v.slice(0, MAX_STR) + "…" : v; }
  if (depth > 6) return "…";
  if (Array.isArray(v)) return v.slice(0, 200).map((x) => clean(x, coll, depth + 1));
  if (typeof v === "object") {
    const o = {};
    for (const [k, x] of Object.entries(v)) {
      if (DROP_KEY.test(k)) continue;
      if (coll === "emps" && EMP_DROP.test(k)) continue;
      o[k] = clean(x, coll, depth + 1);
    }
    return o;
  }
  return String(v);
}

const txt = (o) => ({ content: [{ type: "text", text: typeof o === "string" ? o : JSON.stringify(o) }] });
const S = (d) => ({ type: "string", description: d });
const I = (d) => ({ type: "integer", description: d });
const COLL_ENUM = Object.keys(MCP_COLLS);

// date of a record for from/to: its own "date", else the field each kind of record uses (leaves from, jobs start, plans at...)
const DATE_F = { leaves: "from", jobs: "start", plans: "at", kz: "at", emps: "doj", att: "m", capa: "at", mreqs: "at", pcr: "at", ntc: "at", macs: "at", plog: "d" };
function dateExpr(coll, field) {
  if (field != null && field !== "") { if (!/^[A-Za-z][A-Za-z0-9_]{0,30}$/.test(String(field))) throw new Error("date_field must be a field name, e.g. due"); return `left(data->>'${field}',10)`; }
  return `left(COALESCE(NULLIF(data->>'date',''), ${DATE_F[coll] ? `NULLIF(data->>'${DATE_F[coll]}',''), ` : ""}NULLIF(data->>'createdAt',''), NULLIF(data->>'at','')),10)`;
}
// status: any part, case-insensitive, several separated by commas
function statusWhere(st, p, where) {
  const L = String(st || "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 8); if (!L.length) return;
  where.push("(" + L.map((x) => { p.push("%" + x.replace(/[%_\\]/g, "") + "%"); return `COALESCE(data->>'status','') ILIKE $${p.length}`; }).join(" OR ") + ")");
}

// totals of money documents: before GST = qty x rate less discount, GST at the line's % (or the document's), grouped as asked
const TOTAL_COLLS = { invoices: "Tax invoices", saved: "Purchase orders", sorders: "Sales orders", dchallans: "Sales challans", cnotes: "Credit notes", dnotes: "Debit notes", grns: "GRNs", deals: "Quotations" };
const PARTY = (d) => d.cust || d.sup || d.supplier || d.party || d.customer || "";
function docMoney(coll, d) {
  const L = Array.isArray(d.lines) ? d.lines : [];
  let base = 0, gst = 0;
  for (const l of L) { const q = +(l.qty ?? l.recv ?? l.rqty) || 0, a = q * (+l.rate || 0) * (1 - (+l.dis || 0) / 100), t = l.tax === "" || l.tax == null ? +d.gst || 0 : +l.tax; base += a; gst += a * t / 100; }
  if (!L.length || !base) { const v = +(d.value ?? d.total ?? d.grand ?? d.amt ?? 0) || 0; if (v) return { base: v, gst: 0, withGst: v, fromTotal: true }; }
  return { base, gst, withGst: base + gst };
}
const MASTER_PARTS = { plants: "Plants", depts: "Departments and HODs", projects: "Projects / Job Nos.", ptypes: "Purchase types", jwprocs: "Outside job work processes", jwRates: "Job work rates",
  gdRates: "Gun drilling rates", budSplit: "Project budget split", fmtCfg: "Printed document wording (Format settings)", salesCfg: "Invoice settings (prefix, bank, terms)", machines: "Machines list in masters", hods: "HODs" };
export const TOOLS = [
  { name: "erp_overview", description: "Start here. What is in ZT-ERP LITE (Zoom Technologies): plants, number of records in each collection, and counts by status for purchase requests, POs, sales orders and invoices. Plant P1 = Talawade, P2 = Jadhavwadi.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "list_users", description: "ERP users from Users & rights: name, job (role), department, plant, plants they see, email. Also departments with their HOD.",
    inputSchema: { type: "object", properties: { plant: S("Optional plant code, P1 (Talawade) or P2 (Jadhavwadi)") }, additionalProperties: false } },
  { name: "list_employees", description: "Employees from the HR employee master (name, code, department, designation, plant, mobile, email, status). Bank, ID and pay details are never included.",
    inputSchema: { type: "object", properties: { plant: S("Optional plant code P1 / P2"), q: S("Optional text to search (name, code, department, mobile)"), limit: I("Max rows, default 200") }, additionalProperties: false } },
  { name: "search_records", description: "Search any ERP collection. Text search looks inside the whole record (party name, number, item, job, status...). Newest first. Use describe_collection to see the fields of a collection.",
    inputSchema: { type: "object", required: ["coll"], properties: {
      coll: { type: "string", enum: COLL_ENUM, description: "Collection: " + COLL_ENUM.map((k) => `${k} = ${MCP_COLLS[k]}`).join("; ") },
      q: S("Optional text to find anywhere in the record (case-insensitive)"), plant: S("Optional plant code P1 / P2"),
      status: S("Optional status, any part of it, case-insensitive; several separated by commas, e.g. 'pending' finds 'Pending approval', 'Approved, Closed'"),
      from: S("Optional date YYYY-MM-DD: records dated on or after"), to: S("Optional date YYYY-MM-DD: records dated on or before"),
      date_field: S("Optional field the from/to dates apply to, e.g. due, needBy, start, approvedAt. Default: the record's own date (date; leaves from; jobs start; plans / kaizens at; employees doj; attendance month)"),
      limit: I("Max records, default 25, at most 100"), full: { type: "boolean", description: "Send the whole record (default: a short summary per record)" } }, additionalProperties: false } },
  { name: "get_record", description: "One full ERP record by collection and id (from search_records).",
    inputSchema: { type: "object", required: ["coll", "id"], properties: { coll: { type: "string", enum: COLL_ENUM }, id: S("Record id") }, additionalProperties: false } },
  { name: "telegram_people", description: "Who can get Telegram messages from the bot: ERP users who linked Telegram (send to them by ERP user name), other people who tapped Start on the bot (by id; label and shared phone shown so you can match them to employees), and Telegram groups the bot is in (by id).",
    inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "send_telegram", description: "Send a Telegram message from the ERP's bot to one person or group (a task, reminder or note from the owner). ONLY call this after the owner has seen and approved the exact text in the chat. The message is headed 'From Yusuf (ZT Office)'.",
    inputSchema: { type: "object", required: ["to", "text"], properties: { to: S("ERP user name (e.g. SIDDHU) or an id from telegram_people"), text: S("The message, plain text (no HTML). Keep it short and clear: task, deadline, plant.") }, additionalProperties: false } },
  { name: "telegram_inbox", description: "Replies people sent to the bot (e.g. 'done', 'need one more day'), newest first, with who sent them.",
    inputSchema: { type: "object", properties: { since: S("Optional date-time or date (YYYY-MM-DD), Indian time"), limit: I("Max messages, default 30") }, additionalProperties: false } },
  { name: "label_contact", description: "Give a name to a Telegram contact from telegram_people (e.g. 'Siddaling Giraniwaddar - Stores P1') so messages and replies show who it is.",
    inputSchema: { type: "object", required: ["id", "label"], properties: { id: S("Contact id from telegram_people"), label: S("Name to show") }, additionalProperties: false } },
  { name: "whatsapp_people", description: "Who can get WhatsApp messages from Zoom Technologies' WhatsApp number: staff and customer contacts with what they agreed to (work / orders / invoices / payments), who replied STOP, and whether free text is open (they wrote in the last 24 hours). Anyone not listed, or not agreed, stays on mail. Also says if WhatsApp is switched on.",
    inputSchema: { type: "object", properties: { kind: { type: "string", enum: ["staff", "customer", "all"], description: "Default all" }, q: S("Optional part of a name, customer or number") }, additionalProperties: false } },
  { name: "whatsapp_inbox", description: "WhatsApp replies and button presses (Done, Need more time, Already paid...), newest first, with the message each one answers.",
    inputSchema: { type: "object", properties: { since: S("Optional date-time or date (YYYY-MM-DD), Indian time"), limit: I("Max messages, default 30") }, additionalProperties: false } },
  { name: "whatsapp_log", description: "WhatsApp messages sent, with Meta's status (sent, delivered, read, failed and why), newest first. Also lists customer messages prepared from new sales orders / invoices that wait for the owner's yes (status draft).",
    inputSchema: { type: "object", properties: { to: S("Optional person id, name or number"), status: { type: "string", enum: ["draft", "sent", "delivered", "read", "failed", "all"], description: "Default all" }, limit: I("Max messages, default 30") }, additionalProperties: false } },
  { name: "totals", description: "Money totals in one call (e.g. sales this month, POs by supplier, quotations won): before GST, GST and with GST, with the count, grouped by party, month, plant or status. Cancelled invoices are left out. Amounts are worked out from the lines (qty x rate less discount, GST % of the line or the document).",
    inputSchema: { type: "object", required: ["coll"], additionalProperties: false, properties: { coll: { type: "string", enum: Object.keys(TOTAL_COLLS), description: Object.entries(TOTAL_COLLS).map(([k, v]) => k + " = " + v).join("; ") },
      from: S("Optional date YYYY-MM-DD (on or after)"), to: S("Optional date YYYY-MM-DD (on or before)"), plant: S("Optional P1 / P2"), status: S("Optional status, any part, several with commas"), q: S("Optional text to find in the record (party, item, project...)"),
      group_by: { type: "string", enum: ["none", "party", "month", "plant", "status"], description: "Default none" }, top: I("With group_by: max groups, default 30") } } },
  { name: "attendance_day", description: "Who was present, absent, on leave or off on one day, with names, department and plant, from the attendance marks and approved leaves. Marks are as entered or punched; the ERP attendance page applies the shift rules on top.",
    inputSchema: { type: "object", required: ["date"], additionalProperties: false, properties: { date: S("Date YYYY-MM-DD"), plant: S("Optional P1 / P2"), dept: S("Optional department (part of the name)"), show: { type: "string", enum: ["absent", "all"], description: "Default absent: absent, no mark and on leave only" } } } },
  { name: "masters_view", description: "Read-only settings from Masters: plants (addresses, number prefixes), departments with HODs, projects (Job Nos.), purchase types, outside job work processes and rates, gun drilling rates, budget split, document format wording. Users are in list_users; suppliers, customers and items are collections.",
    inputSchema: { type: "object", required: ["part"], additionalProperties: false, properties: { part: { type: "string", enum: Object.keys(MASTER_PARTS), description: Object.entries(MASTER_PARTS).map(([k, v]) => k + " = " + v).join("; ") }, q: S("Optional text to filter rows (projects, rates)") } } },
  { name: "describe_collection", description: "The fields used in a collection (from its newest records), with an example value for each, so you know what to search for.",
    inputSchema: { type: "object", required: ["coll"], properties: { coll: { type: "string", enum: COLL_ENUM } }, additionalProperties: false } },
];

// WhatsApp sending: only the owner's own key, and only after the owner has approved the exact message and who gets it
const WA_FMT = { type: "string", enum: Object.keys(WA_TPL), description: Object.entries(WA_TPL).map(([k, t]) => `${k} (${t.kind}, ${t.n} values: e.g. ${t.sample.join("; ")})`).join(" | ") };
export const WA_SEND_TOOLS = [
  { name: "send_whatsapp", description: "Send one WhatsApp message to one person from whatsapp_people. ONLY call this after the owner has seen and approved the exact message and who gets it. Use an approved format with its values, or free text only if they wrote in the last 24 hours. Refused (with the reason) for anyone who has not agreed to that kind of update, replied STOP, or outside 10 AM-6 PM Mon-Sat for customers. The signature comes from the format: add no 'From' line.",
    inputSchema: { type: "object", required: ["to"], properties: { to: S("Person id (best), name or number from whatsapp_people"), format: WA_FMT, values: { type: "array", items: { type: "string" }, description: "The format's values in order ({{1}}, {{2}}...), one line each" }, text: S("Free text instead of a format (only within 24 h of their last message)") }, additionalProperties: false } },
  { name: "send_whatsapp_team", description: "Send the same WhatsApp message as a separate copy to each person of one department (staff formats or free text). The first value ({{1}}) is replaced by each person's own name. Returns a result for each person, including who was left out and why. ONLY after the owner has approved the exact message and the department.",
    inputSchema: { type: "object", required: ["dept"], properties: { dept: S("Department name as in the ERP (e.g. VMC, Design)"), plant: S("Optional P1 / P2"), format: WA_FMT, values: { type: "array", items: { type: "string" } }, text: S("Free text instead of a format") }, additionalProperties: false } },
];
const WA_SEND_NAMES = new Set(WA_SEND_TOOLS.map((t) => t.name));
const waMsg = (a) => (a.format ? { tpl: String(a.format), vals: (Array.isArray(a.values) ? a.values : []).map(String) } : { text: String(a.text || "") });

const SUMMARY_KEYS = ["t", "co", "ledger", "bill", "dueOn", "type", "vtype", "group", "op", "cl", "no", "num", "date", "plant", "status", "sup", "supplier", "party", "cust", "customer", "name", "code", "by", "dept", "job", "ref", "poNo", "reqNo", "total", "grand", "amount", "amt", "due", "dueDate", "remark", "title", "what", "kind", "role", "mobile", "phone", "email"];
function summary(coll, id, d) {
  const o = { id };
  for (const k of SUMMARY_KEYS) if (d && d[k] != null && d[k] !== "") o[k] = d[k];
  if (d && Array.isArray(d.lines)) { o.lines = d.lines.length; o.items = d.lines.slice(0, 5).map((l) => [l.desc || l.name || l.item || "", l.qty ?? "", l.unit || ""].filter((x) => x !== "").join(" ")); }
  return clean(o, coll);
}

async function masters(q) { const r = await q("SELECT data FROM records WHERE coll='masters' AND id='_' AND NOT deleted"); return (r[0] && r[0].data) || {}; }

const escH = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export async function callTool(q, name, a = {}, ctx = {}) {
  const coll = a.coll;
  if (coll != null && !MCP_COLLS[coll]) throw new Error("Unknown or private collection: " + coll);
  if (name === "erp_overview") {
    const m = await masters(q);
    const counts = await q("SELECT coll, COUNT(*)::int AS n FROM records WHERE NOT deleted AND coll = ANY($1) GROUP BY coll ORDER BY coll", [COLL_ENUM]);
    const st = await q("SELECT coll, COALESCE(data->>'status','(none)') AS status, COALESCE(data->>'plant','') AS plant, COUNT(*)::int AS n FROM records WHERE NOT deleted AND coll IN ('reqs','saved','sorders','invoices','dchallans','mreqs','leaves','pcr') GROUP BY 1,2,3 ORDER BY 1,2,3");
    return { company: "Zoom Technologies", plants: m.plants || [{ code: "P1", name: "Talawade" }, { code: "P2", name: "Jadhavwadi" }],
      collections: Object.fromEntries(counts.map((r) => [r.coll, { what: MCP_COLLS[r.coll], records: r.n }])), by_status: st, users: (m.users || []).length };
  }
  if (name === "list_users") {
    const m = await masters(q); let u = (m.users || []).filter(Boolean);
    if (a.plant) u = u.filter((x) => !x.plant || x.plant === a.plant);
    return { users: u.map((x) => clean({ name: x.name, role: x.role, dept: x.dept, plant: x.plant, plants: x.plants, email: x.email, mobile: x.mobile || x.phone }, "users")),
      depts: (m.depts || []).map((d) => ({ name: d.name, hod: d.hod })) };
  }
  if (name === "list_employees") {
    const lim = Math.min(Math.max(Number(a.limit) || 200, 1), 500);
    const where = ["coll='emps'", "NOT deleted"], p = [];
    if (a.plant) { p.push(a.plant); where.push(`COALESCE(data->>'plant','') IN ($${p.length}, '')`); }
    if (a.q) { p.push("%" + String(a.q) + "%"); where.push(`data::text ILIKE $${p.length}`); }
    p.push(lim);
    const r = await q(`SELECT id, data FROM records WHERE ${where.join(" AND ")} ORDER BY data->>'name' LIMIT $${p.length}`, p);
    return { count: r.length, employees: r.map((x) => ({ id: x.id, ...clean(x.data, "emps") })) };
  }
  if (name === "search_records") {
    const lim = Math.min(Math.max(Number(a.limit) || 25, 1), 100);
    const where = ["coll=$1", "NOT deleted"], p = [coll];
    if (a.q) { p.push("%" + String(a.q) + "%"); where.push(`data::text ILIKE $${p.length}`); }
    if (a.plant) { p.push(a.plant); where.push(`data->>'plant' = $${p.length}`); }
    statusWhere(a.status, p, where);
    const df = dateExpr(coll, a.date_field);
    if (a.from) { p.push(String(a.from)); where.push(`${df} >= $${p.length}`); }
    if (a.to) { p.push(String(a.to)); where.push(`${df} <= $${p.length}`); }
    p.push(lim);
    const r = await q(`SELECT id, data FROM records WHERE ${where.join(" AND ")} ORDER BY COALESCE(${df},'') DESC, rev DESC LIMIT $${p.length}`, p);
    return { coll, what: MCP_COLLS[coll], count: r.length, more: r.length === lim, records: r.map((x) => (a.full ? { id: x.id, ...clean(x.data, coll) } : summary(coll, x.id, x.data))) };
  }
  if (name === "get_record") {
    const r = await q("SELECT id, data, updated_at, updated_by FROM records WHERE coll=$1 AND id=$2 AND NOT deleted", [coll, String(a.id)]);
    if (!r[0]) return { found: false };
    return { found: true, coll, id: r[0].id, updated_at: r[0].updated_at, updated_by: r[0].updated_by, data: clean(r[0].data, coll) };
  }
  if (name === "telegram_people") {
    const links = await q("SELECT name, tg_name, linked_at FROM tg_links ORDER BY name");
    const contacts = await q("SELECT chat_id, tg_name, phone, label, last_at FROM tg_contacts WHERE chat_id NOT IN (SELECT chat_id FROM tg_links) ORDER BY last_at DESC LIMIT 300");
    const groups = await q("SELECT chat_id, title FROM tg_groups WHERE active ORDER BY title");
    return { erp_users: links.map((x) => ({ to: x.name, telegram: x.tg_name })), contacts: contacts.map((x) => ({ to: x.chat_id, label: x.label || "", telegram: x.tg_name, phone: x.phone || "" })), groups: groups.map((x) => ({ to: x.chat_id, title: x.title })),
      note: "A person who is not listed has not tapped Start on the bot yet: ask them to open the bot in Telegram and tap Start." };
  }
  if (name === "send_telegram") {
    const to = String(a.to || "").trim(), text = String(a.text || "").trim();
    if (!to || !text) throw new Error("Say who to send to and the message");
    let chat = "", who = to;
    const l = (await q("SELECT name, chat_id FROM tg_links WHERE lower(name)=lower($1)", [to]))[0];
    if (l) { chat = l.chat_id; who = l.name; }
    else { const c = (await q("SELECT chat_id, coalesce(nullif(label,''), tg_name) AS n FROM tg_contacts WHERE chat_id=$1 UNION ALL SELECT chat_id, title FROM tg_groups WHERE chat_id=$1 AND active", [to]))[0]; if (c) { chat = c.chat_id; who = c.n; } }
    if (!chat) return { sent: false, reason: "Not on Telegram with the bot yet (no ERP link and no Start). Ask them to open the bot in Telegram and tap Start, then use telegram_people." };
    if (!ctx.send) throw new Error("Telegram sending is not available");
    const ok = await ctx.send(chat, "📋 <b>From Yusuf (ZT Office)</b>\n\n" + escH(text.slice(0, 3500)) + "\n\n<i>Reply here when done.</i>");
    return { sent: !!ok, to: who, reason: ok ? "" : "Telegram refused (the person may have blocked the bot, or Telegram is switched off)" };
  }
  if (name === "telegram_inbox") {
    const lim = Math.min(Math.max(Number(a.limit) || 30, 1), 200); const p = [lim]; let w = "";
    if (a.since) { p.push(String(a.since)); w = "WHERE at >= ($2::timestamp AT TIME ZONE 'Asia/Kolkata')"; }
    const r = await q(`SELECT at, chat_id, from_name, text FROM tg_inbox ${w} ORDER BY at DESC LIMIT $1`, p);
    return { count: r.length, messages: r.map((x) => ({ at: x.at, from: x.from_name, id: x.chat_id, text: x.text })) };
  }
  if (name === "label_contact") {
    const r = await q("UPDATE tg_contacts SET label=$2 WHERE chat_id=$1 RETURNING chat_id", [String(a.id), String(a.label || "").slice(0, 120)]);
    return { ok: !!r[0] };
  }
  if (name === "whatsapp_people") {
    const p = []; let w = "TRUE"; if (a.kind === "staff" || a.kind === "customer") { p.push(a.kind); w += ` AND kind=$${p.length}`; }
    if (a.q) { p.push("%" + String(a.q).replace(/[%_\\]/g, "") + "%"); w += ` AND (name ILIKE $${p.length} OR coalesce(ref,'') ILIKE $${p.length} OR phone LIKE $${p.length})`; }
    const r = await q(`SELECT ${PERSON_COLS} FROM wa_people WHERE ${w} ORDER BY kind DESC, name LIMIT 500`, p), now = Date.now();
    return { switched_on: waReady(), missing_settings: waReady() ? undefined : waMissing(),
      people: r.map((x) => ({ id: Number(x.id), name: x.name, kind: x.kind, of: x.ref || "", phone: showPhone(x.phone), agreed_to: (x.topics || []).map((k) => WA_TOPICS[k] || k), agreed_on: x.agreed_on, how: x.agreed_how || "",
        can_message: !!x.agreed_on && !x.stopped_at && (x.topics || []).length > 0, stopped: x.stopped_at || undefined, free_text_open: windowOpen(x.last_in, now), last_message_from_them: x.last_in || undefined, channel: x.kind === "staff" ? { wa: "WhatsApp", tg: "Telegram", both: "Both" }[x.chan] : undefined })),
      note: "Anyone not listed, not agreed or stopped stays on mail: do not message them on WhatsApp." };
  }
  if (name === "whatsapp_inbox") {
    const lim = Math.min(Math.max(Number(a.limit) || 30, 1), 200); const p = [lim]; let w = "";
    if (a.since) { p.push(String(a.since)); w = "WHERE i.at >= ($2::timestamp AT TIME ZONE 'Asia/Kolkata')"; }
    const r = await q(`SELECT i.at, i.phone, coalesce(pp.name, i.name, '') AS name, pp.id AS pid, i.text, i.button, l.text AS answers FROM wa_inbox i LEFT JOIN wa_people pp ON pp.phone=i.phone LEFT JOIN wa_log l ON l.msg_id=i.ctx AND i.ctx<>'' ${w} ORDER BY i.at DESC LIMIT $1`, p);
    return { count: r.length, messages: r.map((x) => ({ at: x.at, from: x.name, person_id: x.pid == null ? undefined : Number(x.pid), phone: showPhone(x.phone), text: x.text || undefined, button: x.button || undefined, answers: x.answers ? String(x.answers).slice(0, 300) : undefined })) };
  }
  if (name === "whatsapp_log") {
    const lim = Math.min(Math.max(Number(a.limit) || 30, 1), 200); const p = [lim]; const w = [];
    if (a.status && a.status !== "all") { p.push(String(a.status)); w.push(`l.status=$${p.length}`); }
    if (a.to) { const s0 = String(a.to).trim(); p.push(s0); w.push(/^\d{1,9}$/.test(s0) ? `l.person_id=$${p.length}::bigint` : `(pp.name ILIKE $${p.length} OR l.phone LIKE '%'||right(regexp_replace($${p.length},'[^0-9]','','g'),10))`); }
    const r = await q(`SELECT l.id, l.at, l.phone, coalesce(pp.name,'') AS name, l.tpl, l.text, l.by_name, l.status, l.status_at, l.error FROM wa_log l LEFT JOIN wa_people pp ON pp.id=l.person_id ${w.length ? "WHERE " + w.join(" AND ") : ""} ORDER BY l.at DESC LIMIT $1`, p);
    return { count: r.length, messages: r.map((x) => ({ id: Number(x.id), at: x.at, to: x.name, phone: showPhone(x.phone), format: x.tpl || "free text", text: String(x.text || "").slice(0, 600), by: x.by_name || "", status: x.status, status_at: x.status_at || undefined, error: x.error || undefined })),
      note: "status draft = prepared from a new sales order / invoice, waiting for the owner's yes in ZT-ERP > Users & rights > WhatsApp." };
  }
  if (WA_SEND_NAMES.has(name)) {
    if (!ctx.doer) throw new Error("Only the owner's own Claude key can send WhatsApp messages");
    const W = ctx.wa || waService(q), by = "Claude (" + (typeof ctx.doer === "string" ? ctx.doer : "owner") + ")";
    if (name === "send_whatsapp") { if (!a.format && !a.text) throw new Error("Give a format with its values, or text"); return await W.send(a.to, waMsg(a), by); }
    const d = String(a.dept || "").trim().toLowerCase(); if (!d) throw new Error("Say which department");
    const m = await masters(q);
    const members = [...(m.users || []).filter((u) => u && String(u.dept || "").trim().toLowerCase() === d && (!a.plant || !u.plant || u.plant === a.plant)).map((u) => ({ name: u.name, code: u.name, mobile: u.mobile || u.phone })),
      ...(await q("SELECT data FROM records WHERE coll='emps' AND NOT deleted AND lower(trim(coalesce(data->>'dept','')))=$1 AND coalesce(data->>'status','Active')<>'Left'", [d])).map((x) => x.data).filter((e) => !a.plant || (e.plant || "P1") === a.plant).map((e) => ({ name: e.name, code: e.code, mobile: e.mobile }))];
    if (!members.length) return { sent: 0, why: "Nobody found in department " + a.dept };
    return await W.team(members, waMsg(a), by);
  }
  if (name === "totals") {
    if (!TOTAL_COLLS[coll]) throw new Error("totals works on: " + Object.keys(TOTAL_COLLS).join(", "));
    const where = ["coll=$1", "NOT deleted"], p = [coll], df = dateExpr(coll);
    if (a.q) { p.push("%" + String(a.q) + "%"); where.push(`data::text ILIKE $${p.length}`); }
    if (a.plant) { p.push(a.plant); where.push(`COALESCE(data->>'plant','P1') = $${p.length}`); }
    statusWhere(a.status, p, where);
    if (a.from) { p.push(String(a.from)); where.push(`${df} >= $${p.length}`); }
    if (a.to) { p.push(String(a.to)); where.push(`${df} <= $${p.length}`); }
    const r = await q(`SELECT data, ${df} AS d FROM records WHERE ${where.join(" AND ")} LIMIT 50000`, p);
    const by = a.group_by && a.group_by !== "none" ? a.group_by : "", G = new Map(); let left = 0;
    const R = (n) => Math.round(n * 100) / 100;
    for (const x of r) { const d = x.data || {}; if (coll === "invoices" && d.cancelled) { left++; continue; }
      const m = docMoney(coll, d), g = by === "party" ? PARTY(d) || "(none)" : by === "month" ? String(x.d || "").slice(0, 7) || "(no date)" : by === "plant" ? d.plant || "P1" : by === "status" ? d.status || d.stage || "(none)" : "all";
      const o = G.get(g) || { group: g, count: 0, before_gst: 0, gst: 0, with_gst: 0 }; o.count++; o.before_gst += m.base; o.gst += m.gst; o.with_gst += m.withGst; G.set(g, o); }
    let rows = [...G.values()].map((o) => ({ ...o, before_gst: R(o.before_gst), gst: R(o.gst), with_gst: R(o.with_gst) }));
    rows.sort((x, y) => (by === "month" ? x.group.localeCompare(y.group) : y.with_gst - x.with_gst));
    const tot = rows.reduce((s, o) => ({ count: s.count + o.count, before_gst: R(s.before_gst + o.before_gst), gst: R(s.gst + o.gst), with_gst: R(s.with_gst + o.with_gst) }), { count: 0, before_gst: 0, gst: 0, with_gst: 0 });
    const top = Math.min(Math.max(Number(a.top) || 30, 1), 500);
    return { coll, what: TOTAL_COLLS[coll], total: tot, ...(by ? { groups: rows.slice(0, top), more_groups: Math.max(0, rows.length - top) } : {}), cancelled_left_out: left || undefined,
      note: coll === "cnotes" ? "Credit notes reduce sales." : coll === "invoices" ? "Credit notes are not taken off; use totals on cnotes for them." : undefined };
  }
  if (name === "attendance_day") {
    const dt = String(a.date || ""); if (!/^\d{4}-\d{2}-\d{2}$/.test(dt)) throw new Error("date as YYYY-MM-DD");
    const emps = (await q("SELECT id, data FROM records WHERE coll='emps' AND NOT deleted")).map((x) => ({ id: x.id, ...x.data }))
      .filter((e) => (e.status || "Active") !== "Left" && (!e.doj || e.doj <= dt) && (!a.plant || (e.plant || "P1") === a.plant) && (!a.dept || String(e.dept || "").toLowerCase().includes(String(a.dept).toLowerCase())));
    const att = new Map((await q("SELECT data FROM records WHERE coll='att' AND NOT deleted AND data->>'m'=$1", [dt.slice(0, 7)])).map((x) => [String(x.data.eid || x.data.emp), x.data]));
    const lv = await q("SELECT data FROM records WHERE coll='leaves' AND NOT deleted AND data->>'from'<=$1 AND COALESCE(NULLIF(data->>'to',''),data->>'from')>=$1 AND COALESCE(data->>'kind','')<>'short'", [dt]);
    const lvOf = new Map(lv.map((x) => [String(x.data.eid), x.data]));
    const day = dt.slice(8, 10), WORD = { P: "Present", A: "Absent", HD: "Half day", L: "Leave", LWP: "Leave without pay", WO: "Weekly off", H: "Holiday", CL: "Casual leave", SL: "Sick leave", EL: "Earned leave", CO: "Comp off" };
    const rows = emps.map((e) => { const r = att.get(String(e.id)) || att.get(String(e.code)); const x = r && r.d && r.d[day]; const l = lvOf.get(String(e.id));
      /* missed punch (owner 2026-12-27, as HRC.month): only an in or only an out punch on a finished day = Absent. Without the shifts here,
         a day counts as finished from the day before yesterday (IST); HR's hand entry stays */
      const done = dt >= "2026-12-01" && dt <= new Date(Date.now() + 5.5 * 36e5 - 2 * 864e5).toISOString().slice(0, 10);
      const miss = done && x && (x.src === "import" || x.src === "bio") && ["P", "HD", "A", ""].includes(x.st || "") && !x.in !== !x.out ? (x.in ? "out" : "in") : "", st = miss ? "A" : x && x.st ? x.st : "";
      return { name: e.name, code: e.code || "", dept: e.dept || "", plant: e.plant || "", mark: st ? (WORD[st] || st) + (miss ? ` (missed ${miss} punch)` : "") : "No mark", in: (x && x.in) || "", out: (x && x.out) || "",
        leave: l ? `${l.type || "L"} ${l.status || ""}${l.days ? " (" + l.days + " d)" : ""}`.trim() : "" }; });
    const cnt = {}; rows.forEach((x) => { cnt[x.mark] = (cnt[x.mark] || 0) + 1; });
    const show = a.show === "all" ? rows : rows.filter((x) => ["Absent", "No mark", "Leave without pay"].includes(x.mark) || /^Absent /.test(x.mark) || x.leave || /leave/i.test(x.mark));
    return { date: dt, employees: rows.length, counts: cnt, rows: show.sort((x, y) => (x.plant + x.dept + x.name).localeCompare(y.plant + y.dept + y.name)),
      note: "'No mark' = nothing entered or punched yet for that day. Leave column = a leave application covering the day (any status)." };
  }
  if (name === "masters_view") {
    const part = String(a.part || ""); if (!MASTER_PARTS[part]) throw new Error("part must be one of: " + Object.keys(MASTER_PARTS).join(", "));
    const m = await masters(q); let v = m[part];
    if (part === "salesCfg") v = { ...(v || {}) };
    if (Array.isArray(v) && a.q) { const t = String(a.q).toLowerCase(); v = v.filter((x) => JSON.stringify(x).toLowerCase().includes(t)); }
    const n = Array.isArray(v) ? v.length : undefined;
    return { part, what: MASTER_PARTS[part], count: n, data: clean(Array.isArray(v) ? v.slice(0, 500) : v ?? null, "masters"), more: n > 500 ? n - 500 : undefined };
  }
  if (name === "describe_collection") {
    const r = await q("SELECT data FROM records WHERE coll=$1 AND NOT deleted ORDER BY rev DESC LIMIT 30", [coll]);
    const f = {};
    for (const x of r) for (const [k, v] of Object.entries(clean(x.data, coll) || {})) if (!(k in f) && v !== "" && v != null) f[k] = Array.isArray(v) ? `[${v.length} rows] ` + JSON.stringify(v[0] ?? "").slice(0, 200) : JSON.stringify(v).slice(0, 120);
    return { coll, what: MCP_COLLS[coll], sampled: r.length, fields: f };
  }
  throw new Error("Unknown tool: " + name);
}

const rpcOk = (id, result) => ({ jsonrpc: "2.0", id, result });
const rpcErr = (id, code, message) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

export async function handleRpc(q, msg, ctx = {}) {
  if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") return rpcErr(msg && msg.id, -32600, "Invalid request");
  const { id, method, params = {} } = msg;
  if (id === undefined) return null; // notification (e.g. notifications/initialized): nothing to answer
  if (method === "initialize") {
    const v = PROTOCOLS.includes(params.protocolVersion) ? params.protocolVersion : PROTOCOLS[0];
    return rpcOk(id, { protocolVersion: v, capabilities: { tools: { listChanged: false } }, serverInfo: { name: "zt-erp-lite", title: "ZT-ERP LITE (Zoom Technologies)", version: "1.2.0" },
      instructions: "ZT-ERP LITE of Zoom Technologies (Pune). Plant P1 = Talawade, P2 = Jadhavwadi. Start with erp_overview; use search_records with q / plant / status / dates, then get_record for details; totals for money sums; attendance_day for who is absent. send_telegram sends a message from the bot, only after the owner approves the text. whatsapp_people / whatsapp_inbox / whatsapp_log read WhatsApp; send_whatsapp (owner's key) only after the owner approves the exact message and who gets it." +
        (ctx.doer ? " This is the owner's key: prepare_po / prepare_invoice / prepare_master / prepare_rights / prepare_capa only PREVIEW a change; show the preview and call confirm_action only after the owner says yes. POs and invoices are saved as drafts only. Never confirm on your own." : " This key is read only.") });
  }
  if (method === "ping") return rpcOk(id, {});
  if (method === "tools/list") return rpcOk(id, { tools: ctx.doer ? TOOLS.concat(WA_SEND_TOOLS, DO_TOOLS) : TOOLS });
  if (method === "tools/call") {
    const isDo = DO_NAMES.has(params.name), t = TOOLS.find((x) => x.name === params.name) || (ctx.doer ? WA_SEND_TOOLS.find((x) => x.name === params.name) : null);
    if (isDo && !ctx.doer) return rpcOk(id, { ...txt("Error: only the owner's own Claude key can do this (ERP user " + "YUSUF" + ", Admin). This key can only read."), isError: true });
    if (!t && !isDo) return rpcErr(id, -32602, "Unknown tool: " + params.name);
    try { return rpcOk(id, txt(isDo ? await callDo(q, params.name, params.arguments || {}, ctx) : await callTool(q, params.name, params.arguments || {}, ctx))); }
    catch (e) { return rpcOk(id, { ...txt("Error: " + (e && e.message)), isError: true }); }
  }
  if (method === "resources/list") return rpcOk(id, { resources: [] });
  if (method === "prompts/list") return rpcOk(id, { prompts: [] });
  return rpcErr(id, -32601, "Method not found: " + method);
}

// the key: last part of the address (/mcp/<key>), or an Authorization: Bearer header
export function keyFrom(req) {
  const u = new URL(req.url); const m = /^\/mcp\/([A-Za-z0-9_-]{20,200})\/?$/.exec(u.pathname);
  if (m) return m[1];
  const h = req.headers.get("authorization") || ""; return h.startsWith("Bearer ") ? h.slice(7).trim() : "";
}
export async function keyOk(q, key) {
  if (!key) return null;
  const r = await q("UPDATE sync_keys SET last_used_at=NOW() WHERE key_hash=$1 AND NOT revoked AND kind=$2 RETURNING id,label,created_by", [sha(key), MCP_KIND]);
  return r[0] || null;
}

const J = (body, status = 200) => new Response(body == null ? null : JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export async function mcpHandler(q, req, ctx = {}) {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { allow: "POST, OPTIONS" } });
  const k = await keyOk(q, keyFrom(req));
  if (!k) { await new Promise((s) => setTimeout(s, 500)); return J({ error: "This Claude connector key is not valid (wrong, or stopped by the Admin). Make a new one in ZT-ERP LITE > Users & rights > Claude connector." }, 401); }
  if (req.method === "GET") return new Response("Method not allowed", { status: 405, headers: { allow: "POST" } });
  if (req.method === "DELETE") return new Response(null, { status: 204 });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  let msg; try { msg = await req.json(); } catch { return J(rpcErr(null, -32700, "Parse error"), 400); }
  ctx = { ...ctx, keyId: Number(k.id) || null, doer: await doWho(q, k).catch(() => null) };
  if (Array.isArray(msg)) { const out = (await Promise.all(msg.map((m) => handleRpc(q, m, ctx)))).filter(Boolean); return out.length ? J(out) : new Response(null, { status: 202 }); }
  const out = await handleRpc(q, msg, ctx);
  return out ? J(out) : new Response(null, { status: 202 });
}
