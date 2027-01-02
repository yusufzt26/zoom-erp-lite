// WhatsApp messages straight from Meta's WhatsApp Cloud API (owner 2027-01-02: beside Telegram, no provider, no monthly plan).
// Pure rules here (tested in test/whatsapp.test.mjs); the database side is netlify/wasend.mjs, the routes are in netlify/functions/api.mjs.
// Switched off until the owner's new number and Meta account are ready: nothing is sent unless WHATSAPP_ON=on and the keys are set on Netlify.
// Keys live only in Netlify's environment settings, never in the code:
//   WHATSAPP_ON=on, WHATSAPP_TOKEN (permanent system-user key), WHATSAPP_PHONE_ID (phone number ID from Meta),
//   WHATSAPP_APP_SECRET (checks that replies really come from Meta), WHATSAPP_VERIFY_TOKEN (any long word, typed the same in Meta's webhook box),
//   WHATSAPP_API_VERSION (optional, default below).
import { createHmac, timingSafeEqual } from "node:crypto";

// newest Graph API version when this was written (v26.0, July 2026; v21 stops 21 Jan 2027). Set WHATSAPP_API_VERSION for a newer one.
export const WA_API_DEFAULT = "v26.0";
export const WA_ENV = ["WHATSAPP_ON", "WHATSAPP_TOKEN", "WHATSAPP_PHONE_ID", "WHATSAPP_APP_SECRET", "WHATSAPP_VERIFY_TOKEN"];
export const waOn = (env = process.env) => env.WHATSAPP_ON === "on";
export function waCfg(env = process.env) {
  const v = String(env.WHATSAPP_API_VERSION || WA_API_DEFAULT).trim();
  return { on: waOn(env), token: env.WHATSAPP_TOKEN || "", phoneId: String(env.WHATSAPP_PHONE_ID || "").trim(), secret: env.WHATSAPP_APP_SECRET || "", verify: env.WHATSAPP_VERIFY_TOKEN || "",
    version: /^v\d{2,3}\.\d$/.test(v) ? v : WA_API_DEFAULT };
}
// which settings are still missing (names only, never values)
export const waMissing = (env = process.env) => WA_ENV.filter((k) => (k === "WHATSAPP_ON" ? env[k] !== "on" : !env[k]));
export const waReady = (env = process.env) => waMissing(env).length === 0;

// what a person agreed to. Staff: work tasks and reminders. Customers: any of orders (order and dispatch), invoices, payments.
export const TOPICS = { work: "Work tasks and reminders", orders: "Order and dispatch updates", invoices: "Invoices", payments: "Payment reminders" };
export const HOW = ["Signed paper", "Replied YES by mail", "Replied YES on WhatsApp", "SMS", "Phone call", "Website form", "Other"];

// the six formats from the WhatsApp setup plan (section 5), as they are to be submitted to Meta (Utility, English).
// topics: every one of them must be agreed; customer: sent only 10 AM to 6 PM, Monday to Saturday
const FOOT = "Reply STOP to stop these messages";
export const TEMPLATES = {
  zt_team_task: { kind: "staff", topics: ["work"], n: 4, buttons: ["Done", "Need more time", "I have a question"],
    body: "Hello {{1}}, you have a new task from Zoom Technologies.\n\nTask: {{2}}\nJob or reference: {{3}}\nFinish by: {{4}}\n\nPlease reply Done when it is finished. If something is holding it up, reply with the reason.\n\nSam (AI assistant)",
    sample: ["Asha", "Upload the inspection report", "JOB-1001", "January 8, 5 PM"], label: "Team task" },
  zt_team_reminder: { kind: "staff", topics: ["work"], n: 4, buttons: ["Done", "Need more time", "I have a question"],
    body: "Hello {{1}}, this is a reminder about a task that is still open at Zoom Technologies.\n\nTask: {{2}}\nJob or reference: {{3}}\nDue: {{4}}\n\nPlease reply with today's status, or Done if it is finished.\n\nSam (AI assistant)",
    sample: ["Asha", "Upload the inspection report", "JOB-1001", "January 8, 5 PM"], label: "Team reminder" },
  zt_order_update: { kind: "customer", topics: ["orders"], n: 5, buttons: ["All correct", "I have a question"],
    body: "Dear {{1}}, Zoom Technologies has an update on your order.\n\nOrder: {{2}}\nItem: {{3}}\nStatus: {{4}}\nExpected dispatch: {{5}}\n\nPlease reply here if anything needs to be corrected.\n\nThank you,\nSAM, Zoom Technologies",
    sample: ["Mr. Sharma", "PO-1001", "Mould base", "Order accepted", "January 29, 2027"], label: "Customer order update" },
  // dispatch + invoice amount + due date: needs both the order updates and the invoices agreed
  zt_dispatch_invoice: { kind: "customer", topics: ["orders", "invoices"], n: 6, buttons: ["Received", "I have a question", "Talk to accounts"],
    body: "Dear {{1}}, your order from Zoom Technologies has been dispatched.\n\nOrder: {{2}}\nItem: {{3}}\nInvoice: {{4}}\nInvoice amount: Rs {{5}}\nPayment due date: {{6}}\n\nPlease check the material when it arrives and tell us about any shortage or damage.\n\nThank you,\nSAM, Zoom Technologies",
    sample: ["Mr. Sharma", "PO-1001", "Mould base", "INV-1001", "1,25,000", "February 28, 2027"], label: "Customer dispatch and invoice" },
  zt_payment_due: { kind: "customer", topics: ["payments"], n: 5, pay: true, buttons: ["Already paid", "Will pay by due date", "Talk to accounts"],
    body: "Dear {{1}}, this is a payment reminder from Zoom Technologies for {{2}}.\n\nInvoice: {{3}}\nAmount due: Rs {{4}}\nDue date: {{5}}\n\nIf you have already paid, please share the UTR number so that we can update our records.\n\nThank you,\nSAM, Zoom Technologies",
    sample: ["Mr. Sharma", "ABC Industries", "INV-1001", "1,25,000", "January 15, 2027"], label: "Customer payment due", inv: 2 },
  zt_payment_overdue: { kind: "customer", topics: ["payments"], n: 5, pay: true, buttons: ["Already paid", "Share payment date", "Talk to accounts"],
    body: "Dear {{1}}, our records show a payment from {{2}} to Zoom Technologies that is past its due date.\n\nInvoices: {{3}}\nTotal pending: Rs {{4}}\nOldest due date: {{5}}\n\nPlease reply with your payment date. If you have already paid, please ignore this reminder and share the UTR number.\n\nThank you,\nSAM, Zoom Technologies",
    sample: ["Mr. Sharma", "ABC Industries", "INV-1001 and INV-1002", "2,40,000", "December 15, 2026"], label: "Customer payment overdue", inv: 2 },
};
export const TEMPLATE_FOOTER = FOOT;

// 10-digit Indian mobile, kept as 91XXXXXXXXXX. Anything else is refused ("").
export function normPhone(s) {
  let d = String(s ?? "").replace(/[\s\-().]/g, "");
  if (/[^+\d]/.test(d)) return "";
  d = d.replace(/^\+/, "");
  if (/^0\d{10}$/.test(d)) d = d.slice(1);
  if (/^\d{10}$/.test(d)) d = "91" + d;
  return /^91[6-9]\d{9}$/.test(d) ? d : "";
}
export const showPhone = (p) => (/^91\d{10}$/.test(String(p)) ? "+91 " + String(p).slice(2, 7) + " " + String(p).slice(7) : String(p || ""));

// Meta refuses new lines, tabs and more than 4 spaces in a row inside a filled value
export const cleanVal = (v) => String(v ?? "").replace(/[\r\n\t]+/g, " ").replace(/ {2,}/g, " ").trim().slice(0, 300);
export function fillText(name, vals) {
  const t = TEMPLATES[name]; if (!t) return "";
  return t.body.replace(/\{\{(\d)\}\}/g, (_, i) => cleanVal(vals[+i - 1])) + "\n\n" + FOOT;
}

const IST = (ms) => new Date(ms + 5.5 * 3600e3);
export const dayIST = (ms) => IST(ms).toISOString().slice(0, 10);
// customer messages: 10 AM to 6 PM India time, Monday to Saturday
export function customerHours(ms) { const d = IST(ms), h = d.getUTCHours() + d.getUTCMinutes() / 60; return d.getUTCDay() !== 0 && h >= 10 && h < 18; }
// the 24-hour window: free text is allowed only within 24 hours of the person's last message to us
export const windowOpen = (lastIn, ms) => !!lastIn && ms - new Date(lastIn).getTime() < 24 * 3600e3;

// may this go out? person: a wa_people row; msg: { tpl, vals } or { text }; recent: this person's wa_log rows of the last day
// Returns "" when it may be sent, else the reason in plain words (shown to the Admin and to Claude).
export function sendWhy(person, msg, ms, recent = []) {
  if (!person) return "Not in the WhatsApp list: stays on mail. Record their agreement first.";
  if (!normPhone(person.phone)) return "The number is not a 10-digit Indian mobile";
  if (person.stopped_at) return "They replied STOP: no more WhatsApp messages";
  if (!person.agreed_on) return "No agreement recorded: stays on mail";
  const topics = Array.isArray(person.topics) ? person.topics : [];
  let text;
  if (msg.tpl) {
    const t = TEMPLATES[msg.tpl]; if (!t) return "Unknown message format " + msg.tpl;
    if (t.kind !== person.kind) return t.kind === "staff" ? "This format is for staff, not customers" : "This format is for customers, not staff";
    const miss = t.topics.filter((k) => !topics.includes(k));
    if (miss.length) return "They did not agree to " + miss.map((k) => TOPICS[k].toLowerCase()).join(" and ") + ": stays on mail";
    const v = Array.isArray(msg.vals) ? msg.vals : [];
    if (v.length !== t.n || v.some((x) => !cleanVal(x))) return `This format needs ${t.n} values, each filled in`;
    if (t.pay && recent.some((r) => TEMPLATES[r.tpl] && TEMPLATES[r.tpl].pay && r.status !== "failed" && r.status !== "draft" && r.status !== "dropped" && dayIST(new Date(r.at).getTime()) === dayIST(ms))) return "A payment reminder already went to them today (one a day)";
    text = fillText(msg.tpl, v);
  } else {
    text = String(msg.text || "").trim();
    if (!text) return "The message is empty";
    if (!windowOpen(person.last_in, ms)) return "They have not written in the last 24 hours, so only an approved format can be sent";
    if (person.kind === "customer" && !topics.length) return "They did not agree to any updates: stays on mail";
  }
  if (person.kind === "customer" && !customerHours(ms)) return "Customer messages go only from 10 AM to 6 PM, Monday to Saturday";
  if (recent.some((r) => r.text === text && r.status !== "failed" && r.status !== "draft" && r.status !== "dropped" && ms - new Date(r.at).getTime() < 10 * 60e3)) return "The same message went to them less than 10 minutes ago";
  return "";
}

// the request body Meta's /messages endpoint takes
export function templateBody(to, name, vals) {
  return { messaging_product: "whatsapp", recipient_type: "individual", to, type: "template",
    template: { name, language: { code: "en" }, components: [{ type: "body", parameters: vals.map((v) => ({ type: "text", text: cleanVal(v) })) }] } };
}
export const textBody = (to, text) => ({ messaging_product: "whatsapp", recipient_type: "individual", to, type: "text", text: { preview_url: false, body: String(text).slice(0, 4000) } });
export const graphUrl = (cfg) => `https://graph.facebook.com/${cfg.version}/${encodeURIComponent(cfg.phoneId)}/messages`;

// X-Hub-Signature-256: sha256=<hex HMAC of the raw body with the app secret>
export function sigOk(raw, header, secret) {
  if (!secret || !header || !/^sha256=[0-9a-f]{64}$/i.test(header)) return false;
  const want = Buffer.from(createHmac("sha256", secret).update(raw).digest("hex"), "hex"), got = Buffer.from(header.slice(7), "hex");
  return got.length === want.length && timingSafeEqual(got, want);
}
// the words that stop messages (Meta's own opt-out button says Stop promotions / Unsubscribe)
export const isStop = (t) => /^\s*(stop|stop all|unsubscribe|stop promotions|cancel|end|quit)\s*[.!]*\s*$/i.test(String(t || ""));
export const isTalkAccounts = (t) => /^\s*talk to accounts\s*$/i.test(String(t || ""));

// Meta's webhook body -> incoming messages and delivery updates
export function parseHook(b) {
  const msgs = [], statuses = [];
  for (const e of (b && Array.isArray(b.entry) ? b.entry : [])) for (const c of (Array.isArray(e.changes) ? e.changes : [])) {
    const v = (c && c.value) || {}; if (c.field && c.field !== "messages") continue;
    const names = new Map((Array.isArray(v.contacts) ? v.contacts : []).map((x) => [String(x.wa_id || ""), String((x.profile && x.profile.name) || "")]));
    for (const m of (Array.isArray(v.messages) ? v.messages : [])) {
      if (!m || !m.id || !m.from) continue;
      let text = "", button = "";
      if (m.type === "text") text = String((m.text && m.text.body) || "");
      else if (m.type === "button") button = String((m.button && (m.button.text || m.button.payload)) || "");
      else if (m.type === "interactive") { const r = m.interactive && (m.interactive.button_reply || m.interactive.list_reply); button = String((r && (r.title || r.id)) || ""); }
      else text = "[" + String(m.type || "message") + "]";
      msgs.push({ id: String(m.id), from: String(m.from), name: names.get(String(m.from)) || "", text: text.slice(0, 2000), button: button.slice(0, 100), ctx: m.context && m.context.id ? String(m.context.id) : "",
        at: m.timestamp ? new Date(+m.timestamp * 1000).toISOString() : new Date().toISOString() });
    }
    for (const s of (Array.isArray(v.statuses) ? v.statuses : [])) {
      if (!s || !s.id || !s.status) continue;
      const er = Array.isArray(s.errors) && s.errors[0] ? [s.errors[0].code, s.errors[0].title, s.errors[0].message || (s.errors[0].error_data && s.errors[0].error_data.details)].filter(Boolean).join(" · ") : "";
      statuses.push({ id: String(s.id), status: String(s.status), to: String(s.recipient_id || ""), at: s.timestamp ? new Date(+s.timestamp * 1000).toISOString() : new Date().toISOString(), error: er.slice(0, 300) });
    }
  }
  return { msgs, statuses };
}
// delivery status only moves forward (a late "delivered" must not overwrite "read")
const RANK = { draft: 0, sending: 1, sent: 2, delivered: 3, read: 4, failed: 5 };
export const statusAfter = (was, now) => (now === "failed" ? "failed" : (RANK[now] ?? 0) > (RANK[was] ?? 0) ? now : was);

// ---------- customer messages prepared from a saved sales order / tax invoice (owner approves before they go) ----------
const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const longDate = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || "")); return m ? `${MON[+m[2] - 1]} ${+m[3]}, ${m[1]}` : ""; };
export const inrPlain = (n) => Math.round(+n || 0).toLocaleString("en-IN");
const itemOf = (lines) => { const L = (Array.isArray(lines) ? lines : []).filter((l) => l && String(l.desc || "").trim()); if (!L.length) return "As per order"; const f = String(L[0].desc).trim().slice(0, 60); return L.length > 1 ? `${f} and ${L.length - 1} more` : f; };
const addDays = (d, n) => { const t = new Date(String(d) + "T00:00:00Z"); if (isNaN(t)) return ""; t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
export function invTotal(x) {
  let s = 0; for (const l of (Array.isArray(x.lines) ? x.lines : [])) { const a = (+l.qty || 0) * (+l.rate || 0) * (1 - (+l.dis || 0) / 100); s += a * (1 + (l.tax === "" || l.tax == null ? +x.gst || 0 : +l.tax) / 100); }
  return Math.round(s);
}
export const invNo = (x) => String(x.pre || "") + (/^\d+$/.test(String(x.no)) ? String(x.no).padStart(4, "0") : String(x.no || ""));
// has the material left? a vehicle, an e-way bill or a sales challan on the invoice
export const invLeft = (x) => !!(String(x.vehicle || "").trim() || String(x.eway || "").trim() || (Array.isArray(x.dc) ? x.dc.length : String(x.dc || "").trim()));
export function draftFor(coll, x, person) {
  if (!x || !person || x.old || x.cancelled) return null;
  const order = String(x.custPO || "").trim() || (x.so ? "SO " + x.so : coll === "sorders" ? "SO " + x.no : "");
  if (coll === "sorders") return { tpl: "zt_order_update", vals: [person.name, order || "SO " + x.no, itemOf(x.lines), "Order accepted", longDate(x.due) || "We will confirm the date"] };
  if (coll === "invoices") {
    const due = x.payDays !== "" && x.payDays != null && !isNaN(+x.payDays) ? longDate(addDays(x.date, +x.payDays)) : "";
    return { tpl: "zt_dispatch_invoice", vals: [person.name, order || "As per your order", itemOf(x.lines), invNo(x), inrPlain(invTotal(x)), due || "As per terms"], wait: !invLeft(x) };
  }
  return null;
}
// the customer name a wa_people row belongs to (ref = customer name as in Masters)
export const custKey = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
// invoice numbers in a payment reminder, to check each one is still unpaid in the Tally copy
export const invNos = (s) => String(s || "").split(/\s*(?:,|\band\b|&|\/)\s*/i).map((x) => x.trim()).filter(Boolean);
// same as tlBillKey in app.html: "ZT/0012/26-27", "ZT0012" and "ZT-12" are one bill
export const billKey = (s) => { const u = String(s || "").toUpperCase().replace(/\s+/g, ""); const m = u.match(/^([A-Z]*)[^A-Z0-9]*0*(\d+)(?:\/\d{2}-\d{2})?$/); return m ? m[1] + "#" + m[2] : u.replace(/[^A-Z0-9]/g, ""); };
