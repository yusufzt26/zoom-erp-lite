// node test/atttabs.test.mjs : HR > Attendance in tabs (sheet / today / settings) + department tabs, only the open tab is drawn (owner 2026-12-27)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('<div class="htabs" id="attTabs" role="tablist" aria-label="Attendance"></div>'));
assert.ok(app.includes('[["sheet","📋","Attendance sheet"],["today","📅","Today"],["set","⚙","Settings"]]'));
assert.ok(app.includes('<div class="htabs gtabs" id="attDepts" role="tablist" aria-label="Department"></div>'));
assert.ok(/<div class="row" id="attSetBar"><button[^>]*id="btn-att-bio"/.test(app), "settings buttons in the Settings tab");
assert.ok(app.includes('attTabsDraw();if(attTab==="set"){'), "settings tab draws no grid");
assert.ok(app.includes('if(attTab==="today"){if(attMon===t.slice(0,7))'), "counts only on Today");
assert.ok(app.includes('<details id="attLegend"'), "legend folded");
assert.ok(app.includes('#view-att:not([data-atab="sheet"]) :is(#attDepts,#attSwap,#attGrid,.xlbar,#attLegend'));
console.log("atttabs ok");
