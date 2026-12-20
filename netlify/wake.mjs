// Let the database sleep when nothing is going on (Netlify bills database compute for every hour it is awake; it sleeps after a few
// quiet minutes and wakes on the next query). 2026-12-20 it was awake day and night: the MY ZT alerts ran every 5 minutes and every
// MY ZT phone app asked "anything new?" every 15 minutes, all through the night and on Sundays.
// Alerts stay on 24 x 7 (owner 2026-12-20: night shift and Sunday alerts must keep working). They are only skipped when nothing could
// have changed: no data was written since the last run and the day (or the Friday 10 am payout note) did not turn.
// "When was data last written" is kept in Netlify Blobs, not in the database, so checking it does not wake the database.
// Without Blobs (tests, local run) every check simply goes to the database as before.
import { getStore } from "@netlify/blobs";

const IST = 5.5 * 3600e3;
const istDay = (t) => new Date(t + IST).toISOString().slice(0, 10);
const istHour = (t) => +new Date(t + IST).toISOString().slice(11, 13);
const istDow = (t) => new Date(t + IST).getUTCDay();

let st;
const store = () => { if (st === false) return null; try { return st || (st = getStore("zt-wake")); } catch { st = false; return null; } };

// { w: last data write (ms), run: { at: start of the last alerts run, news: last run that could have found news with no write } }, or null
export async function wakeState() {
  const s = store(); if (!s) return null;
  try { const [w, run] = await Promise.all([s.get("w", { type: "json" }), s.get("run", { type: "json" })]); return { w: (w && +w.at) || 0, run: run || null }; }
  catch (e) { console.error("wake", e && e.message); return null; }
}
// someone saved something (any POST to the ERP or MY ZT): at most one Blobs write a minute from one running function
let lastMark = 0;
export function markWrite(now = Date.now()) {
  if (now - lastMark < 60000) return Promise.resolve(false); lastMark = now;
  const s = store(); if (!s) return Promise.resolve(false);
  return s.setJSON("w", { at: now }).then(() => true, (e) => { console.error("wake", e && e.message); return false; });
}
export async function setRun(run) { const s = store(); if (!s) return; try { await s.setJSON("run", run); } catch (e) { console.error("wake", e && e.message); } }

// Must the MY ZT alerts run now? "" = no, nothing could be new. Writes are marked up to a minute late, hence the 2-minute margin.
export function alertsDue(now, w, run) {
  if (!run || !run.at) return "first";
  if (w && w >= run.at - 120000) return "write";
  if (istDay(now) !== istDay(run.at)) return "day"; // RCA due today / tomorrow / overdue turn at midnight
  if (istDow(now) === 5 && istHour(now) >= 10 && !(istDay(run.at) === istDay(now) && istHour(run.at) >= 10)) return "friday"; // payout estimate note
  if (now - run.at > 6 * 3600e3) return "backstop";
  return "";
}
// May the phone app's "anything new?" be answered "nothing" without the database? Only when nothing was written and no alerts run
// could have found news for the last QUIET_MS: every phone that asked in that time already got any news.
export const QUIET_MS = 40 * 60000;
export function appQuiet(now, w, run) {
  if (!w || !run || !run.at) return false;
  return now - Math.max(w, run.news || 0) > QUIET_MS;
}

// PC activity minutes of an idle PC, kept aside until its next push with use (netlify/pcact.mjs), by key hash
let ps;
export function pcaHeld() {
  if (ps === false) return null;
  try { ps = ps || getStore("zt-pca-held"); } catch { ps = false; return null; }
  return { get: async (k) => { const v = await ps.get(k, { type: "json" }); return Array.isArray(v) ? v : null; }, set: (k, v) => ps.setJSON(k, v), del: (k) => ps.delete(k) };
}
