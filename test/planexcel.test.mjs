// node test/planexcel.test.mjs : plan Excel upload (owner 2026-12-09 "give me an excel format where we can directly upload existing plan"),
// undo of big plan changes ("need option to undo") and correcting done steps ("plan done option to correct if required").
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
// format: one row per step, the owner's columns
const H = body("const PPL_PXH=", "\n");
["Project No.", "Plate", "Size (L x W x T mm)", "Steel", "Step / operation", "Machine", "Person", "Hours", "Planned start", "Planned end", "Started on", "Done on", "Outside vendor"].forEach(h => assert.ok(H.includes('"' + h + '"'), h));
const OUT = body("async function pplPXOut(", "function pplPXParse(");
assert.ok(OUT.includes('"Lists"') && OUT.includes('"How to fill"') && OUT.includes("ZT0000"), "format has an example, lists and how to fill");
// dates: Excel serial, dd-mm-yyyy, 10 Dec 2026; bad = "?"
const XD = body("const pplXD=v=>", "async function pplPXOut(");
assert.ok(XD.includes("25569") && XD.includes('return"?"'), "Excel dates and bad dates");
// check first: project, step, machine, person, dates, hours, vendor
const CK = body("function pplPXCheck(rows){", "function pplPXLoad(");
["Project not in the ERP", "Project is closed", "Not a plate operation in Masters", "Not a step in Masters", "Machine not in the machine master", "Not in the Employee master", "Date not understood", "End before start", "Hours must be a number"].forEach(m => assert.ok(CK.includes(m), m));
// load: only ticked; a plan with steps is not ticked by default; old plan kept for undo
assert.ok(body("function pplPXWin(C){", "function pplShBanner(){").includes('${c.ok&&!c.has?" checked":""}'), "existing plans are replaced only when ticked");
const LD = body("function pplPXLoad(C){", "async function pplPXIn(");
assert.ok(LD.includes('pplSnap(p,"Excel plan upload")') && LD.includes("pplOutSet(") && LD.includes("pplPut(p)"), "upload keeps an undo version, outside vendor, saves");
assert.ok(app.includes('if(e.target.id==="ppl-pxfile"') && app.includes('id="ppl-pxin"') && app.includes('class="am pplxl"') && !app.includes('id="ppl-pxfmt"') && !app.includes('id="ppl-pxall"'), "Board upload in Excel menu, format / open plans buttons removed (owner 2026-12-13)");
// undo: last 5 versions, Undo itself undoable
assert.ok(body("function pplSnap(p,why,src){", "function pplUndo(").includes(".slice(-5)"), "last 5 versions");
assert.ok(body("function pplUndo(no,i){", "/* PLAN EXCEL").includes("Undo of"), "undo keeps the current plan as a version");
assert.ok(app.includes("{const o=pplRec(p.id);if(o){p.vers=(o.vers||[]).slice();pplSnap(p,msg,o)}}"), "plan window Save keeps the old plan");
assert.ok(app.includes('pplSnap(c,`Reassign ${fr} to ${to}`)') && app.includes('pplSnap(p,"Hours / machines from Excel")'), "reassign and hours sheet undoable");
assert.ok(app.includes('id="ppl-undo"') && app.includes("data-pplv="), "Undo button and Put this back in History");
// correct a done step: planner or HOD, logged
const ST = body("function pplStepWin(", "d.onclick=");
assert.ok(ST.includes('(ED||pplHod(s))&&(s.st||s.done)') && ST.includes('id="pps-dn"') && ST.includes("Corrected ${pplStepName(s)}"), "correct started / done dates");
console.log("planexcel ok");
