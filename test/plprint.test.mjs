// node test/plprint.test.mjs : printable daily machine plan from Machine load > Day (owner 2026-12-12: "good looking sheet, that we can directly give printout
// for shopfloor users", "most of them to be prefilled", "further modifyable")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
assert.ok(body("function pplDayHTML(){", "/* Printable daily").includes('id="ppl-dprint"'), "Day view has the Print plan sheet button");
const S = body("function pplDaySheet(", "function pplPrintDay(");
assert.ok(S.includes("pplLoad(d,1)") && S.includes("pplFillSlots(J,SH0)"), "sheet uses the same day data and shift filling as the Day view");
assert.ok(S.includes('pplMacs(curPlant,"VMC")'), "VMCs by default");
for (const h of ["Machine<br>Operator", "ZT No.", "Plate / part", "Material", "Operation", "Qty", "Job hrs", "Hrs this day", "Programmer", "Done", "Remark"]) assert.ok(S.includes(h), "column " + h);
assert.ok(S.includes("p.pmat") && S.includes("p.pqty") && S.includes("pplProgStep(s)"), "material, qty, programmer prefilled from the plan");
assert.ok(S.includes("Total for") && S.includes('class="dpb"'), "total per machine and a blank line for handwritten jobs");
assert.ok(S.includes("break-inside:avoid"), "a machine is not split over two pages");
/* one Map built per print, never a scan of plans per row */
assert.equal((S.match(/plans\.(forEach|filter|find|map)/g) || []).length, 1, "plans walked once");
const P = body("function pplPrintDay(", "document.addEventListener(");
assert.ok(P.includes('contentEditable="true"') && P.includes("o.doc=pp.innerHTML"), "every box can be changed before printing and the print follows the edits");
assert.ok(P.includes("data-pplprs") && P.includes("data-pplpra"), "shift and machine pickers");
