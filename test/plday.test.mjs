// node test/plday.test.mjs : Machine load has a Day view beside Week and Month (owner 2026-12-11 "in machine claneder , along with month and week , add one daily tab also")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
assert.ok(app.includes('[["d","Day"],["w","Week"],["m","Month"]]'), "Day | Week | Month switch");
assert.ok(app.includes('if(pplCalV==="d")return pplDayHTML();'), "Day switch draws the day");
const D = body("function pplDayHTML(){", "/* BOM upload");
assert.ok(D.includes("pplLoad(d,1,false,1)") && D.includes("pplFillSlots(J,SH)"), "same machine queue and shift filling as the week");
assert.ok(D.includes("pplShOps([d]") && D.includes("pplOpChip("), "operator per shift");
assert.ok(D.includes('data-pplday="-1"') && D.includes('data-pplday="1"') && D.includes('id="ppl-dday"') && D.includes('data-pplday="0"'), "previous / next day, date pick, today");
assert.ok(D.includes("pplHM(a)") && D.includes("ppldt"), "jobs carry clock times from the shift start");
assert.ok(!D.includes("Outside today"), "outside jobs are on their own page, not in the day view (owner 2026-12-23)");
assert.ok(app.includes('data-ppldy="${d}"') && app.includes('const dy=t.closest("[data-ppldy]");if(dy){pplDay=dy.dataset.ppldy;pplCalV="d"'), "tap a day in Week opens it");
assert.ok(app.includes('if(e.target.id==="ppl-dday"'), "date pick changes the day");
assert.ok(/@media \(max-width:700px\)\{\.ppldr\{grid-template-columns:1fr\}/.test(app), "phone: shifts stacked under each machine");
console.log("plday ok");
