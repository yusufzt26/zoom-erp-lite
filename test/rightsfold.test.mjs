// node test/rightsfold.test.mjs : Users & rights without long scrolling (owner 2026-12-08): page tabs, rights folded by area with counts, find a right, copy rights from another person
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i > 0 && j > i, "missing " + a); return app.slice(i, j) };
// page tabs: Rights / Users / HOD approvers / Logins & alerts, one shown at a time, last one remembered
assert.ok(app.includes('<div class="dseg utabs" id="u-tabs"'), "tabs on the Users & rights page");
["users", "hod", "alerts", "rights"].forEach((t) => assert.ok(app.includes(`data-ut="${t}"`), "panel for tab " + t));
assert.ok(app.includes('localStorage.setItem("zt-utab",t)'), "tab remembered");
assert.ok(app.includes('data-urights="${i}"'), "Rights button on each user row");
// every right still has its tick (same ids and data-right keys as before)
assert.ok(app.includes('id="rt-${r.m}-${x}" data-right="${r.m}.${x}"'), "module ticks keep their ids");
assert.ok(app.includes('id="rt-${r.k.replace(".","-")}" data-right="${r.k}"'), "approval ticks keep their ids");
assert.ok(app.includes('data-rowall="${r.m}"'), "row all-tick kept");
// grouping covers every module and approval
const MODS = new Function(cut("const MODS=", "const ACTS=") + "return MODS")();
const ACTS = [["v", "view"], ["c", "create"], ["e", "edit"], ["d", "delete"]];
const APPROVALS = new Function(cut("const APPROVALS=", "const ALL_KEYS=") + "return APPROVALS")();
const rGroups = new Function("MODS", "ACTS", "APPROVALS", cut("const rGroups=", "const rHit=") + "return rGroups")(MODS, ACTS, APPROVALS);
const G = rGroups(), keys = G.flatMap((g) => g[1].flatMap((r) => r.keys));
const all = [...MODS.flatMap(([, m, , a]) => ACTS.filter(([c]) => a.includes(c)).map(([, x]) => m + "." + x)), ...APPROVALS.map((a) => a[0])];
assert.deepEqual(new Set(keys), new Set(all), "every right is in one area");
assert.equal(keys.length, all.length, "no right twice");
assert.deepEqual(G.map((g) => g[0]).slice(-1), ["Approvals"]);
// area all-tick, search, copy
assert.ok(app.includes('if(grp){const g=rGroups().find(x=>x[0]===grp)'), "area tick gives every right in the area");
assert.ok(app.includes('$("#r-q").addEventListener("input"'), "find a right");
assert.ok(app.includes('$("#r-copy").onchange='), "copy rights from another person");
assert.ok(app.includes('if(rUser===me&&!all.includes("users.edit")){toast("You cannot remove your own access'), "copy cannot lock yourself out");
console.log("rightsfold ok");
