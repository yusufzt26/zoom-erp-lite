// node test/capa.test.mjs : QC > CAPA (customer complaints and internal reworks): rights, sync, import of the old Google Form sheet, dashboard counts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('<section id="view-qc"') && app.includes('id="capaBody"') && app.includes('["QC",[["qc","🔍","CAPA"]]]'));
assert.ok(app.includes("capa:{id:x=>String(x.no),newest:1,renum:1}"), "capa syncs, renumbered on a clash");
assert.ok(readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8").includes('"emps", "capa"]'), "server accepts capa");
assert.ok(app.includes('if(v==="qc")renderCapa();') && app.includes("capa:()=>capaNext()"));
// rights: everyone can raise (like an FIR); QC department can also see all and fill the action; Director views; Admin all
const start = app.indexOf("const MODS="), end = app.indexOf("const pRightsOn=");
const { ROLE_RIGHTS, baseRights, ALL_KEYS } = new Function(`${app.slice(start, end)};return{ROLE_RIGHTS,baseRights,ALL_KEYS}`)();
assert.ok(["qc.view", "qc.create", "qc.edit", "qc.delete"].every((k) => ALL_KEYS.includes(k) && ROLE_RIGHTS.Admin.includes(k)));
for (const r of ["Staff", "Department head", "Purchase", "Director", "Store", "Accounts", "Sales", "Production"]) assert.ok(ROLE_RIGHTS[r].includes("qc.create"), r + " can raise");
assert.ok(!ROLE_RIGHTS.Staff.includes("qc.view") && !ROLE_RIGHTS.Staff.includes("qc.edit"));
assert.ok(ROLE_RIGHTS.Director.includes("qc.view") && !ROLE_RIGHTS.Director.includes("qc.edit"));
const qc = baseRights({ role: "Staff", dept: "Quality" });
assert.ok(qc.includes("qc.view") && qc.includes("qc.create") && qc.includes("qc.edit") && !qc.includes("qc.delete"));
assert.ok(/"page\.qc":\["qc\.view","qc\.create"\]/.test(app), "raising alone opens the page");
// import + dashboard helpers
const a = app.indexOf("const CAPA_LOSS="), b = app.indexOf("const capaSeen=");
const key = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const H = { capa: [], today: () => "2026-12-01", key };
const f = new Function("key", "today", "store", `let capa=[];${app.slice(a, b)};return{capaFromSheet,capaGroup,capaStats,capaJob,capaLoss,capaDays}`)(key, () => "2026-12-01", { get: () => [] });
assert.equal(f.capaJob("ZT-1619"), "ZT1619");
assert.equal(f.capaJob("NA"), "");
assert.equal(f.capaLoss("No Losses - but System By Pass"), "No loss (system bypass)");
assert.equal(f.capaLoss(" Raw Material"), "Raw material");
const hdr = ["Timestamp", "Date", "Registered By", "\nInternal/Customer", "Project Number (If Not Applicable enter NA)", "Problem Description", "Mould / Part (If Not Applicable enter NA)", "Type of Loss", "Responsible Person to solve the CAPA", "Responsible Department ", "Exact Project Number as per our list", "Customer Name", "What is the Corrective Action?", "Deadine Date for Corrective Action", "Name of the Actual Responsible Person", "If Identified, What is the Root Cause?", "What is the Preventive Action?", "Total Cost Impact (in Rs)", "Status", "If Closed, Date of Closure", "Action Taken", "SOP Changes (if any)", "Time Taken for Closure"];
const rows = f.capaFromSheet([hdr,
  ["2025-06-10 13:44", "2025-06-10", "Saurabh shukla", "Customer", "ZT1614", "Main pillar are loose", "Main guide pillar", "Manufacturing", "Mr. Sohail", "QC & CMM", "ZT1614", "Teknic Engineering", "Manufacturing new Pillars", "2025-06-13", "SOHAIL MUJAWAR", "Diameter of H7 increased", "Boring in tolerance", 3000, "Closed", "2025-06-15", "Made new pillar", "", 5],
  ["2025-06-11 11:32", "2025-06-11", "Manish ", "Internal", "ZT-1619", "Bop miss", "NA", "Time Loss, Raw Material", "Sohail ", "DESIGN", "", "", "", "", "", "", "", "", "Needs further Discussion", "", "", "", ""],
  ["", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", ""],
  ["2025-06-12 10:00", "2025-06-12", "Nilesh", "Internal", "NA", "Slider wrong", "", "", "", "Design", "", "", "", "", "", "", "", "", "", "", "", "", ""]], ["Design"]);
assert.equal(rows.length, 3, "blank rows are skipped");
assert.deepEqual([rows[0].src, rows[0].job, rows[0].status, rows[0].closed, rows[0].cost, rows[0].emp, rows[0].dept], ["Customer", "ZT1614", "Closed", "2025-06-15", 3000, "SOHAIL MUJAWAR", "QC & CMM"]);
assert.ok(rows[0].corr.includes("Action taken: Made new pillar"));
assert.deepEqual([rows[1].job, rows[1].part, rows[1].dept, rows[1].status], ["ZT1619", "", "Design", "Working"]);
assert.deepEqual(rows[1].loss, ["Time loss", "Raw material"]);
assert.equal(rows[2].status, "Open");
assert.notEqual(rows[0].imp, rows[1].imp);
assert.equal(f.capaFromSheet([["a", "b"], [1, 2]], []), null, "other sheets are refused");
const L = rows.map((r, i) => ({ ...r, no: i + 1 }));
const S = f.capaStats(L);
assert.deepEqual([S.n, S.open, S.working, S.closed, S.cust, S.cost, S.avgDays], [3, 1, 1, 1, 1, 3000, 5]);
const g = f.capaGroup(L, (c) => c.dept);
assert.deepEqual(g.map((x) => [x.k, x.n, x.open]), [["Design", 2, 2], ["QC & CMM", 1, 0]]);
console.log("capa ok");
