// node test/plprint.test.mjs : printable daily machine plan from Machine load > Day (owner 2026-12-12: "good looking sheet, that we can directly give printout
// for shopfloor users", "most of them to be prefilled", "further modifyable")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
assert.ok(body("function pplDayHTML(){", "/* Printable daily").includes('id="ppl-dprint"'), "Day view has the Print plan sheet button");
const S = body("function pplDaySheet(", "function pplPrintDay(");
assert.ok(S.includes("pplLoad(d,8)") && S.includes("pplFillSlots(((o.j&&o.j[di])||[]).filter("), "sheet uses the same day data and shift filling as the Day view");
assert.ok(S.includes('pplMacs(curPlant,"VMC")') && S.includes("pplPrGrps(curPlant)"), "VMCs by default, group tabs (Grinding, Drilling ...) from the machine master");
/* owner 2026-12-22 "like VMC, add tabs for grinding, drilling, and other groups if available" */
{ const G = body("const PPL_PRG=", "function pplDaySheet(");
  for (const g of ['"Grinding"', '"Drilling"', '"Gun drilling"']) assert.ok(G.includes(g), "group tab " + g);
  assert.ok(G.includes("filter(g=>G.has(g[0])"), "a tab only when the plant has such machines"); }
for (const h of ["Time", "ZT No.", "Plate / part", "Grade", "Op.", "Qty", "Job h", "Hrs", "Programmer", "Done", "Remark"]) assert.ok(S.includes(h), "column " + h);
assert.ok(S.includes("p.pmat") && S.includes("p.pqty") && S.includes("pplProgStep(s)"), "material, qty, programmer prefilled from the plan");
assert.ok(S.includes('class="dbh"') && S.includes('class="dex"') && S.includes("Free machines: ") && S.includes("SEQ"), "box per machine with operators + hours, a blank line for handwritten jobs, free machines in one line (owner picked design B)");
assert.ok(S.includes("break-inside:avoid"), "a machine is not split over two pages");
/* one Map built per print, never a scan of plans per row */
assert.equal((S.match(/plans\.(forEach|filter|find|map)/g) || []).length, 1, "plans walked once");
const P = body("function pplPrintDay(", "document.addEventListener(");
assert.ok(P.includes('contentEditable="true"') && P.includes("o.doc=pp.innerHTML"), "every box can be changed before printing and the print follows the edits");
assert.ok(P.includes("data-pplprs") && P.includes("data-pplpra"), "shift and machine pickers");
/* owner 2026-12-12: "todays plan should have next 36 hours of plan" + backup plan, picked option 1 (backup rows in each machine box) */
assert.ok(S.includes("hh<10") && S.includes("pplIsOff(LD.days[di],O)"), "day shifts on top + next ~12 h as backup = 36 h");
assert.ok(S.includes('class="dbkh"') && S.includes('class="dbr${') && S.includes("BW.map(w=>"), "backup rows in each machine box");
/* owner 2026-12-12: "jobs for daily plan be modified or updated, only if the program is ready" */
assert.ok(S.includes("const rdy=j=>") && S.includes("j.prog") && S.includes("PD.has(") && S.includes("PROGRAM NOT READY"), "only program-ready VMC jobs fill the sheet; the rest listed as waiting");
/* owner 2027-01-01: "print should show present running job and next 36 hours jobs planned, in print and pdf, for plant 1 and 2 both" */
assert.ok(S.includes("nowM=d===t&&!shSel") && S.includes("RUNNING NOW") && S.includes("N36=NOW+36*36e5") && S.includes("RUNM"), "today's sheet: running job first, then the next 36 h from the print time");
assert.ok(S.includes("j.done||(j.st&&!j.urg)"), "done jobs left out; running job not listed twice");
{ const G = body("function pplGd36(", "function pplGdPrint(");
  assert.ok(G.includes("jwpQueue()") && G.includes("it.run||(it.s<t1&&it.e>t0)") && G.includes("RUNNING NOW"), "Plant 1: running gun drill job + next 36 h from the queue"); }
assert.ok(app.includes("const W36=!shSel?pplGd36(d,ent,SH,T):null"), "Plant 1 sheet uses the 36 h unless one shift is picked");
