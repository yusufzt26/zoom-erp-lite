// node test/plangroupdel.test.mjs : Quick fill group heading tick box + × removes the whole group (owner 2026-12-27 "here group delete option required" / "or group check box")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('<tr class="pplqgh"><td style="background:var(--panel2,#eef3f7)"><input type="checkbox" data-qgsel='), "heading has a tick box for the whole group");
assert.ok(app.includes('data-qgdel="${esc(g)}"') && app.includes("G.filter(pplCanRm).length"), "heading × only when the group has open steps");
assert.ok(app.includes('data-qfrm="1"') && app.includes("✕ Remove ${nS} ticked"), "Remove ticked in the Quick fill bar");
assert.ok(app.includes("if(el.dataset.qgsel!=null){") && app.includes("pplQgRows(el).forEach"), "heading tick ticks the shown rows of the group");
assert.ok(/t\.dataset\.qgdel!=null\|\|t\.dataset\.qfrm!=null[\s\S]{0,400}pplRmMany\(W,/.test(app), "both go through pplRmMany (asks first, done + PDI stay)");
// pplQgRows: rows under the heading up to the next heading, hidden (filtered) rows left out
const src = app.match(/function pplQgRows\(el\)\{[^\n]*\}/)[0];
const pplQgRows = new Function(src + "; return pplQgRows")();
const row = (cls, id, hide) => ({ classList: { contains: c => c === cls }, dataset: id ? { psid: id } : {}, style: { display: hide ? "none" : "" } });
const R = [row("pplqgh"), row("", "a"), row("", "b", true), row("", "c"), row("pplqgh"), row("", "d")];
R.forEach((r, i) => { r.nextElementSibling = R[i + 1] || null; });
assert.deepEqual(pplQgRows({ closest: () => R[0] }), ["a", "c"]);
assert.deepEqual(pplQgRows({ closest: () => R[4] }), ["d"]);
console.log("plangroupdel ok");
