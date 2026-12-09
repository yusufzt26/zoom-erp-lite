// node test/mntspares.test.mjs : Maintenance machine list — 🔩 Spares and ⚙ Parameters per machine (owner 2026-12-07)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const api = readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8");
// buttons on each machine row, panels on the page, shown during breakdown done / view and PM done
assert.ok(app.includes('data-macact="${esc(m.id)}"') && app.includes('macAct({[{op:"macop",del:"macdel",sp:"macsp",pa:"macpa"}[v]]:id})'));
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
// machine list (owner 2026-12-08): Spares + Parameters sit after Delete on the row's one action line; order VMC, CMM, gun drilling, grinding, radial drilling, others
assert.ok(app.includes('<option value="op">${ed?"✏️ Edit":"👁 View"}</option>${del?\'<option value="del">🗑 Delete</option>\':""}<option value="sp">🔩 Spares') && app.includes('<option value="pa">⚙ Parameters'), "one Actions drop-down: Edit, Delete, Spares, Parameters");
{ const g = app.slice(app.indexOf("const macGrp="), app.indexOf("function renderMacs"));
  const { macOrd } = new Function(`${g};return{macOrd}`)();
  const L = [{ code: "EDM/01", type: "EDM" }, { code: "RD/01", type: "Radial drill" }, { code: "SG/01", type: "Surface grinding" }, { code: "GD/01", type: "Gun drilling" }, { code: "CMM/01", type: "CMM" }, { code: "VMC/10", type: "VMC" }, { code: "VMC/2", type: "VMC" }].sort(macOrd).map((m) => m.code);
  assert.deepEqual(L, ["VMC/2", "VMC/10", "CMM/01", "GD/01", "SG/01", "RD/01", "EDM/01"]); }
// machine status drop-down (owner 2026-12-08): Working / Under maintenance / Breakdown; Breakdown = open breakdown request
{ const g = app.slice(app.indexOf("const MAC_STS="), app.indexOf("function macSetSt"));
  const R = [{ mac: "a", type: "Breakdown", status: "Open" }, { mac: "b", type: "Breakdown", status: "Done" }];
  const { macSt, MAC_STS } = new Function("mreqs", `const mrOpen=r=>r.status==="Open"||r.status==="Working";const macDown=m=>mreqs.some(r=>r.mac===m.id&&(mrOpen(r)||r.status==="On hold")&&r.type==="Breakdown");${g};return{macSt,MAC_STS}`)(R);
  assert.deepEqual(MAC_STS, ["Working", "Under maintenance", "Breakdown"]);
  assert.equal(macSt({ id: "a" }), "Breakdown"); assert.equal(macSt({ id: "b" }), "Working");
  assert.equal(macSt({ id: "c", mst: "Under maintenance" }), "Under maintenance"); assert.equal(macSt({ id: "a", status: "Scrapped" }), "Scrapped"); }
assert.ok(app.includes('if(v==="Breakdown"){renderMacs();mrF={_m:"new",plant:m.plant||defPlant(),mac:m.id}') && app.includes("if(td.dataset&&td.dataset.xl!=null)return td.dataset.xl"));
// machine list fits the screen (owner 2026-12-09): fixed columns with "…", one Where cell, In-charge only when filled, phone cards
assert.ok(app.includes("table.mt.maclist{table-layout:fixed;width:100%}") && app.includes(">Where</th>") && app.includes('${inch?"<th>In-charge</th>":""}') && app.includes("table.maclist tbody tr{display:flex;flex-wrap:wrap"), "machine list fits the screen");
