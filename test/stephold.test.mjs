// node test/stephold.test.mjs : Hold with a reason between Start and Done (owner 2026-12-22 "for start button, give START, no symbol required,
// and in between, add HOLD, if hold reason for hold is required, for every user"). ERP s.ph / s.phl, operator a.ph / a.re (MY ZT, shop PC).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mjobHold, holdWhy } from "../netlify/ess.mjs";
const rd = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const app = rd("../app.html"), my = rd("../public/my.html"), floor = rd("../public/floor.html");

assert.equal(holdWhy("  "), ""); assert.equal(holdWhy("ab"), ""); assert.equal(holdWhy(" No  cutter "), "No cutter");
// operator hold; ended by the ERP (phl keeps its at)
const A = { n: "Ravi", ph: { at: "2026-12-22T10:00:00Z", why: "No cutter" } };
assert.equal(mjobHold({ st: "2026-12-22" }, A).why, "No cutter");
assert.equal(mjobHold({ st: "2026-12-22", phl: [{ at: "2026-12-22T10:00:00Z" }] }, A), null);
assert.equal(mjobHold({ done: "2026-12-22" }, A), null);
// ERP hold; ended when the operator starts again after it
const S = { st: "2026-12-22", ph: { at: "2026-12-22T11:00:00Z", why: "Breakdown", by: "HOD" } };
assert.equal(mjobHold(S, {}).why, "Breakdown");
assert.equal(mjobHold(S, { re: { at: "2026-12-22T12:00:00Z" } }), null);
assert.equal(mjobHold(S, { re: { at: "2026-12-22T09:00:00Z" } }).why, "Breakdown", "an older Start again does not end a newer hold");
// newest open hold wins
assert.equal(mjobHold(S, A).why, "Breakdown");

// screens: Start in words (no ▶), Hold only while started, reason needed
assert.ok(app.includes("const pplStHoldBtns=(s,at,da)=>s.done?\"\":!s.st||s.ph?"), "Start | Hold buttons");
assert.ok(!/data-pplm="start"[^>]*>▶/.test(app) && !/data-ppsm="start">▶/.test(app) && !/data-hodst="\$\{id\}">▶/.test(app), "no ▶ on Start");
assert.ok(app.includes("function pplPhSet(p,s,why){why=String(why||\"\").trim();if(why.length<3)"), "ERP hold needs a reason");
assert.ok(app.includes("try{pplPhTidy(p)}catch(e){console.error(e)}try{pplHandOff(p)}"), "Done ends a hold on every save");
assert.ok(app.includes("if(a.ph&&!s.done&&s.st&&"), "operator hold copied onto the step");
assert.ok(my.includes('data-mjhold="${esc(j.sid)}">Hold</button>') && my.includes('data-mjst="${esc(j.sid)}">Start</button>'), "MY ZT Start / Hold");
assert.ok(floor.includes('data-hd="${esc(j.sid)}">Hold</button>') && floor.includes('data-st="${esc(j.sid)}">Start</button>'), "shop PC Start / Hold");
console.log("stephold ok");
