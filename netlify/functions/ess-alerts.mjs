// MY ZT alerts on the phone from the MY ZT website (Web Push), every 5 minutes: leave / advance / kaizen / machine report results,
// RCA allotted or due, HR notices, salary slips. The Android app checks for itself (GET /api/ess/news?ch=app).
import { essNewsRun } from "./api.mjs";

export default async () => {
  try { const r = await essNewsRun(); if (r.sent) console.log("ess-alerts", JSON.stringify(r)); }
  catch (e) { console.error("ess-alerts", e && e.message); }
};

export const config = { schedule: "*/5 * * * *" };
