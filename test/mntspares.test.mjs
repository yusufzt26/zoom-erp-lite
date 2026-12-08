// node test/mntspares.test.mjs : Maintenance machine list — 🔩 Spares and ⚙ Parameters per machine (owner 2026-12-07)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const api = readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8");
// buttons on each machine row, panels on the page, shown during breakdown done / view and PM done
assert.ok(app.includes('data-macsp="${esc(m.id)}"') && app.includes('data-macpa="${esc(m.id)}"'));
assert.ok(app.includes('<div class="panel stack" id="macSpares" hidden></div>') && app.includes('<div class="panel stack" id="macParams" hidden></div>'));
assert.ok(app.includes("${macRefHTML(macById(x.mac))}") && app.includes("macRefHTML(macById(o.x.mac))"));
// below-minimum rule (pure helpers)
const h = app.slice(app.indexOf("const spBal="), app.indexOf("function renderMacSp"));
const { spBal, spLow, macSpLow } = new Function("key", `${h};return{spBal,spLow,macSpLow}`)((s) => String(s).toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim());
const S = { "SPINDLE BELT": { bal: 1 }, "COOLANT PUMP 0 5 HP": { bal: 2 } };
assert.equal(spBal({ name: "Spindle belt" }, S), 1);
assert.equal(spBal({ name: "Coolant pump", item: "Coolant pump 0.5 HP" }, S), 2);
assert.equal(spBal({ name: "Wiper" }, S), null);
assert.equal(spLow({ name: "Spindle belt", min: 2 }, S), true);
assert.equal(spLow({ name: "Spindle belt", min: 1 }, S), false);
assert.equal(spLow({ name: "Wiper", min: 4 }, S), true, "not in store with a minimum counts as low");
assert.equal(spLow({ name: "Wiper" }, S), false, "no minimum, never low");
assert.equal(macSpLow({ spares: [{ name: "Spindle belt", min: 2 }, { name: "Wiper" }] }, S).length, 1);
// parameter sheets may be a PDF (up to ~3 MB) besides photos, stored like breakdown photos
assert.ok(api.includes("!imgOk(b && b.img) && !pdfOk(b && b.img)") && /const pdfOk = .*application\\\/pdf/.test(api));
assert.ok(api.includes("spreadsheetml") && app.includes('kind:pdf?"pdf":xls?"xls":"img"') && app.includes('id="pa-text"') && app.includes("XLSX.utils.sheet_to_html"));
console.log("mntspares ok");
