// Telegram alerts: who gets which alert, the message text, and the call to the Telegram Bot API (free).
// Pure functions here are tested in test/telegram.test.mjs; the database work is in netlify/functions/api.mjs.

// Every alert the ERP can send. To add one: add it here, then call alertsFor / a digest that returns it.
// who: which users may get it ("right:<key>" = users with that right, "named" = the person named in the document)
// def: on by default for users who may get it (each user can switch alerts off in their Telegram settings)
export const ALERTS = [
  { k: "req_check", label: "Purchase request waiting for my approval", who: "named", def: true, group: true },
  { k: "req_approve", label: "Purchase request waiting for director approval", who: "right:req.approve", def: true, group: true },
  { k: "req_ready", label: "Approved purchase request ready for PO", who: "right:po.create", def: true, group: true },
  { k: "po_approval", label: "PO waiting for approval", who: "right:po.approve", def: true, group: true },
  { k: "my_req", label: "My purchase request approved, sent back or corrected", who: "named", def: true, group: false },
  { k: "my_po", label: "My PO approved or sent back", who: "named", def: true, group: false },
  { k: "pay_due", label: "Supplier payments due (daily, 9:30 AM)", who: "right:acct.view", def: true, group: true },
  { k: "mnt_new", label: "New breakdown or maintenance request", who: "right:mnt.edit", def: true, group: true },
  { k: "my_mnt", label: "My maintenance request taken up or done", who: "named", def: true, group: false },
  { k: "mnt_hod", label: "Maintenance request from my team to confirm (HOD)", who: "named", def: true, group: false },
  { k: "lv_new", label: "Leave, short leave or gate pass applied (employee's HOD, HR and Admin)", who: "named", def: true, group: true },
  { k: "gp_gate", label: "Gate pass approved: let the employee out", who: "right:gate.edit", def: true, group: true },
  { k: "adv_new", label: "Salary advance asked, approved or to pay (HOD, Admin, HR)", who: "named", def: true, group: false },
  { k: "kz_new", label: "Kaizen to evaluate or approve (HOD, HR, Admin / Director)", who: "named", def: true, group: true },
  { k: "fb_new", label: "New anonymous feedback (HR, Director, Admin)", who: "named", def: true, group: false },
  { k: "store_issue", label: "Request items to hand over from store", who: "right:stock.issue", def: true, group: true },
  { k: "bud_alert", label: "Project purchase budget 90% used or over (Sales, Directors, Admin)", who: "named", def: true, group: true },
  { k: "pj_hold", label: "Project put on hold by customer, or resumed (Purchase)", who: "right:po.create", def: true, group: true },
  { k: "ppl_ready", label: "Plan step ready for me: the step before is done", who: "named", def: true, group: false },
  { k: "ppl_back", label: "My plan step sent back as not really done (me and my HOD)", who: "named", def: true, group: false },
  { k: "pdi_due", label: "PDI report pending: final assembly started (QC, then daily 9:30 AM until mailed to Sales)", who: "named", def: true, group: true },
  { k: "pdi_sales", label: "PDI report mailed by QC: send it to the customer (Sales)", who: "named", def: true, group: true },
  { k: "pdi_sent", label: "PDI report sent to the customer: mould can be dispatched (Store, QC)", who: "named", def: true, group: true },
  { k: "dr_due", label: "Design review due: final or revised data saved, 12 hours left (Design HOD, Sales, planner, CAM / VMC and QC HODs)", who: "named", def: true, group: true },
  { k: "dr_sign", label: "Design review signed by the other side: waiting for my sign (Design HOD, Sales)", who: "named", def: true, group: false },
  { k: "dr_prob", label: "Design review found a problem in the customer's data (Sales, Directors)", who: "named", def: true, group: true },
  { k: "dr_pass", label: "Design review passed: plate work can start (planner, Sales, CAM / VMC HOD)", who: "named", def: true, group: true },
  { k: "dr_late", label: "Design review not signed off in 48 hours (Design HOD, Sales, Directors, Admin)", who: "named", def: true, group: true },
  { k: "party_new", label: "New supplier or customer waiting for my approval (Admin; Director for suppliers)", who: "named", def: true, group: true },
  { k: "my_party", label: "New supplier or customer I added approved or rejected", who: "named", def: true, group: false },
  { k: "wa_acct", label: "Customer pressed Talk to accounts on WhatsApp", who: "right:acct.view", def: true, group: true },
];
// Telegram sending is switched off until the owner asks for it (set TELEGRAM_ALERTS=on on Netlify and TG_ON in app.html).
// Phone pop-ups use the same alert list and work either way.
export const telegramOn = () => process.env.TELEGRAM_ALERTS === "on";
export const ALERT_KEYS = ALERTS.map((a) => a.k);
const AL = Object.fromEntries(ALERTS.map((a) => [a.k, a]));

// rights, same rules as rightsOf() in app.html, for the keys alerts need
const LEG = { "page.acct": ["acct.view"], "acct.book": ["acct.view", "acct.create"], "po.create": ["po.create"], "po.approve": ["po.approve"], "req.approve": ["req.approve"], "req.check": ["req.check"], "page.appr": ["po.approve"] };
const ROLE = {
  Director: ["req.approve", "po.approve"], Approver: ["req.approve", "po.approve"],
  Purchase: ["po.create"], Purchaser: ["po.create"], Accounts: ["acct.view", "acct.create"],
  "Department head": ["req.check"], Checker: ["req.check"], HOD: ["req.check"],
};
export function userRights(u) {
  if (!u) return [];
  if (u.role === "Admin") return ["*"];
  if (Array.isArray(u.rights)) return u.rights.includes("v2") ? u.rights.slice() : [...new Set(u.rights.flatMap((k) => LEG[k] || [k]))];
  const r = ROLE[u.role] || [];
  // people in the Maintenance department work on maintenance requests unless the admin set their rights by hand (same as baseRights in app.html)
  const d = String(u.dept || "").trim();
  if (/^(maint|maintenance|maintenance dept\.?|maintenance department)$/i.test(d)) return [...r, "mnt.view", "mnt.edit"];
  // HR approves leave and gate passes; Security / gate lets people out on an approved gate pass (same as baseRights in app.html)
  if (/^(hr|human resources?)$/i.test(d)) return [...r, "lv.view", "lv.edit", "gate.view", "gate.edit", "adv.view", "adv.edit", "kz.view", "kz.edit", "fb.view", "fb.edit"];
  if (/^(security|gate|security guard|watchman)$/i.test(d)) return [...r, "gate.view", "gate.edit"];
  return r;
}
export const userHas = (u, k) => { const r = userRights(u); return r.includes("*") || r.includes(k); };

// alerts this user may switch on (Admin: all; others by rights; "named" alerts go to anyone named in a document)
export function eligible(u) {
  return ALERTS.filter((a) => !a.who.startsWith("right:") || userHas(u, a.who.slice(6))).map((a) => a.k);
}
// is this alert on for this user (their own choice, else the default; Admin gets only PO approvals and payments by default)
export function wants(u, prefs, k) {
  if (!eligible(u).includes(k)) return false;
  const p = prefs && typeof prefs === "object" ? prefs[k] : undefined;
  if (typeof p === "boolean") return p;
  if (u && u.role === "Admin" && !["po_approval", "pay_due", "my_req", "my_po", "mnt_new", "my_mnt", "mnt_hod", "lv_new", "adv_new", "kz_new", "fb_new", "bud_alert", "party_new", "wa_acct"].includes(k)) return false;
  return !!AL[k].def;
}

const esc = (s) => String(s ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
const inr = (n) => "₹" + Math.round(+n || 0).toLocaleString("en-IN");
const lineTxt = (lines) => { const L = (Array.isArray(lines) ? lines : []).filter((l) => l && (l.desc || l.item)); if (!L.length) return ""; const f = String(L[0].desc || L[0].item).slice(0, 60); return L.length > 1 ? `${f} + ${L.length - 1} more` : f; };
const lastBy = (doc, re) => { const h = (Array.isArray(doc.history) ? doc.history : []).filter((x) => x && re.test(String(x.action || ""))); return h.length ? String(h[h.length - 1].by || "") : ""; };
const poMaker = (p) => lastBy(p, /approval|pre-estimate|draft/i) || ((p.history || [])[0] || {}).by || "";

// One saved document changed from `before` to `after` (data objects; before is null for a new one).
// Returns alerts: { k, to: [names] (users), text }. Groups get every alert whose key they are set up for.
export function alertsFor(coll, before, after, masters, me, hol) {
  if (!after || after.old) return [];
  if (coll === "leaves") return leaveAlerts(before, after, masters, me);
  if (coll === "adv" || coll === "kz" || coll === "fb") return hrAlerts(coll, before, after, masters, me);
  if (coll === "mreqs") return mntAlerts(before, after, masters, me);
  if (coll === "jobs") return [...holdAlerts(before, after, masters, me), ...drJobAlerts(before, after, masters, me, hol)];
  if (coll === "drev") return drAlerts(before, after, masters, me);
  if (coll === "plans") return planAlerts(before, after, me, Date.now(), masters);
  if (coll === "suppliers" || coll === "customers") return partyAlerts(coll, before, after, masters, me);
  const was = before ? String(before.status || "") : "", st = String(after.status || "");
  const users = (masters && Array.isArray(masters.users) ? masters.users : []).filter(Boolean);
  const withRight = (k) => { const a = users.filter((u) => u.role !== "Admin" && userHas(u, k)).map((u) => u.name); return a.length ? a : users.filter((u) => u.role === "Admin").map((u) => u.name); };
  // request lines closed as "From store" / "Not needed": the requester and the store team are told, whatever the status
  const stA = coll === "reqs" ? [...reqStoreAlerts(before, after, withRight), ...reqFixAlerts(before, after)] : [];
  if (was === st) return tidyAlerts(stA, me);
  const out = [], plant = after.plant ? ` · ${esc(after.plant)}` : "", what = lineTxt(after.lines);
  if (coll === "reqs") {
    const head = `<b>Purchase request ${esc(after.no)}</b>${plant}\n${esc(after.by || "")}${after.dept ? " (" + esc(after.dept) + ")" : ""}${after.job ? " · Job " + esc(after.job) : ""}${what ? "\n" + esc(what) : ""}`;
    if (st === "Submitted") {
      const to = after.checker ? [after.checker, after.checker2].filter(Boolean) : users.filter((u) => u.dept === after.dept && userHas(u, "req.check") && u.role !== "Admin").map((u) => u.name);
      out.push({ k: "req_check", to: to.filter((n) => n !== after.by), text: `🟡 ${head}\nWaiting for your approval.` });
    }
    if (st === "Checked") out.push({ k: "req_approve", to: withRight("req.approve"), text: `🟡 ${head}\nChecked by ${esc(after.chkBy || "department head")}. Waiting for director approval.` });
    if (st === "Approved") {
      out.push({ k: "req_ready", to: withRight("po.create"), text: `🟢 ${head}\nApproved by ${esc(after.apprBy || me || "")}. Ready for a PO.` });
      if (after.by) out.push({ k: "my_req", to: [after.by], text: `✅ Your ${head.replace("<b>Purchase request", "<b>purchase request")}\nApproved. It is now with Purchase.` });
    }
    if (st === "Sent back" && after.by) out.push({ k: "my_req", to: [after.by], text: `↩️ Your ${head.replace("<b>Purchase request", "<b>purchase request")}\nSent back${me ? " by " + esc(me) : ""}${after.comment ? ": " + esc(after.comment) : "."}` });
  }
  if (coll === "saved") {
    const head = `<b>PO ${esc(after.no)}</b>${plant}\n${esc(after.sup || "No supplier")}${after.total ? " · " + inr(after.total) : ""}${after.ref ? "\nRef " + esc(after.ref) : ""}${what ? "\n" + esc(what) : ""}`;
    const maker = poMaker(after);
    if (st === "Pending approval") out.push({ k: "po_approval", to: withRight("po.approve").filter((n) => n !== maker || users.length === 1), text: `🟡 ${head}\nSent for approval${maker ? " by " + esc(maker) : ""}.` });
    if (st === "Approved" && was && maker) out.push({ k: "my_po", to: [maker], text: `✅ ${head}\nApproved${me ? " by " + esc(me) : ""}.` });
    if (st === "Sent back" && maker) out.push({ k: "my_po", to: [maker], text: `↩️ ${head}\nSent back${me ? " by " + esc(me) : ""}${after.backNote ? ": " + esc(after.backNote) : "."}` });
    // project purchase budget (owner 2026-12-07): the approving app marks the headings this PO took to 90% or over (budA); Sales, Directors and Admin are told
    const bA = Array.isArray(after.budA) ? after.budA : [], bB = before && Array.isArray(before.budA) ? before.budA : [];
    const fresh = st === "Approved" ? bA.filter((x) => x && !bB.some((y) => y && y.job === x.job && y.h === x.h && y.lvl === x.lvl)) : [];
    if (fresh.length) out.push({ k: "bud_alert", to: users.filter((u) => ["Sales", "Director", "Admin"].includes(u.role)).map((u) => u.name), text: `${fresh.some((x) => x.lvl >= 100) ? "🔴" : "🟡"} <b>Project budget</b> · PO ${esc(after.no)} ${esc(after.sup || "")}\n` + fresh.slice(0, 6).map((x) => `${esc(x.job)} · ${esc(x.h)}: ${x.bu ? (x.lvl >= 100 ? "over budget, " : "") + x.pct + "% used (" + inr(x.now) + " of " + inr(x.bu) + ")" : inr(x.now) + " bought with no budget"}`).join("\n") });
  }
  return tidyAlerts([...stA, ...out], me);
}
// project put on hold by the customer, or resumed (owner 2026-12-08): Purchase is told, so it can stop open POs for that project
function holdAlerts(before, after, masters, me) {
  const was = before ? String(before.status || "") : "", st = String(after.status || "");
  if ((was === "On hold") === (st === "On hold")) return [];
  const users = (masters && Array.isArray(masters.users) ? masters.users : []).filter(Boolean);
  let to = users.filter((u) => u.role !== "Admin" && userHas(u, "po.create")).map((u) => u.name);
  if (!to.length) to = users.filter((u) => u.role === "Admin").map((u) => u.name);
  const pa = after.pa || {}, h = after.hold || {}, plant = after.plant ? ` · ${esc(after.plant)}` : "";
  const head = `<b>Project ${esc(after.no)}</b>${plant}${pa.proj || after.desc ? "\n" + esc(pa.proj || after.desc) : ""}`;
  if (st === "On hold") return tidyAlerts([{ k: "pj_hold", to, text: `⏸ ${head}\nOn hold by customer${h.from ? " from " + esc(h.from) : ""}${h.why ? ": " + esc(h.why) : ""}.\nCheck open POs and requests for this project.` }], me);
  const L = Array.isArray(after.holds) ? after.holds : [], r = L[L.length - 1] || {};
  return tidyAlerts([{ k: "pj_hold", to, text: `▶️ ${head}\nResumed${r.days != null ? " after " + r.days + " day(s) on hold" : ""}. Purchase can go on.` }], me);
}
// new supplier / customer added by someone who may not approve it (app.html npNew, owner 2026-12-28): x.apr = { k, st: "wait"|"ok"|"no", by, at, pl, okBy, why }.
// Waiting -> the approvers are told (supplier: Admin + Director, customer: Admin); approved or rejected -> the person who added it.
export function partyAlerts(coll, before, after, masters, me) {
  const a = after && after.apr, b = (before && before.apr) || {};
  if (!a || typeof a !== "object") return [];
  const sup = coll === "suppliers", t = sup ? "supplier" : "customer", users = (masters && Array.isArray(masters.users) ? masters.users : []).filter(Boolean);
  const sub = [after.gstin ? "GSTIN " + esc(String(after.gstin).toUpperCase()) : "No GSTIN", esc(after.city || "")].filter(Boolean).join(" · ");
  const head = `<b>New ${t} ${esc(String(after.name || "").slice(0, 80))}</b>${a.pl ? " · " + esc(a.pl) : ""}\n${sub}`, out = [];
  if (a.st === "wait" && b.st !== "wait") out.push({ k: "party_new", to: users.filter((u) => u.role === "Admin" || (sup && u.role === "Director")).map((u) => u.name), text: `🏷️ ${head}\nAdded by ${esc(a.by || me || "")}. Waiting for your approval: To approve › New parties.` });
  if ((a.st === "ok" || a.st === "no") && b.st === "wait" && a.by) out.push({ k: "my_party", to: [a.by], text: `${a.st === "ok" ? "✅" : "✗"} ${head}\n${a.st === "ok" ? "Approved" : "Rejected"}${a.okBy ? " by " + esc(a.okBy) : ""}${a.st === "no" && a.why ? ": " + esc(String(a.why).slice(0, 200)) : "."}${a.st === "ok" ? " It can be used on every document now." : ""}` });
  return out.map((x) => ({ ...x, to: [...new Set(x.to.filter((n) => n && n !== me))] })).filter((x) => x.to.length);
}
// nobody is told about what they did themselves
const tidyAlerts = (out, me) => out.map((a) => ({ ...a, to: [...new Set(a.to.filter((n) => n && n !== me))] })).filter((a) => a.to.length || !["my_req", "my_po", "my_mnt"].includes(a.k));

// Purchase corrected the request lines before the PO (r.fixLog entry newly marked done): the requester is told what changed
function reqFixAlerts(before, after) {
  const was = new Set((Array.isArray(before && before.fixLog) ? before.fixLog : []).filter((e) => e && e.done).map((e) => e.id));
  const fresh = (Array.isArray(after.fixLog) ? after.fixLog : []).filter((e) => e && e.done && !was.has(e.id) && Array.isArray(e.ch) && e.ch.length);
  if (!fresh.length || !after.by) return [];
  const ch = fresh.flatMap((e) => e.ch), by = esc(fresh[fresh.length - 1].by || "Purchase");
  const one = (c) => `Line ${(+c.i || 0) + 1} ${esc(String(c.f).toLowerCase())}: ${esc(String(c.from ?? "").slice(0, 50)) || "(blank)"} → ${esc(String(c.to ?? "").slice(0, 50)) || "(blank)"}`;
  return [{ k: "my_req", to: [after.by], text: `✏️ Your <b>purchase request ${esc(after.no)}</b>${after.job ? " · Job " + esc(after.job) : ""}\nCorrected by ${by} before the PO:\n` + ch.slice(0, 6).map(one).join("\n") + (ch.length > 6 ? `\nand ${ch.length - 6} more` : "") }];
}

// Request lines newly marked l.store = { q, how: "store" | "other" | "none", by, at, slip? } (Purchase or Store, ticked in bulk)
function reqStoreAlerts(before, after, withRight) {
  const L = (d) => (Array.isArray(d && d.lines) ? d.lines : []), bl = L(before);
  const same = (a, b) => a && b && a.at === b.at && +a.q === +b.q && a.how === b.how;
  const fresh = L(after).map((l, i) => ({ l, i })).filter(({ l, i }) => l && l.store && +l.store.q > 0 && !same(l.store, bl[i] && bl[i].store));
  if (!fresh.length) return [];
  const nm = (x) => `${esc(String(x.l.item || x.l.desc || "").slice(0, 60))} ${+x.l.store.q} ${esc(x.l.unit || "NOS")}`;
  const list = (A) => A.slice(0, 5).map(nm).join(", ") + (A.length > 5 ? ` and ${A.length - 5} more` : "");
  const given = fresh.filter((x) => x.l.store.how !== "none"), dropped = fresh.filter((x) => x.l.store.how === "none"), inS = given.filter((x) => x.l.store.slip);
  const slips = [...new Set(inS.map((x) => "IS-" + x.l.store.slip))].join(", "), by = esc(fresh[0].l.store.by || "");
  const head = `purchase request ${esc(after.no)}</b>${after.job ? " · Job " + esc(after.job) : ""}`, out = [];
  if (after.by) out.push({ k: "my_req", to: [after.by], text: `📦 Your <b>${head}` + (given.length ? `\nFrom store${slips ? " (issue slip " + slips + ")" : ""}: ${list(given)}. Collect it from the store.` : "") + (dropped.length ? `\nNot needed, no PO: ${list(dropped)}.` : "") + (by ? `\nBy ${by}.` : "") });
  // every line given from store (in ERP stock or not) waits for the store to hand it over (owner 2026-12-07)
  if (given.length) out.push({ k: "store_issue", to: withRight("stock.issue"), text: `📦 ${slips ? "Issue slip " + slips + " for " : "From store for "}<b>${head.replace(/^p/, "P")}\nHand over to ${esc(after.by || "the requester")}${after.dept ? " (" + esc(after.dept) + ")" : ""}: ${list(given)}.` + (by ? `\nMarked by ${by}.` : "") + `\nThen click Handed over in Store > Stock & issue.` });
  return out;
}

// Project plan hand-offs (owner 2026-12-14): the app writes p.ho when a step is marked Done and the steps waiting for it are ready
// (to = their person, else their department's HOD) and p.nrd when the next person sends a step back as "not really done" (who marked it + HOD).
// Only entries new in this save and from the last day are sent, so an old plan saved again does not alert again.
export function planAlerts(before, after, me, now = Date.now(), masters = null) {
  if (!before) return [];
  const fresh = (L, B) => { const seen = new Set((Array.isArray(B) ? B : []).map((x) => x && x.id)); return (Array.isArray(L) ? L : []).filter((x) => x && x.id && !seen.has(x.id) && now - Date.parse(x.at || 0) < 864e5); };
  const dm = (d) => { const [, m, dd] = String(d || "").split("-"); return dd ? `${dd}/${m}` : ""; };
  const pj = `<b>Project ${esc(after.id || "")}</b>${after.plant ? " · " + esc(after.plant) : ""}`, out = [];
  fresh(after.ho, before.ho).forEach((h) => {
    const st = (Array.isArray(h.st) ? h.st : []).slice(0, 5).map((s) => `• ${esc(s.n)}${s.mac ? " on " + esc(s.mac) : ""}${s.who ? " · " + esc(s.who) : ""}${s.ps ? " · planned " + dm(s.ps) : ""}`).join("\n");
    out.push({ k: "ppl_ready", to: Array.isArray(h.to) ? h.to : [], text: `🟢 ${pj}\n${esc(h.n)} done by ${esc(h.by || "")}. Ready for you:\n${st}\nIf it is not really finished, press "Not really done?" in My tasks.` });
  });
  out.push(...pdiAlerts(before, after, masters, pj, dm, now));
  fresh(after.nrd, before.nrd).forEach((x) => out.push({ k: "ppl_back", to: [x.who, x.hod], text: `↩️ ${pj}\n${esc(x.n)} sent back as not really done by ${esc(x.by || "")}${x.why ? ": " + esc(String(x.why).slice(0, 160)) : "."}\nMarked Done by ${esc(x.who || "-")}${x.on ? " on " + dm(x.on) : ""}. It is open again: finish it and mark Done.` }));
  return out.map((a) => ({ ...a, to: [...new Set(a.to.filter((n) => n && n !== me))] })).filter((a) => a.to.length);
}

// PDI report (owner 2026-12-14 "generally qc mails it to sales"): QC saves "Mailed to Sales" -> the Sales team is told to send it to the
// customer; Sales saves "Sent to customer" -> the store team and the QC person are told the mould can be dispatched. Only a date new in this save.
export function pdiAlerts(before, after, masters, pj, dm, now = Date.now()) {
  const isPdi = (s) => s && s.g === "post" && /^pdi\b|pre.?dispatch inspection/i.test(String(s.op || "").trim());
  const P = ((Array.isArray(after.steps) ? after.steps : []).find(isPdi) || {}).pdi, B = ((Array.isArray(before.steps) ? before.steps : []).find(isPdi) || {}).pdi || {};
  const users0 = (masters && Array.isArray(masters.users) ? masters.users : []).filter(Boolean), out0 = [];
  {/* owner 2026-12-14: "when final assembly starts, it should automatically start alerting qc team that PDI report is pending for so and so project number" */
    const fa = (p) => (Array.isArray(p.steps) ? p.steps : []).some((s) => s && s.g === "post" && /^(core|cavity) assembly/i.test(String(s.op || "").trim()) && (s.st || s.done));
    const Q = (((Array.isArray(after.steps) ? after.steps : []).find(isPdi)) || {}), q = Q.pdi || {};
    const late = pdiLate(Q.pe, istDay(now));
    if (fa(after) && !fa(before) && !q.qcAt && !q.sent && !q.ov) out0.push({ k: "pdi_due", to: [...qcTeam(users0), Q.who].filter(Boolean), text: `📋 ${pj}
Final assembly has started. PDI report pending${late ? ", " + late + " day" + (late > 1 ? "s" : "") + " late" : Q.pe ? ", due " + Q.pe.slice(8, 10) + "/" + Q.pe.slice(5, 7) : ""}: make it and mail it to Sales, then save Mailed to Sales in QC › PDI reports.` });
  }
  if (!P || now - Date.parse(P.at || 0) > 864e5) return out0;
  const users = (masters && Array.isArray(masters.users) ? masters.users : []).filter(Boolean), dep = (re) => users.filter((u) => re.test(String(u.dept || "").trim())).map((u) => u.name);
  const sales = [...users.filter((u) => u.role === "Sales").map((u) => u.name), ...dep(/^sales\b/i)], out = [], no = P.no ? " " + esc(P.no) : "";
  if (P.qcAt && P.qcAt !== B.qcAt && !P.sent) out.push({ k: "pdi_sales", to: sales.length ? sales : users.filter((u) => u.role === "Director").map((u) => u.name), text: `📋 ${pj}
PDI report${no} mailed to Sales by ${esc(P.qcBy || P.by || "QC")} on ${dm(P.qcAt)}${P.ref ? " (" + esc(P.ref) + ")" : ""}.
Send it to the customer, then save Sent to customer in QC › PDI reports. The mould cannot be dispatched before that.` });
  out.unshift(...out0);
  if (P.sent && P.sent !== B.sent) { const pdi = (after.steps || []).find(isPdi) || {}; out.push({ k: "pdi_sent", to: [...dep(/^stores?\b/i), P.qcBy, pdi.who].filter(Boolean), text: `✅ ${pj}
PDI report${no} sent to the customer on ${dm(P.sent)} by ${esc(P.sentBy || P.by || "")}. The mould can be dispatched.` }); }
  return out;
}

// India day (YYYY-MM-DD) and whole days a planned PDI day is past it (0 = not late)
const istDay = (now) => new Date(now + 5.5 * 36e5).toISOString().slice(0, 10);
export const pdiLate = (due, t) => (due && t && /^\d{4}-\d\d-\d\d/.test(due) && due.slice(0, 10) < t ? Math.round((Date.parse(t) - Date.parse(due.slice(0, 10))) / 864e5) : 0);
const qcTeam = (users) => users.filter((u) => /^(qc|qa|quality)\b/i.test(String(u.dept || "").trim())).map((u) => u.name);
// daily reminder (9:30 AM with the payments digest): every plan whose final assembly has started and whose PDI is not mailed to Sales yet,
// project numbers only, to the QC team and each plan's PDI person, until QC saves Mailed to Sales
export function pdiDueDaily(plans, masters, now = Date.now()) {
  const t = istDay(now);
  const users = ((masters && masters.users) || []).filter(Boolean), isPdi = (s) => s && s.g === "post" && /^pdi\b|pre.?dispatch inspection/i.test(String(s.op || "").trim()), L = [], who = new Set();
  (Array.isArray(plans) ? plans : []).forEach((p) => {
    if (!p || p.shut || !Array.isArray(p.steps)) return; const post = p.steps.filter((s) => s && s.g === "post");
    if (post.some((s) => /^dispatched$/i.test(String(s.op || "").trim()) && s.done)) return;
    if (!post.some((s) => /^(core|cavity) assembly/i.test(String(s.op || "").trim()) && (s.st || s.done))) return;
    const st = post.find(isPdi) || {}, q = st.pdi || {}; if (q.qcAt || q.sent || q.ov) return;
    const rfd = post.find((s) => /^ready for dispatch/i.test(String(s.op || "").trim())) || {}, d = String(st.pe || rfd.pe || rfd.ps || "").slice(0, 10), [, m, dd] = d.split("-"), late = pdiLate(d, t);
    L.push({ id: String(p.id || ""), d, late, t: `• ${esc(p.id)}${p.plant ? " · " + esc(p.plant) : ""}${late ? " · " + late + " day" + (late > 1 ? "s" : "") + " late" : dd ? " · due " + dd + "/" + m : ""}` }); if (st.who) who.add(st.who);
  });
  if (!L.length) return [];
  L.sort((a, b) => (a.d || "9").localeCompare(b.d || "9"));
  const nl = L.filter((x) => x.late).length;
  return [{ k: "pdi_due", to: [...new Set([...qcTeam(users), ...who])], text: `📋 PDI reports pending (final assembly started): ${L.length}${nl ? ", " + nl + " late" : ""}\n${L.slice(0, 25).map((x) => x.t).join("\n")}${L.length > 25 ? "\n+ " + (L.length - 25) + " more" : ""}\nMake each and mail it to Sales, then save Mailed to Sales in QC › PDI reports.` }];
}

// Maintenance requests: new -> maintenance team (and, at the same time, the raiser's HOD to confirm: never holds anything up);
// taken up / done / closed -> the raiser; "not fixed" from the raiser -> the maintenance team again.
function mntAlerts(before, after, masters, me) {
  const users = (masters && Array.isArray(masters.users) ? masters.users : []).filter(Boolean);
  const withRight = (k) => { const a = users.filter((u) => u.role !== "Admin" && userHas(u, k)).map((u) => u.name); return a.length ? a : users.filter((u) => u.role === "Admin").map((u) => u.name); };
  const was = before ? String(before.status || "") : "", st = String(after.status || ""), out = [], plant = after.plant ? ` · ${esc(after.plant)}` : "";
  const head = `<b>${after.type === "Breakdown" ? "Breakdown" : "Maintenance request"} MR-${esc(after.no)}</b>${plant}\n${esc(after.macName || after.area || "")}${after.prob ? "\n" + esc(String(after.prob).slice(0, 140)) : ""}`;
  const from = `${esc(after.by || "")}${after.dept ? " (" + esc(after.dept) + ")" : ""}`;
  if (!before && st === "Open") {
    out.push({ k: "mnt_new", to: withRight("mnt.edit"), text: `${after.urg === "Urgent" ? "🔴" : "🟡"} ${head}\nReported by ${from}${after.urg === "Urgent" ? ". Urgent." : "."}` });
    if (after.hod) out.push({ k: "mnt_hod", to: [after.hod], text: `🟡 ${head}\nReported by ${from}. Please confirm as HOD. Maintenance is already told and works on it.` });
  }
  const closedNow = !!after.closed && !(before && before.closed) && st !== "Cancelled";
  const mnt = [after.who, ...withRight("mnt.edit")];
  if (was !== st && st === "On hold") {
    const h = after.hold || {}, t = `⏸ ${head}\nPut on hold by ${esc(h.by || me || "")}${h.note ? ": " + esc(h.note) : "."}`;
    out.push({ k: "mnt_new", to: mnt, text: `${t}\nDo not work on it until it is resumed.` });
    if (after.by) out.push({ k: "my_mnt", to: [after.by], text: t });
  } else if (was !== st && st === "Cancelled") {
    const c = after.closed || {}, t = `✖ ${head}\nCancelled as not needed by ${esc(c.by || me || "")}${c.note ? ": " + esc(c.note) : "."}`;
    out.push({ k: "mnt_new", to: mnt, text: `${t}\nNo work needed.` });
    if (after.by) out.push({ k: "my_mnt", to: [after.by], text: t });
  } else if (was === "On hold" && was !== st) {
    out.push({ k: "mnt_new", to: mnt, text: `▶️ ${head}\nResumed by ${esc(me || "")}. Back with maintenance (${esc(st)}).` });
  } else if (was !== st) {
    if (st === "Working" && was === "Done" && after.nf) out.push({ k: "mnt_new", to: [after.who, ...withRight("mnt.edit")], text: `↩️ ${head}\nNot fixed, says ${esc(after.nf.by || after.by || "")}${after.nf.note ? ": " + esc(after.nf.note) : "."} Back to maintenance.` });
    else if (st === "Working" && after.by) out.push({ k: "my_mnt", to: [after.by], text: `🛠️ ${head}\nTaken up by ${esc(after.who || me || "maintenance")}.` });
    if (st === "Done" && after.by) out.push({ k: "my_mnt", to: [after.by], text: `✅ ${head}\nDone${after.who ? " by " + esc(after.who) : ""}${after.action ? ": " + esc(after.action) : "."}${after.cl ? "\nPlease check the work and close the request (or say Not fixed)." : ""}` });
  }
  if (closedNow && after.by) out.push({ k: "my_mnt", to: [after.by], text: `🔒 ${head}\nClosed by ${esc(after.closed.by || me || "")}${after.closed.note ? ": " + esc(after.closed.note) : "."}` });
  return out.map((a) => ({ ...a, to: [...new Set(a.to.filter((n) => n && n !== me))] })).filter((a) => a.to.length || a.k === "mnt_new");
}

// Employee applications (leave, short leave, gate pass) from the employee app or HR:
// a new one goes to the employee's HOD, HR (leave right lv.edit) and every Admin; HOD's approval tells HR; an approved gate pass tells the gate.
const KIND = { leave: "Leave", short: "Short leave", gate: "Gate pass", ot: "Overtime" };
const dmy = (d) => { const [y, m, dd] = String(d || "").split("-"); return dd ? `${dd}/${m}` : ""; };
// plant-wise HR: a user who works only in the other plant (or has no rights there) is not told
function worksIn(u, pl) {
  if (u.role === "Admin" || u.role === "Director") return true; pl = pl || "P1";
  const both = (u.plants || (["Accounts", "Purchase"].includes(u.role) || /^(hr|human resources?)$/i.test(String(u.dept || "").trim()) ? "both" : "own")) === "both" || !u.plant;
  if (!both && u.plant !== pl) return false;
  if (u.prights && typeof u.prights === "object" && Object.values(u.prights).some(Array.isArray)) return Array.isArray(u.prights[pl]) && u.prights[pl].length > 0;
  return true;
}
const hasIn = (u, k, pl) => worksIn(u, pl) && (u.prights && Array.isArray(u.prights[pl || "P1"]) ? u.prights[pl || "P1"].includes(k) : userHas(u, k));
function leaveAlerts(before, a, masters, me) {
  const users = (masters && Array.isArray(masters.users) ? masters.users : []).filter(Boolean);
  const hr = users.filter((u) => u.role !== "Admin" && hasIn(u, "lv.edit", a.plant)).map((u) => u.name), adm = users.filter((u) => u.role === "Admin").map((u) => u.name);
  const what = a.kind === "leave" ? `${esc(a.type === "L" ? "Leave" : a.type === "CO" ? "Comp off" : a.type || "")} ${dmy(a.from)}${a.to && a.to !== a.from ? " to " + dmy(a.to) : a.half ? " (half day)" : ""}${a.days != null ? ` · ${a.days} day${+a.days === 1 ? "" : "s"}` : ""}` : `${dmy(a.from)} ${esc(a.tFrom || "")} to ${esc(a.tTo || "")}${a.gpType ? " · " + esc(a.gpType) : ""}`;
  const head = `<b>${KIND[a.kind] || "Application"} LV-${esc(a.no)}</b>\n${esc(a.name || "")} (${esc(a.emp || "")})${a.dept ? ", " + esc(a.dept) : ""}\n${what}${a.reason ? "\n" + esc(String(a.reason).slice(0, 140)) : ""}`;
  const out = [], st = String(a.status || ""), was = before ? String(before.status || "") : "";
  if (!before && st === "Pending") out.push({ k: "lv_new", to: [a.hod, ...hr, ...adm], text: `🟡 ${head}\nWaiting for ${a.kind === "gate" ? "HOD or HR" : a.kind === "ot" ? (a.hod ? "HOD (" + esc(a.hod) + "). HR: for your information" : "HR") : a.type === "CO" ? "HR (comp off)" + (a.hod ? ". HOD: for your information" : "") : [a.hod ? "HOD (" + esc(a.hod) + ")" : "", "HR"].filter(Boolean).join(" and ")}.` });
  else if (before && st === "Pending" && a.hodOk && !before.hodOk) out.push({ k: "lv_new", to: hr, text: `🟡 ${head}\nApproved by HOD ${esc(a.hodOk.by || "")}. Waiting for HR.` });
  if (st === "Approved" && was !== "Approved" && a.kind === "gate") out.push({ k: "gp_gate", to: users.filter((u) => u.role !== "Admin" && hasIn(u, "gate.edit", a.plant)).map((u) => u.name), text: `🟢 ${head}\nApproved. Let them out and note the time.` });
  // overtime: once the HOD approves, HR checks it against the punch and enters the final time
  if (a.kind === "ot" && st === "Approved" && was === "Pending" && a.hodOk) out.push({ k: "lv_new", to: hr, text: `🟢 ${head}\nOvertime approved by HOD ${esc(a.hodOk.by || "")}. HR: check it against the punch and enter the final time (Leave & gate pass > Overtime check).` });
  if (was === "Approved" && st === "Cancelled") out.push({ k: "lv_new", to: [a.hod, ...hr], text: `⚪ ${head}\nCancelled by the employee.` });
  return out.map((x) => ({ ...x, to: [...new Set(x.to.filter((n) => n && n !== me))] })).filter((x) => x.to.length);
}

// salary advance (HOD and HR, then Admin or Director, then Accounts pay), kaizen (HOD + HR evaluate, then Admin / Director decide), anonymous feedback (HR of the plant, Director, Admin)
function hrAlerts(coll, before, a, masters, me) {
  const users = (masters && Array.isArray(masters.users) ? masters.users : []).filter(Boolean);
  const hrOf = (k) => users.filter((u) => u.role !== "Admin" && hasIn(u, k, a.plant)).map((u) => u.name), adm = users.filter((u) => u.role === "Admin").map((u) => u.name), dir = users.filter((u) => u.role === "Director").map((u) => u.name);
  const st = String(a.status || ""), was = before ? String(before.status || "") : "", out = [];
  if (coll === "adv") {
    const head = `<b>Salary advance ADV-${esc(a.no)}</b>\n${esc(a.name || "")} (${esc(a.emp || "")})${a.dept ? ", " + esc(a.dept) : ""}\n${inr(a.amt)}, recovered in ${esc(a.months)} month${+a.months === 1 ? "" : "s"}${a.reason ? "\n" + esc(String(a.reason).slice(0, 140)) : ""}${a.gName ? `\nAbove eligibility. Guarantor: ${esc(a.gName)} (${esc(a.gCode || "")})` : ""}`;
    // steps: HOD (if any) and HR, then the Admin or Director, then Accounts pay and close
    const hodHr = (x) => x && (!x.hod || x.hodOk) && x.hrOk;
    if (!before && st === "Pending") { const w = [a.hod && !a.hodOk ? "HOD (" + esc(a.hod) + ")" : "", a.hrOk ? "" : "HR"].filter(Boolean); out.push(w.length ? { k: "adv_new", to: [a.hod && !a.hodOk ? a.hod : "", ...(a.hrOk ? [] : hrOf("adv.edit"))], text: `🟡 ${head}\nWaiting for ${w.join(" and ")}.` } : { k: "adv_new", to: [...adm, ...dir], text: `🟡 ${head}\nWaiting for the Admin or Director.` }); }
    else if (st === "Pending" && hodHr(a) && !hodHr(before)) out.push({ k: "adv_new", to: [...adm, ...dir], text: `🟡 ${head}\nApproved by ${[a.hodOk ? "HOD " + esc(a.hodOk.by || "") : "", "HR " + esc((a.hrOk || {}).by || "")].filter(Boolean).join(" and ")}. Waiting for the Admin or Director.` });
    if (st === "Approved" && was !== "Approved") out.push({ k: "adv_new", to: users.filter((u) => u.role !== "Admin" && (hasIn(u, "acct.create", a.plant || "P1") || hasIn(u, "acct.edit", a.plant || "P1"))).map((u) => u.name), text: `🟢 ${head}\nApproved by ${esc((a.admOk || {}).by || "the Admin")}. Accounts: pay it and close it.` });
  } else if (coll === "kz") {
    const head = `<b>Kaizen KZ-${esc(a.no)}</b>: ${esc(a.title || "")}\n${esc(a.name || "")} (${esc(a.emp || "")})${a.dept ? ", " + esc(a.dept) : ""} · ${esc(a.cat || "")}`;
    if (!before && st === "Submitted") out.push({ k: "kz_new", to: [a.hod, ...hrOf("kz.edit")], text: `💡 ${head}\nNew kaizen: please evaluate.` });
    if (st === "Evaluated" && was !== "Evaluated") out.push({ k: "kz_new", to: [...adm, ...dir], text: `💡 ${head}\nEvaluated by HOD and HR. Waiting for your final approval.` });
  } else if (coll === "fb" && !before) out.push({ k: "fb_new", to: [...hrOf("fb.view"), ...dir, ...adm], text: `✉️ <b>Anonymous feedback FB-${esc(a.no)}</b> · ${esc(a.cat || "")}\n${esc(String(a.text || "").slice(0, 200))}` });
  return out.map((x) => ({ ...x, to: [...new Set(x.to.filter((n) => n && n !== me))] })).filter((x) => x.to.length);
}

// Daily payments digest from the open supplier bills the app last sent (each: sup, ref, due YYYY-MM-DD, bal, plant).
export function dueDigest(bills, today, soonDays = 3) {
  const B = (Array.isArray(bills) ? bills : []).filter((b) => b && +b.bal > 0.5 && /^\d{4}-\d{2}-\d{2}$/.test(String(b.due || "")));
  const soonEnd = new Date(today + "T00:00:00Z"); soonEnd.setUTCDate(soonEnd.getUTCDate() + soonDays); const se = soonEnd.toISOString().slice(0, 10);
  const over = B.filter((b) => b.due < today), soon = B.filter((b) => b.due >= today && b.due <= se);
  if (!over.length && !soon.length) return null;
  const bySup = (L) => { const m = new Map(); L.forEach((b) => { const o = m.get(b.sup) || { sup: b.sup, amt: 0, n: 0, due: b.due }; o.amt += +b.bal; o.n++; if (b.due < o.due) o.due = b.due; m.set(b.sup, o); }); return [...m.values()].sort((a, b) => b.amt - a.amt); };
  const dm = (d) => { const [y, m, dd] = d.split("-"); return `${dd}-${m}`; };
  const block = (L, max = 8) => { const S = bySup(L); return S.slice(0, max).map((o) => `• ${esc(o.sup)}: ${inr(o.amt)}${o.n > 1 ? ` (${o.n} bills)` : ""} · due ${dm(o.due)}`).join("\n") + (S.length > max ? `\n• …and ${S.length - max} more suppliers` : ""); };
  const sum = (L) => L.reduce((a, b) => a + +b.bal, 0);
  let t = `💰 <b>Supplier payments</b> · ${dm(today)}`;
  if (over.length) t += `\n\n<b>Overdue: ${inr(sum(over))}</b>\n${block(over)}`;
  if (soon.length) t += `\n\n<b>Due in the next ${soonDays} days: ${inr(sum(soon))}</b>\n${block(soon)}`;
  return t;
}

// the 8-character code in the link people tap to link their Telegram (no 0/O/1/I so it is easy to read)
export function linkCode(rand) { const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let s = ""; for (let i = 0; i < 8; i++) s += A[rand(A.length)]; return s; }
export const maskToken = (t) => { const s = String(t || ""); return s ? s.split(":")[0] + ":…" + s.slice(-4) : ""; };
export const tokenOk = (t) => /^\d{5,15}:[A-Za-z0-9_-]{30,60}$/.test(String(t || "").trim());

// Telegram Bot API call. Returns the result, or throws with Telegram's own description.
export async function tg(token, method, params = {}, ms = 8000) {
  const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(params), signal: AbortSignal.timeout(ms) });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) throw Object.assign(new Error(j.description || "Telegram error " + r.status), { code: j.error_code || r.status });
  return j.result;
}

// Design review after final data (owner 2027-01-02): due 48 hours after Sales SAVES the Final data date in Part B (pb.finAt), or the
// Revision data date when revised data comes later (pb.revAt, a new round); Thursdays ("our weekly off is on thursday") and the plant
// holidays are not counted. The Design HOD and Sales both sign it off. Alerts carry the project number only. Same rules as drAddH / drStart in app.html.
export const DR_FROM = "2027-01-02";
const DR_IST = 19800000, DR_OFF = 4;
const drOffDay = (d, H) => new Date(d + "T00:00:00Z").getUTCDay() === DR_OFF || H.has(d);
export function drAddH(iso, h, hol) {
  const H = hol instanceof Set ? hol : new Set(Array.isArray(hol) ? hol : []); let t = Date.parse(iso) + DR_IST, left = h * 36e5; if (!Number.isFinite(t)) return "";
  for (let i = 0; i < 90 && left > 0; i++) { const d = new Date(t).toISOString().slice(0, 10), e = Date.parse(d + "T00:00:00Z") + 864e5; if (drOffDay(d, H)) { t = e; continue; } const k = Math.min(left, e - t); t += k; left -= k; }
  return new Date(t - DR_IST).toISOString();
}
export function drStartOf(j) {
  const pb = (j && j.pb) || {}; if (!pb.final) return ""; const f = pb.finAt || String(pb.final).slice(0, 10) + "T04:00:00.000Z", r = pb.rev && pb.revAt ? pb.revAt : "";
  return r && r > f ? r : f;
}
const drOpenJob = (j) => !!j && !(j.pb && j.pb.actual) && !["Completed", "Cancelled", "On hold"].includes(String(j.status || ""));
const drPassed = (c) => !!c && (c.res === "pass" || c.res === "passp") && !!c.sDes && !!c.sSal && c.sDes.res === c.res && c.sSal.res === c.res;
const drWhen = (iso) => { const d = new Date(Date.parse(iso) + DR_IST); return isNaN(d) ? "" : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getUTCDay()] + " " + d.toISOString().slice(8, 10) + "/" + d.toISOString().slice(5, 7) + " " + d.toISOString().slice(11, 16); };
const drIsHod = (u) => ["Department head", "HOD", "Checker"].includes(String(u.role || ""));
export function drTeam(masters) {
  const users = (masters && Array.isArray(masters.users) ? masters.users : []).filter((u) => u && u.name && !u.off && !u.disabled);
  const dep = (re, hod) => users.filter((u) => re.test(String(u.dept || "").trim()) && (!hod || drIsHod(u))).map((u) => u.name);
  let des = dep(/design/i, true); if (!des.length) des = dep(/design/i);
  const sales = [...new Set([...users.filter((u) => u.role === "Sales").map((u) => u.name), ...dep(/^sales\b/i)])];
  const boss = users.filter((u) => u.role === "Director").map((u) => u.name), admin = users.filter((u) => u.role === "Admin").map((u) => u.name);
  const plan = users.filter((u) => u.role !== "Admin" && Array.isArray(u.rights) && u.rights.includes("ppl.create")).map((u) => u.name);
  return { des, sales, boss, admin, plan, cam: dep(/vmc|cam|prog|machin/i, true), qc: dep(/^(qc|qa|quality)\b/i, true) };
}
const drHead = (no, plant) => `🔎 <b>Project ${esc(String(no || "").toUpperCase())}</b>${plant ? " · " + esc(plant) : ""}`;
// the Final data (or Revision data) date saved: the review team is told when it is due
export function drJobAlerts(before, after, masters, me, hol) {
  if (!after || !drOpenJob(after)) return [];
  const st = drStartOf(after); if (!st || st.slice(0, 10) < DR_FROM || st === drStartOf(before)) return [];
  const T = drTeam(masters), rv = !!(after.pb && after.pb.revAt === st), due = drAddH(st, 48, hol);
  return tidyAlerts([{ k: "dr_due", to: [...T.des, ...T.sales, ...T.plan, ...T.cam, ...T.qc], text: `${drHead(after.no, after.plant)}\n${rv ? "Revised data from the customer saved: a new design review round" : "Final data saved: design review"} is due by ${drWhen(due)} (48 hours, Thursdays and holidays not counted).\nThe Design HOD and Sales sign it off in Projects › Design review. Plate work waits for it.` }], me);
}
// a review saved: problem in the customer's data -> Sales + Directors; one side signed -> the other side; passed -> planner, Sales, CAM / VMC HOD
export function drAlerts(before, after, masters, me) {
  if (!after || !after.st) return [];
  const b = before && before.st === after.st ? before : {}, T = drTeam(masters), h = drHead(after.id, after.plant), out = [];
  if (after.res === "prob" && b.res !== "prob") out.push({ k: "dr_prob", to: [...T.sales, ...T.boss], text: `${h}\n⛔ Design review found a problem in the customer's data${after.why ? ": " + esc(String(after.why).slice(0, 200)) : "."}\nSales: ask the customer. When the revised data comes, save the Revision data date in the project (Part B): a new 48-hour review starts.` });
  if (drPassed(after) && !drPassed(b)) out.push({ k: "dr_pass", to: [...T.plan, ...T.sales, ...T.cam, ...T.des], text: `${h}\n✅ Design review ${after.res === "passp" ? "passed with points" : "passed"}: signed by ${esc(after.sDes.by)} (Design HOD) and ${esc(after.sSal.by)} (Sales).\nPlate programming and machining can start.${after.res === "passp" ? "\nOpen points: " + esc((after.pts || []).filter((p) => p && !p.c).map((p) => p.t).join("; ").slice(0, 300)) : ""}` });
  else {
    const fresh = (k) => after[k] && after[k].res === after.res && !(b[k] && b[k].at === after[k].at);
    if (fresh("sDes") && !(after.sSal && after.sSal.res === after.res)) out.push({ k: "dr_sign", to: T.sales, text: `${h}\n✍ Design HOD ${esc(after.sDes.by)} signed the design review. Waiting for the Sales sign (Projects › Design review).` });
    if (fresh("sSal") && !(after.sDes && after.sDes.res === after.res)) out.push({ k: "dr_sign", to: T.des, text: `${h}\n✍ Sales (${esc(after.sSal.by)}) signed the design review. Waiting for the Design HOD sign (Projects › Design review).` });
  }
  return tidyAlerts(out, me);
}
// run with the MY ZT alert run (every 15 minutes, netlify/functions/ess-alerts.mjs): reviews whose "12 hours left" or "48 hours over" moment
// fell between the last run and this one. No mark is written: the time window itself makes each alert go once.
export function drTimeAlerts(jobs, revs, masters, hol, from, to) {
  const R = new Map((Array.isArray(revs) ? revs : []).filter((r) => r && r.id).map((r) => [String(r.id).toUpperCase(), r])), T = drTeam(masters), out = [];
  (Array.isArray(jobs) ? jobs : []).forEach((j) => {
    if (!drOpenJob(j)) return; const st = drStartOf(j); if (!st || st.slice(0, 10) < DR_FROM) return;
    const r = R.get(String(j.no || "").toUpperCase()), cur = r && r.st === st ? r : null; if (drPassed(cur) || (cur && cur.res === "prob")) return;
    const due = Date.parse(drAddH(st, 48, hol)), w = due - 12 * 36e5, h = drHead(j.no, j.plant);
    if (w > from && w <= to && due > to) out.push({ k: "dr_due", to: [...T.des, ...T.sales], text: `${h}\n⏳ Design review: 12 hours left (due ${drWhen(new Date(due).toISOString())}). The Design HOD and Sales sign it off in Projects › Design review.` });
    if (due > from && due <= to) out.push({ k: "dr_late", to: [...T.des, ...T.sales, ...T.boss, ...T.admin], text: `${h}\n⏱ Design review not signed off in 48 hours (due ${drWhen(new Date(due).toISOString())}). Plate work is waiting for it.` });
  });
  return tidyAlerts(out, null);
}
