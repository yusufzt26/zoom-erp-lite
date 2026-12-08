// Claude connector (MCP server) for ZT-ERP LITE: lets Claude read the ERP data as the owner's assistant.
// Claude adds it as a custom connector with the address https://<site>/mcp/<key>. The Admin makes and stops keys on
// Users & rights > Claude connector (only a hash is kept, in sync_keys with kind 'claude', like the Tally sync keys).
// READ ONLY: no tool here writes anything. Salaries, advances, feedback, payout and photos are never sent.
// Employee bank, ID, PIN and pay fields are removed before anything leaves the server.
import { createHash } from "node:crypto";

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
const DROP_KEY = /pass|hash|token|secret|otp|(^|_)(pin|sig|sign|signature|photo|img|image|logo)$/i;
// extra fields removed from employee records
const EMP_DROP = /bank|acc(ount)?no|^acc$|ifsc|aadh?a?ar|^pan$|pan(no|num)|uan|esic|pf(no)?$|salary|basic|ctc|gross|wage|rate|hra|allow|deduct|advance|loan|dob|birth|blood|religion|caste|nominee|emergency|address|addr|^pin$|pincode/i;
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
      q: S("Optional text to find anywhere in the record (case-insensitive)"), plant: S("Optional plant code P1 / P2"), status: S("Optional exact status, e.g. Approved, Pending, Draft"),
      from: S("Optional date YYYY-MM-DD: records dated on or after"), to: S("Optional date YYYY-MM-DD: records dated on or before"),
      limit: I("Max records, default 25, at most 100"), full: { type: "boolean", description: "Send the whole record (default: a short summary per record)" } }, additionalProperties: false } },
  { name: "get_record", description: "One full ERP record by collection and id (from search_records).",
    inputSchema: { type: "object", required: ["coll", "id"], properties: { coll: { type: "string", enum: COLL_ENUM }, id: S("Record id") }, additionalProperties: false } },
  { name: "describe_collection", description: "The fields used in a collection (from its newest records), with an example value for each, so you know what to search for.",
    inputSchema: { type: "object", required: ["coll"], properties: { coll: { type: "string", enum: COLL_ENUM } }, additionalProperties: false } },
];

const SUMMARY_KEYS = ["t", "co", "ledger", "bill", "dueOn", "type", "vtype", "group", "op", "cl", "no", "num", "date", "plant", "status", "sup", "supplier", "party", "cust", "customer", "name", "code", "by", "dept", "job", "ref", "poNo", "reqNo", "total", "grand", "amount", "amt", "due", "dueDate", "remark", "title", "what", "kind", "role", "mobile", "phone", "email"];
function summary(coll, id, d) {
  const o = { id };
  for (const k of SUMMARY_KEYS) if (d && d[k] != null && d[k] !== "") o[k] = d[k];
  if (d && Array.isArray(d.lines)) { o.lines = d.lines.length; o.items = d.lines.slice(0, 5).map((l) => [l.desc || l.name || l.item || "", l.qty ?? "", l.unit || ""].filter((x) => x !== "").join(" ")); }
  return clean(o, coll);
}

async function masters(q) { const r = await q("SELECT data FROM records WHERE coll='masters' AND id='_' AND NOT deleted"); return (r[0] && r[0].data) || {}; }

export async function callTool(q, name, a = {}) {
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
    if (a.status) { p.push(a.status); where.push(`lower(data->>'status') = lower($${p.length})`); }
    if (a.from) { p.push(a.from); where.push(`left(data->>'date',10) >= $${p.length}`); }
    if (a.to) { p.push(a.to); where.push(`left(data->>'date',10) <= $${p.length}`); }
    p.push(lim);
    const r = await q(`SELECT id, data FROM records WHERE ${where.join(" AND ")} ORDER BY COALESCE(data->>'date','') DESC, rev DESC LIMIT $${p.length}`, p);
    return { coll, what: MCP_COLLS[coll], count: r.length, more: r.length === lim, records: r.map((x) => (a.full ? { id: x.id, ...clean(x.data, coll) } : summary(coll, x.id, x.data))) };
  }
  if (name === "get_record") {
    const r = await q("SELECT id, data, updated_at, updated_by FROM records WHERE coll=$1 AND id=$2 AND NOT deleted", [coll, String(a.id)]);
    if (!r[0]) return { found: false };
    return { found: true, coll, id: r[0].id, updated_at: r[0].updated_at, updated_by: r[0].updated_by, data: clean(r[0].data, coll) };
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

export async function handleRpc(q, msg) {
  if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") return rpcErr(msg && msg.id, -32600, "Invalid request");
  const { id, method, params = {} } = msg;
  if (id === undefined) return null; // notification (e.g. notifications/initialized): nothing to answer
  if (method === "initialize") {
    const v = PROTOCOLS.includes(params.protocolVersion) ? params.protocolVersion : PROTOCOLS[0];
    return rpcOk(id, { protocolVersion: v, capabilities: { tools: { listChanged: false } }, serverInfo: { name: "zt-erp-lite", title: "ZT-ERP LITE (Zoom Technologies)", version: "1.0.0" },
      instructions: "ZT-ERP LITE of Zoom Technologies (Pune). Plant P1 = Talawade, P2 = Jadhavwadi. Read only. Start with erp_overview; use search_records with q / plant / status / dates, then get_record for details." });
  }
  if (method === "ping") return rpcOk(id, {});
  if (method === "tools/list") return rpcOk(id, { tools: TOOLS });
  if (method === "tools/call") {
    const t = TOOLS.find((x) => x.name === params.name);
    if (!t) return rpcErr(id, -32602, "Unknown tool: " + params.name);
    try { return rpcOk(id, txt(await callTool(q, params.name, params.arguments || {}))); }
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
  const r = await q("UPDATE sync_keys SET last_used_at=NOW() WHERE key_hash=$1 AND NOT revoked AND kind=$2 RETURNING id,label", [sha(key), MCP_KIND]);
  return r[0] || null;
}

const J = (body, status = 200) => new Response(body == null ? null : JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export async function mcpHandler(q, req) {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { allow: "POST, OPTIONS" } });
  const k = await keyOk(q, keyFrom(req));
  if (!k) { await new Promise((s) => setTimeout(s, 500)); return J({ error: "This Claude connector key is not valid (wrong, or stopped by the Admin). Make a new one in ZT-ERP LITE > Users & rights > Claude connector." }, 401); }
  if (req.method === "GET") return new Response("Method not allowed", { status: 405, headers: { allow: "POST" } });
  if (req.method === "DELETE") return new Response(null, { status: 204 });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  let msg; try { msg = await req.json(); } catch { return J(rpcErr(null, -32700, "Parse error"), 400); }
  if (Array.isArray(msg)) { const out = (await Promise.all(msg.map((m) => handleRpc(q, m)))).filter(Boolean); return out.length ? J(out) : new Response(null, { status: 202 }); }
  const out = await handleRpc(q, msg);
  return out ? J(out) : new Response(null, { status: 202 });
}
