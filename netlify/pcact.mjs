// PC activity (owner 2026-12-14): office PCs run the small ZT-Activity program (tools/pc-activity). Every minute the PC is in use it notes the
// program in front, its window title and whether the person was idle (no mouse / keyboard for 5 minutes), and every 5 minutes sends those
// minutes here (/pca/push, netlify/functions/pca.mjs) with its link key (sync_keys kind 'pca', one per PC; the key's label is the PC name).
// No keystrokes, no screenshots. Admin only: Users & rights > PC activity (/api/pca) and the owner's Claude (pc_activity tool).
import { randomBytes, createHash } from "node:crypto";

export const PCA_MAX = 1_500_000; // bytes in one push
export const KEEP_DAYS = 90;
const sha = (t) => createHash("sha256").update(t).digest("hex");
const text = (body, status = 200) => new Response(body, { status, headers: { "content-type": "text/plain", "cache-control": "no-store" } });
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const IST = 330 * 60000;

// ---------- pure helpers (test/pcact.test.mjs) ----------
// "2026-12-14T14:05:31+05:30" -> "2026-12-14 14:05" in Indian time (null if not a time, or more than 10 minutes in the future / 35 days old)
export function istMin(t, now = Date.now()) {
  const ms = Date.parse(String(t || "")); if (!Number.isFinite(ms)) return null;
  if (ms > now + 10 * 60000 || ms < now - 35 * 86400000) return null;
  return new Date(ms + IST).toISOString().slice(0, 16).replace("T", " ");
}
export function cleanMins(arr, now = Date.now()) {
  const seen = new Map();
  for (const x of Array.isArray(arr) ? arr.slice(0, 20000) : []) {
    const at = istMin(x && x.t, now); if (!at) continue;
    seen.set(at, { at, usr: String(x.u || "").slice(0, 60), app: String(x.a || "").toLowerCase().replace(/^.*[\\/]/, "").slice(0, 80), title: String(x.w || "").replace(/[\u0000-\u001f]/g, " ").slice(0, 160), idle: !!x.i });
  }
  return [...seen.values()];
}
const APPS = { "chrome.exe": "Chrome", "msedge.exe": "Edge", "firefox.exe": "Firefox", "opera.exe": "Opera", "brave.exe": "Brave", "iexplore.exe": "Internet Explorer",
  "tally.exe": "Tally", "tallyprime.exe": "Tally", "excel.exe": "Excel", "winword.exe": "Word", "powerpnt.exe": "PowerPoint", "outlook.exe": "Outlook", "olk.exe": "Outlook",
  "acad.exe": "AutoCAD", "sldworks.exe": "SolidWorks", "ugraf.exe": "NX", "nx.exe": "NX", "creo.exe": "Creo", "xtop.exe": "Creo", "powermill.exe": "PowerMill", "mastercam.exe": "Mastercam",
  "explorer.exe": "File Explorer", "whatsapp.exe": "WhatsApp", "whatsapp.root.exe": "WhatsApp", "telegram.exe": "Telegram", "anydesk.exe": "AnyDesk", "teamviewer.exe": "TeamViewer",
  "notepad.exe": "Notepad", "acrord32.exe": "PDF (Acrobat)", "acrobat.exe": "PDF (Acrobat)", "zoom.exe": "Zoom", "ms-teams.exe": "Teams", "teams.exe": "Teams", "vlc.exe": "VLC video",
  "lockapp.exe": "Locked", "(locked)": "Locked", "": "Unknown" };
const BROWSERS = new Set(["chrome.exe", "msedge.exe", "firefox.exe", "opera.exe", "brave.exe", "iexplore.exe"]);
const SITES = [[/youtube/i, "YouTube"], [/whatsapp/i, "WhatsApp Web"], [/gmail|inbox \(\d+\)/i, "Gmail"], [/facebook/i, "Facebook"], [/instagram/i, "Instagram"],
  [/zt-erp|zoom-erp-lite|zoom technologies - zt/i, "ZT-ERP"], [/netflix|hotstar|primevideo|prime video|jiocinema/i, "Movies / OTT"], [/cricbuzz|espncricinfo/i, "Cricket"],
  [/amazon|flipkart|myntra|meesho/i, "Shopping"], [/linkedin/i, "LinkedIn"], [/indiamart|tradeindia/i, "IndiaMART"], [/google sheets|google docs|google drive/i, "Google Docs/Sheets"],
  [/claude/i, "Claude"], [/chatgpt|gemini/i, "AI chat"], [/news|times of india|ndtv|aaj tak/i, "News"], [/gst|e-way|ewaybill|einvoice|incometax|traces/i, "GST / tax portals"], [/bank|netbanking|kotak|sbi|hdfc|icici/i, "Net banking"]];
// a readable name for one minute: "Excel", "Chrome: YouTube", "Chrome: (page title)"
export function labelOf(app, title) {
  const a = String(app || "").toLowerCase(), base = APPS[a] || a.replace(/\.exe$/, "") || "Unknown";
  if (!BROWSERS.has(a)) return base;
  const t = String(title || "").replace(/\s+[-–—]\s+(google chrome|microsoft\u200b? ?edge|mozilla firefox|opera|brave)$/i, "").replace(/\s+and \d+ more pages?$/i, "").trim();
  const s = SITES.find(([re]) => re.test(t)); if (s) return base + ": " + s[1];
  const site = t.split(/\s+[-–|—]\s+/).pop().trim();
  return base + ": " + (site ? site.slice(0, 40) : "other pages");
}
// minutes of one PC on one day -> start, end, active / idle minutes, top activities, per hour
export function summarize(rows, top = 8) {
  const out = { minutes: rows.length, active: 0, idle: 0, first: "", last: "", users: [], apps: [], hours: {} };
  if (!rows.length) return out;
  const apps = new Map(), users = new Set();
  for (const r of rows) {
    const hm = String(r.at).slice(11, 16), h = hm.slice(0, 2); if (!out.first || hm < out.first) out.first = hm; if (hm > out.last) out.last = hm;
    const H = (out.hours[h] = out.hours[h] || { active: 0, idle: 0 });
    const lab = labelOf(r.app, r.title), off = r.idle || lab === "Locked";
    if (off) { out.idle++; H.idle++; } else { out.active++; H.active++; apps.set(lab, (apps.get(lab) || 0) + 1); }
    if (r.usr) users.add(r.usr);
  }
  out.users = [...users];
  out.apps = [...apps].sort((x, y) => y[1] - x[1]).slice(0, top).map(([name, min]) => ({ name, min }));
  return out;
}
export const hhmm = (m) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;

// ---------- the PC side: /pca/ping and /pca/push ----------
// held: minutes of a PC that was only idle (left on at night, locked), kept aside in Netlify Blobs by the hash of its key ({ get, set, del },
// netlify/wake.mjs), so a PC left on all night no longer wakes the database every 5 minutes (2026-12-20: ~4 PCs did, all night). They go
// into the database with the PC's next push that has a minute of use (or 8 hours on), and only if the key is valid then. No held = as before.
export const HOLD_MAX = 7 * 24 * 60, HOLD_HOURS = 8;
const offMin = (m) => m.idle || labelOf(m.app, m.title) === "Locked";
export async function pcaDevice(pool, req, held = null) {
  const url = new URL(req.url), path = url.pathname.replace(/^\/pca\/?/i, "").replace(/\/$/, "").toLowerCase();
  const q = async (t, p = []) => (await pool.query(t, p)).rows;
  const key = String(req.headers.get("x-sync-key") || "").trim();
  if (!key || key.length > 200) return text("Key missing", 401);
  let b = null, hk = "", old = null;
  if (held && path === "push" && req.method === "POST") {
    if (Number(req.headers.get("content-length") || 0) > PCA_MAX) return text("Too big", 413);
    try { b = JSON.parse(await req.text()); } catch { return text("Bad data", 400); }
    const raw = Array.isArray(b && b.mins) ? b.mins : [], mins = cleanMins(raw); hk = sha(key);
    try { old = await held.get(hk); } catch { old = null; }
    const first = old && old.length ? Date.parse(old[0].t) : Date.now();
    if (mins.length && mins.every(offMin) && Date.now() - first < HOLD_HOURS * 3600e3) {
      try { await held.set(hk, (old || []).concat(raw).slice(-HOLD_MAX)); return json({ ok: true, saved: mins.length, held: true }); } catch { /* Blobs failed: save as before */ }
    }
    if (old && old.length) b = { ...b, mins: old.concat(raw) };
  }
  const k = (await q("UPDATE sync_keys SET last_used_at=NOW(), last_pc=$2 WHERE key_hash=$1 AND NOT revoked AND kind='pca' RETURNING id,label", [sha(key), String(req.headers.get("x-sync-pc") || "").slice(0, 80)]))[0];
  if (!k) { if (old && old.length) { try { await held.del(hk); } catch {} } return text("This PC's key is not valid or was stopped. Make a new setup code in ZT-ERP > Users & rights > PC activity.", 401); }
  if (path === "ping") return text("Key works for PC: " + k.label);
  if (path !== "push" || req.method !== "POST") return text("Not found", 404);
  if (!b) { if (Number(req.headers.get("content-length") || 0) > PCA_MAX) return text("Too big", 413);
    try { b = JSON.parse(await req.text()); } catch { return text("Bad data", 400); } }
  const mins = cleanMins(b && b.mins);
  if (mins.length) {
    await q(`INSERT INTO pc_min(kid,at,usr,app,title,idle) SELECT $1, x.at::timestamp, x.usr, x.app, x.title, x.idle FROM jsonb_to_recordset($2::jsonb) AS x(at text, usr text, app text, title text, idle boolean)
      ON CONFLICT (kid,at) DO UPDATE SET usr=EXCLUDED.usr, app=EXCLUDED.app, title=EXCLUDED.title, idle=EXCLUDED.idle`, [Number(k.id), JSON.stringify(mins)]);
  }
  if (old && old.length) { try { await held.del(hk); } catch {} }
  if (Math.random() < 0.02) await q(`DELETE FROM pc_min WHERE at < NOW() - INTERVAL '${KEEP_DAYS} days'`);
  return json({ ok: true, saved: mins.length, pc: k.label });
}

// ---------- reports (ERP page and Claude) ----------
const todayIST = () => new Date(Date.now() + IST).toISOString().slice(0, 10);
const dayOk = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ""));
export async function pcKeys(q) {
  return (await q("SELECT id,label,person,created_by,created_at,last_used_at,last_pc,revoked FROM sync_keys WHERE kind='pca' ORDER BY revoked, label, id")).map((r) => ({ ...r, id: Number(r.id) }));
}
export async function pcDay(q, day, kid = null) {
  day = dayOk(day) ? day : todayIST();
  const keys = await pcKeys(q), want = kid ? keys.filter((k) => k.id === Number(kid)) : keys;
  const rows = await q("SELECT kid, to_char(at,'YYYY-MM-DD HH24:MI') AS at, usr, app, title, idle FROM pc_min WHERE at >= $1::date AND at < $1::date + 1" + (kid ? " AND kid=$2" : "") + " ORDER BY at", kid ? [day, Number(kid)] : [day]);
  const by = new Map(); for (const r of rows) { const k = Number(r.kid); if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
  const pcs = want.filter((k) => !k.revoked || by.has(k.id)).map((k) => {
    const s = summarize(by.get(k.id) || [], kid ? 20 : 6);
    const o = { id: k.id, pc: k.label, person: k.person || "", windows_pc: k.last_pc || "", last_seen: k.last_used_at, start: s.first, end: s.last, active_min: s.active, idle_min: s.idle, active: hhmm(s.active), idle: hhmm(s.idle), users: s.users, top: s.apps };
    if (kid) { o.hours = s.hours; o.titles = topTitles(by.get(k.id) || []); }
    return o;
  });
  return { day, pcs };
}
function topTitles(rows) {
  const m = new Map();
  for (const r of rows) if (!r.idle && r.title) { const t = labelOf(r.app, "") + " | " + r.title; m.set(t, (m.get(t) || 0) + 1); }
  return [...m].sort((x, y) => y[1] - x[1]).slice(0, 25).map(([t, min]) => ({ window: t, min }));
}
// several days for one PC or all: total active / idle per PC and the top activities over the period
export async function pcRange(q, from, to, kid = null) {
  if (!dayOk(from) || !dayOk(to) || from > to) throw new Error("Give from and to dates as YYYY-MM-DD");
  const keys = await pcKeys(q);
  const rows = await q("SELECT kid, to_char(at,'YYYY-MM-DD HH24:MI') AS at, usr, app, title, idle FROM pc_min WHERE at >= $1::date AND at < $2::date + 1" + (kid ? " AND kid=$3" : "") + " ORDER BY at LIMIT 400000", kid ? [from, to, Number(kid)] : [from, to]);
  const by = new Map(); for (const r of rows) { const k = Number(r.kid); if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
  return { from, to, pcs: keys.filter((k) => by.has(k.id) && (!kid || k.id === Number(kid))).map((k) => {
    const R = by.get(k.id), s = summarize(R, 10), days = new Set(R.map((r) => r.at.slice(0, 10)));
    return { id: k.id, pc: k.label, person: k.person || "", days_used: days.size, active: hhmm(s.active), idle: hhmm(s.idle), active_min: s.active, idle_min: s.idle, users: s.users, top: s.apps };
  }) };
}

// ---------- /api/pca (Admin): report + one key per PC; person = name of who uses the PC (owner 2026-12-14) ----------
const pName = (v) => String(v || "").trim().replace(/\s+/g, " ").slice(0, 60);
export async function pcaApi(pool, me, m, req, url) {
  const q = async (t, p = []) => (await pool.query(t, p)).rows;
  const site = (process.env.URL || url.origin).replace(/\/$/, "");
  if (m === "GET") {
    const kid = Number(url.searchParams.get("pc") || 0) || null, day = url.searchParams.get("day") || todayIST();
    return json({ site, today: todayIST(), keys: await pcKeys(q), ...(await pcDay(q, day, kid)) });
  }
  let b = {}; try { b = await req.json(); } catch { b = {}; }
  if (b.action === "new") {
    const n = await q("SELECT COUNT(*)::int AS n FROM sync_keys WHERE NOT revoked AND kind='pca'"); if (n[0].n >= 60) return json({ error: "There are already 60 PCs. Stop one you do not use first." }, 400);
    const label = String(b.label || "").trim().replace(/\s+/g, " ").slice(0, 60);
    if (!label) return json({ error: "Type a name for the PC, e.g. Accounts-P2" }, 400);
    if ((await q("SELECT 1 FROM sync_keys WHERE kind='pca' AND NOT revoked AND lower(label)=lower($1)", [label])).length) return json({ error: "A PC with that name is already working. Stop it first or use another name." }, 400);
    const secret = randomBytes(24).toString("base64url"), person = pName(b.person);
    await q("INSERT INTO sync_keys(key_hash,label,created_by,kind,person) VALUES($1,$2,$3,'pca',$4)", [sha(secret), label, me, person]);
    const code = "ZTA1." + Buffer.from(site).toString("base64url") + "." + secret;
    return json({ ok: true, code, label, keys: await pcKeys(q) });
  }
  if (b.action === "person") { await q("UPDATE sync_keys SET person=$2 WHERE id=$1 AND kind='pca'", [Number(b.id) || 0, pName(b.person)]); return json({ ok: true, keys: await pcKeys(q) }); }
  if (b.action === "revoke") { await q("UPDATE sync_keys SET revoked=TRUE WHERE id=$1 AND kind='pca'", [Number(b.id) || 0]); return json({ ok: true, keys: await pcKeys(q) }); }
  return json({ error: "Unknown action" }, 400);
}
