// node test/rowopen-nobtn.test.mjs : owner 2026-12-13 "remove this Open button for every list, click the line to open, like the Projects list"
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes("button.ropen{display:none!important}"), "a row's own Open / View button is hidden");
assert.ok(app.includes('b.closest(".am-menu")||b.classList.contains("ropen")'), "the hidden button is still what the row click opens");
assert.ok(app.includes('const ROP_TXT=new Set(["Open","View"])'), "only Open and View are hidden; Edit, Print, Delete and the rest stay");
assert.ok(app.includes("function ropScan(R)") && app.includes("ropScan(R1);amScan("), "runs on new rows only, before the More menu is packed");
assert.ok(app.includes("const r=rowOf(b);if(!r||r.matches(ROP_OWN)"), "rows that cannot open on a click (type-in boxes, own other click) keep the button");
assert.ok(app.includes("const own=rowOwnOpen(r);if(own&&own!==b)continue"), "an Open next to a different data-rowopen button stays");
assert.ok(app.includes('!b.classList.contains("ropen")'), "hidden buttons do not count for the More menu");
assert.ok(app.includes('const ROW_EL="tr,.listrow,.fu,.empcard,[data-rowbox]"'), "phone employee cards, running jobs and draft notes open on a tap too");
console.log("rowopen-nobtn ok");
