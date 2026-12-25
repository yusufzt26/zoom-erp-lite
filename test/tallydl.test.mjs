// node test/tallydl.test.mjs : "Download for Tally" buttons on Sales invoices + Supplier invoices open Send to Tally; plant filter on Send to Tally
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('id="btn-inv-tally" data-totally="s" hidden') && app.includes('id="btn-pinv-tally" data-totally="p" hidden'), "both buttons, hidden until allowed");
assert.ok(app.includes('tlTab="out";tlxKind=k;tlxPick=null;') && app.includes('show("tally")'), "button opens Send to Tally for its kind");
assert.ok(app.includes("b.hidden=!ok") && app.includes("tlCan()"), "only users who may open Tally sync see the button");
assert.ok(app.includes('id="tlx-pl"') && app.includes('if(t.id==="tlx-pl"){tlxPlant=t.value;tlxPick=null;renderTally();return}'), "plant picker");
assert.ok(app.includes('(!pl0||(v.plant||"P1")===pl0)') && app.includes("(pl0&&pl!==pl0))return"), "documents filtered by plant before they are worked out (list, tick all, file and marks all use tlxDocs)");
assert.ok(app.includes('plantName(tlxPl()).replace(/[^A-Za-z0-9]+/g,"-")'), "plant in the file name");
console.log("tallydl ok");
