// node test/picklists.test.mjs : shared pick lists (customers, suppliers, projects ...) fill themselves when a box that uses them gets focus
// owner 12 Dec 2026: "in some forms where customer name is to be selected, drop down menu is not coming" (customer list was only filled by the Sales page)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const m = app.match(/const DL_FILL=\{([\s\S]*?)\};\nfunction dlFresh/);
assert.ok(m, "DL_FILL registry exists");
for (const id of ["custnames", "suppliers", "projects", "gradeList", "jwProcList", "opnames", "allusers"])
  assert.ok(new RegExp(`\\b${id}:\\(\\)=>`).test(m[1]), `${id} fills itself on focus`);
assert.ok(app.includes('if(el.dataset.ac.startsWith("list:"))dlFresh(el.dataset.ac.slice(5));\n  AC.el=el;AC.src=acSource(el)'), "focus fills the list before the suggestions are read");
assert.ok(/function dlFresh\(id\)\{[^\n]*DGEN\+"\|"\+\(me&&me\.name\|\|""\);if\(d\._g===g&&d\.options\.length\)return;/.test(app), "refilled only when data or user changed (speed rule)");
// every empty shared <datalist> in the page is either self-filling or filled at start / by its own form
const own = new Set(["pled-dl", "capaEmps", "capaRca", "itemnames", "masteritems", "itemcats"]);
for (const [, id] of app.matchAll(/<datalist id="([^"]+)"><\/datalist>/g))
  assert.ok(own.has(id) || new RegExp(`\\b${id}:\\(\\)=>`).test(m[1]), `${id}: add it to DL_FILL so the pick list is never empty`);
console.log("picklists ok");
