// node test/handoff.test.mjs : plan step hand-off alert + "Not really done" send-back + programmer screen gaps (owner 2026-12-14
// "yes" to the programmer / VMC HOD review; "what if someone fakes it, for previous step done").
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ALERTS, alertsFor, planAlerts } from "../netlify/telegram.mjs";
import { ALERT_VIEW } from "../netlify/push.mjs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const api = readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8");

// alerts exist, open Project planning, server watches plan saves and reads the plan before the save
for (const k of ["ppl_ready", "ppl_back"]) { assert.ok(ALERTS.some((a) => a.k === k && a.who === "named"), k); assert.equal(ALERT_VIEW[k], "ppl"); }
assert.ok(api.includes('"plans", "adv", "kz", "jobs"].includes(c.coll)') && api.includes("'adv','kz','plans') AND id"), "server watches plans");

const now = Date.parse("2026-12-14T10:00:00Z"), at = "2026-12-14T09:59:00.000Z";
const before = { id: "ZT2450", plant: "P1", ho: [{ id: "old", at: "2026-12-10T09:00:00Z", to: ["Ravi"], n: "x", st: [] }], nrd: [] };
const after = { ...before, ho: [...before.ho, { id: "s1@" + at, at, by: "Santosh", sid: "s1", n: "Programming · Core", to: ["Ravi", "Santosh"], st: [{ id: "s2", n: "VMC roughing · Core", who: "Ravi", mac: "VMC-3", ps: "2026-12-15" }] }],
  nrd: [{ id: "s0@" + at, at, by: "Ravi", sid: "s0", n: "Colour coding data", who: "Asha", on: "2026-12-14", hod: "Vishwas", why: "Core inserts missing" }] };
const A = planAlerts(before, after, "Santosh", now);
assert.equal(A.length, 2, "one hand-off + one send-back, old entry not repeated");
assert.equal(A[0].k, "ppl_ready"); assert.deepEqual(A[0].to, ["Ravi"], "not to the person who marked done");
assert.ok(A[0].text.includes("VMC roughing · Core on VMC-3") && A[0].text.includes("15/12") && A[0].text.includes("Not really done"), A[0].text);
assert.equal(A[1].k, "ppl_back"); assert.deepEqual(A[1].to, ["Asha", "Vishwas"]); assert.ok(A[1].text.includes("Core inserts missing"));
assert.deepEqual(planAlerts(null, after, "x", now), [], "no before = no alert (first save / replay)");
assert.deepEqual(planAlerts(after, after, "x", now), [], "saved again = no alert");
assert.deepEqual(planAlerts(before, after, "x", now + 2 * 864e5), [], "older than a day = no alert");
assert.equal(alertsFor("plans", before, after, { users: [] }, "Santosh").length, 2, "alertsFor routes plans");

// app: hand-off on every save, bulk saves skipped, send-back reopens and logs, counts, Home, first tab, next step / machine
assert.ok(app.includes("try{pplHandOff(p)}catch(e){console.error(e)}try{pplFlowSaved(p)}"), "hand-off worked out on every plan save");
assert.ok(app.includes("if(!nd.length||nd.length>6)return;"), "bulk Done (Data check) sends no hand-off");
assert.ok(app.includes('y.done="";y.doneBy="";pplLog(p,`Sent back as not really done:'), "send-back reopens the step and logs it");
assert.ok(app.includes("data-pplnrd=") && app.includes("pplDoneOk(s)&&me&&key(y.doneBy)!==key(me.name)"), "Not really done? only for the next person / HOD / planner, not your own");
assert.ok(app.includes('title="Steps this person marked Done that the next person sent back as not really done">Sent back</th>'), "People tab column");
assert.ok(app.includes("sent back as not really done`,`In the last 30 days"), "My score line");
assert.ok(app.includes('add(due,"My plan steps due"') && app.includes('"Plan steps ready for you"') && app.includes('"Plan steps sent back to you"'), "Home Your work shows plan steps");
assert.ok(app.includes('const pplTab0=()=>pplEd()||isRole("Director","Admin")||pplEffSee()?"board":pplIsHod()?"hod":"my";') && app.includes("if(!pplTab)pplTab=pplTab0();"), "planning opens on My tasks for step people");
assert.ok(app.includes('➜ Next: <b>${esc(pplStepName(k))}</b>${k.mac?` on <b class="pplmc">${esc(k.mac)}</b>`'), "next step + machine on the card");
assert.ok(app.includes('["ppl_ready","Plan step ready for me: the step before is done",0],["ppl_back"'), "alert list in Telegram / phone settings");
console.log("handoff ok");
