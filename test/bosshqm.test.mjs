// node test/bosshqm.test.mjs : director and admin see HR, Maintenance and QC on Home (Overview and Today) and Dashboard (Company)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes("function hqmData(") && app.includes("function hqmHtml(dash){if(!homeSee(\"hqm\"))return\"\";"));
assert.ok(app.includes('<div id="homeHqm" hidden></div>'), "Home Overview box");
assert.ok(app.includes("${day===t&&isBoss()?`<h2 class=\"sec dsec\">HR, Maintenance and QC right now</h2>${hqmHtml(false)}`:\"\"}"), "Today tab");
assert.ok(app.includes("${hqmHtml(true)}"), "Dashboard company");
for (const t of ["Present today", "Leave waiting", "Advances waiting", "Cash in hand", "Machines down now", "Other repairs open", "PM due", "Open CAPAs", "RCA pending", "RCA to approve"])
  assert.ok(app.includes(`T("${t}"`), "tile " + t);
console.log("boss hqm ok");
