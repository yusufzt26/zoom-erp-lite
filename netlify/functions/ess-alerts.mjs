// MY ZT alerts on the phone from the MY ZT website (Web Push), every 15 minutes, day and night, Sundays too: leave / advance / kaizen /
// machine report results, RCA allotted or due, HR notices, salary slips. The Android app checks for itself (GET /api/ess/news?ch=app).
// A run that could find nothing new (no data written since the last run, same day) is skipped without touching the database, so the
// database can sleep at night when nobody is working (netlify/wake.mjs). Was every 5 minutes until 2026-12-20, which kept it awake.
import { essNewsRun, drTimeRun } from "./api.mjs";
import { wakeState, setRun, alertsDue } from "../wake.mjs";

export default async () => {
  const now = Date.now(); const W = await wakeState();
  const why = W ? alertsDue(now, W.w, W.run) : "no-store";
  if (!why) return;
  try {
    const r = await essNewsRun(); if (r.sent) console.log("ess-alerts", why, JSON.stringify(r));
    // design reviews (owner 2027-01-02): 12 hours left / not signed off in 48 hours, since the last run
    try { const n = await drTimeRun(W && W.run && W.run.at, now); if (n) console.log("dr-time", n); } catch (e) { console.error("dr-time", e && e.message); }
    if (W) await setRun({ at: now, news: why === "write" ? (W.run && W.run.news) || 0 : now });
  } catch (e) { console.error("ess-alerts", e && e.message); }
};

export const config = { schedule: "*/15 * * * *" };
