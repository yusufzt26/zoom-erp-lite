// node test/ottotals.test.mjs : Overtime check totals of Extra in punch / Suggested / Final for the rows shown, after a search only the rows left (owner 2026-12-27)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('<tr data-ota="${c.actual!=null?+c.actual||0:""}" data-ots="${c.suggest!=null?+c.suggest||0:""}" data-otf="${a.fin?+a.fin.mins||0:""}">'), "each row carries its minutes");
assert.ok(app.includes("<th></th></tr></thead>${OT_FOOT}<tbody>${L.map("), "total row at the top, under the headings");
assert.ok(app.includes('if(r.hidden)return;n++'), "rows hidden by the search are left out");
assert.ok(app.includes('lqDom("lv",B);if(lvTab==="ot")otFoot(B)}') && app.includes('lqDom("lv",$("#lvBody"));if(lvTab==="ot")otFoot($("#lvBody"))'), "totals redone on open and on every search keystroke");
assert.ok(!/OT_FOOT=[^\n]*colspan/.test(app), "no colspan, so Export to Excel keeps the totals under their columns");
// the sum itself, on a tiny fake table
const src = app.match(/function otFoot\(B\)\{[\s\S]*?\n  F\.querySelector\("\.ot-tf"\)[^\n]*\}/)[0];
const cell = () => ({ textContent: "", innerHTML: "" }), C = { ".ot-tn": cell(), ".ot-ta": cell(), ".ot-ts": cell(), ".ot-tf": cell() };
const rows = [{ hidden: false, dataset: { ota: "290", ots: "120", otf: "" } }, { hidden: true, dataset: { ota: "300", ots: "200", otf: "200" } }, { hidden: false, dataset: { ota: "60", ots: "30", otf: "45" } }];
const T = { querySelector: s => s === "tr.ottot" ? { querySelector: q => C[q] } : null, querySelectorAll: s => (assert.equal(s, ":scope>tbody:not(.ottop)>tr"), rows) };
const HC = () => ({ dur: m => m ? Math.floor(m / 60) + "h " + (m % 60) + "m" : "" });
new Function("HC", src + ";otFoot({querySelector:()=>T})".replace("T", "arguments[1]"))(HC, T);
assert.equal(C[".ot-tn"].textContent, "2 of 3 shown");
assert.equal(C[".ot-ta"].innerHTML, "<b>5h 50m</b>");
assert.equal(C[".ot-ts"].innerHTML, "<b>2h 30m</b>");
assert.equal(C[".ot-tf"].innerHTML, '<b>0h 45m</b><div class="note">1 not entered yet</div>');
console.log("ottotals ok");
