// "Remind" for a slow approval (owner 2026-12-06, option A): how long a document has waited for its approver,
// and the reminder pop-up the person who raised it can send (once in REMIND_GAP_H hours) to whoever has it now.
// Pure functions, tested in test/remind.test.mjs. The same waiting rules are in app.html (waitStart) and public/my.html.
import { alertsFor } from "./telegram.mjs";

export const REMIND_GAP_H = 20;
export const REMIND_COLLS = ["reqs", "saved", "pcr", "leaves", "adv", "kz"];

const lastAt = (L, re) => { const h = (Array.isArray(L) ? L : []).filter((x) => x && x.at && (!re || re.test(String(x.action || x.st || "")))); return h.length ? String(h[h.length - 1].at) : ""; };

// when the document started waiting for the person who has it now; "" when it is not waiting for an approval
export function waitStart(coll, d) {
  if (!d || typeof d !== "object") return "";
  const st = String(d.status || "");
  if (coll === "reqs") return st === "Submitted" ? String(d.subTs || d.subAt || d.date || "") : st === "Checked" ? String(d.chkTs || d.chkAt || d.subTs || d.subAt || d.date || "") : "";
  if (coll === "saved") { const p = d.rvd || d; return p.status === "Pending approval" ? lastAt(p.history, /approval/i) || String(p.savedAt || p.date || "") : ""; }
  if (coll === "pcr") return st === "Pending" ? String(d.at || d.date || "") : "";
  if (coll === "leaves" || coll === "adv") return st === "Pending" ? lastAt(d.log) || String(d.at || d.from || "") : "";
  if (coll === "kz") return st === "Submitted" || st === "Evaluated" ? lastAt(d.log) || String(d.at || "") : "";
  return "";
}

// hours waited (a plain date counts from that day's start, India time)
export function waitHours(from, now = Date.now()) {
  const s = String(from || ""); if (!s) return 0;
  const t = /^\d{4}-\d{2}-\d{2}$/.test(s) ? Date.parse(s + "T00:00:00+05:30") : Date.parse(s);
  return Number.isFinite(t) ? Math.max(0, (now - t) / 36e5) : 0;
}
export function waitText(h) {
  h = Math.max(0, +h || 0);
  if (h < 1) return "under 1 hour";
  if (h < 24) return `${Math.floor(h)} hour${Math.floor(h) === 1 ? "" : "s"}`;
  const d = Math.floor(h / 24), r = Math.floor(h - d * 24);
  if (d < 3 && r) return `${d} day${d === 1 ? "" : "s"} ${r} h`;
  return `${d} day${d === 1 ? "" : "s"}`;
}

// who raised it (and so may send a reminder): purchase request / petty cash: by; PO: who sent it for approval
export function raisedBy(coll, d) {
  if (!d) return "";
  if (coll === "saved") { const p = d.rvd || d, h = (p.history || []).filter((x) => x && /approval/i.test(String(x.action || ""))); return String((h.length ? h[h.length - 1] : (p.history || [])[0] || {}).by || ""); }
  return String(d.by || "");
}

// the reminder pop-ups: the same people the "waiting for you" alert went to, with "Reminder from …, waiting …" on top
export function remindAlerts(coll, d, masters, by, now = Date.now()) {
  const from = waitStart(coll, d); if (!from) return [];
  const users = (masters && Array.isArray(masters.users) ? masters.users : []).filter(Boolean);
  let al = [];
  if (coll === "reqs") al = alertsFor("reqs", { status: "" }, d, masters, by).filter((a) => a.k === "req_check" || a.k === "req_approve");
  else if (coll === "saved") al = alertsFor("saved", { status: "" }, d.rvd || d, masters, by).filter((a) => a.k === "po_approval");
  else if (coll === "leaves") al = alertsFor("leaves", d.hodOk ? { ...d, hodOk: null } : null, d, masters, by).filter((a) => a.k === "lv_new");
  else if (coll === "adv") al = alertsFor("adv", null, d, masters, by).filter((a) => a.k === "adv_new");
  else if (coll === "kz") al = alertsFor("kz", d.status === "Evaluated" ? { status: "Submitted" } : null, d, masters, by).filter((a) => a.k === "kz_new");
  else if (coll === "pcr") al = [{ k: "po_approval", to: users.filter((u) => ["Admin", "Director"].includes(u.role)).map((u) => u.name).filter((n) => n !== by), text: `🟡 <b>Petty cash PC-${String(d.no ?? "")}</b>\n${String(d.by || "")}: ₹${Math.round(+d.amt || 0).toLocaleString("en-IN")}${d.purpose ? "\n" + String(d.purpose).slice(0, 140).replace(/[&<>]/g, "") : ""}\nWaiting for your approval.` }];
  const top = `⏰ Reminder from ${String(by || "").replace(/[&<>]/g, "")}: waiting ${waitText(waitHours(from, now))}\n`;
  return al.filter((a) => a.to.length).map((a) => ({ ...a, text: top + a.text.replace(/^🟡 /, "") }));
}

// may this ERP user / this employee send the reminder now? (reason in words when not)
export function remindCheck(coll, d, who, last, now = Date.now()) {
  if (!REMIND_COLLS.includes(coll) || !d) return "Not found";
  if (!waitStart(coll, d)) return "It is not waiting for an approval any more.";
  if (who.admin) {} // Admin and Director may remind on anything still waiting
  else if (who.emp != null) { if (String(d.eid || "") !== String(who.emp)) return "Not found"; }
  else if (raisedBy(coll, d) !== who.name && !who.hr) return "Only the person who raised it can send a reminder.";
  if (last) { const h = (now - Date.parse(last)) / 36e5; if (h < REMIND_GAP_H) return `A reminder was already sent ${waitText(h)} ago. You can remind again after ${waitText(REMIND_GAP_H - h)}.`; }
  return "";
}
