// node test/pplpaste.test.mjs : plan step table pastes/copies/moves like other line tables; date boxes take pasted dates (owner 2026-12-09)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('const gPplSteps=tb=>!!tb.closest("#pplWin")&&!!tb.querySelector("tr[data-psid]")'), "plan step tables are grids");
assert.ok(app.includes('function gGen(tb){if(!(tb.closest("table.est")||gPplSteps(tb))'), "generic grid takes plan step tables");
assert.ok(app.includes('t.type!=="date"||t.disabled||t.readOnly||gMulti())return'), "single date paste in any date box");
assert.ok(app.includes('el.type==="date"&&/^\\d{4}-\\d{2}-\\d{2}$/.test(el.value)?el.value.split("-").reverse().join("/")'), "dates copy as dd/mm/yyyy");
console.log("plan paste ok");
