// node test/rankmonth.test.mjs : MY ZT rank starts afresh on the 1st of every month + cumulative (April-March) rank kept apart
// (owner 2027-01-02 "ranking not getting update for fresh month automatically", "it should get reset automatically for the month on 1st of every month",
// "and cumulative results will be different")
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { fyMonths, ytdRank } from "../netlify/ess.mjs";
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8"), ess = readFileSync(new URL("../netlify/ess.mjs", import.meta.url), "utf8");
assert.deepEqual(fyMonths("2027-01"), ["2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12", "2027-01"]);
assert.deepEqual(fyMonths("2026-04"), ["2026-04"]); assert.equal(fyMonths("2027-03").length, 12);
const per = [[{ id: "a", score: 90 }, { id: "b", score: 60 }], [{ id: "a", score: 40 }, { id: "b", score: 80 }, { id: "c", score: 99, has: false }], [{ id: "b", score: 70 }]];
assert.deepEqual(ytdRank(per, "b"), { rank: 1, of: 2, gap: 0, top: 50, avg: 68, n: 3, score: 70 }, "months averaged, ranked; a month with no attendance record is left out");
assert.equal(ytdRank(per, "a").rank, 2); assert.equal(ytdRank(per, "c"), null);
// server: one read for last month, this month and the year so far
assert.ok(ess.includes("ytd: yr && { from: fy[0]") && ess.includes("plantScoresMany(e.plant || \"P1\", ms, String(e.id))"), "ess/rank sends the cumulative rank");
// phone: no more showing last month's rank until 3 days are marked; a fresh-start card; the year-so-far line
assert.ok(!my.includes("c.days<3") && my.includes("New month, fresh start") && my.includes("Year so far ("), "new month shows its own rank from the 1st");
// an app left open (or in the phone's background) moves to the new month by itself
assert.ok(my.includes('if(m&&D&&D.today&&m===D.today.slice(0,7))m="";'), "load asks for the server's this month when this month was on screen");
assert.ok(/visibilitychange[\s\S]{0,200}newDay\(\)/.test(my) && /setInterval\(\(\)=>\{if\(TOK&&!document\.hidden&&newDay\(\)/.test(my), "a new day reloads (no server call until the day changes)");
console.log("rankmonth ok");
