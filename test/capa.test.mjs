// node test/capa.test.mjs : QC > CAPA (customer complaints and internal reworks): rights, sync, import of the old Google Form sheet, dashboard counts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('<section id="view-qc"') && app.includes('id="capaBody"') && app.includes('["QC",[["qc","🔍","CAPA & PDI"]]]'));
assert.ok(app.includes("capa:{id:x=>String(x.no),newest:1,renum:1}"), "capa syncs, renumbered on a clash");
assert.ok(readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8").includes('"pms", "capa", '), "server accepts capa");
assert.ok(app.includes('if(v==="qc")renderQc();') && app.includes("capa:()=>capaNext()"));
// rights: everyone can raise (like an FIR); QC department can also see all and fill the action; Director views; Admin all
const start = app.indexOf("const MODS="), end = app.indexOf("const pRightsOn=");
const { ROLE_RIGHTS, baseRights, ALL_KEYS } = new Function(`${app.slice(start, end)};return{ROLE_RIGHTS,baseRights,ALL_KEYS}`)();
assert.ok(["qc.view", "qc.create", "qc.edit", "qc.delete"].every((k) => ALL_KEYS.includes(k) && ROLE_RIGHTS.Admin.includes(k)));
for (const r of ["Staff", "Department head", "Purchase", "Director", "Store", "Accounts", "Sales", "Production"]) assert.ok(ROLE_RIGHTS[r].includes("qc.create"), r + " can raise");
assert.ok(!ROLE_RIGHTS.Staff.includes("qc.view") && !ROLE_RIGHTS.Staff.includes("qc.edit"));
assert.ok(ROLE_RIGHTS.Director.includes("qc.view") && !ROLE_RIGHTS.Director.includes("qc.edit"));
const qc = baseRights({ role: "Staff", dept: "Quality" });
assert.ok(qc.includes("qc.view") && qc.includes("qc.create") && qc.includes("qc.edit") && !qc.includes("qc.delete"));
assert.ok(/"page\.qc":\["qc\.view","qc\.create","qc\.edit"\]/.test(app), "raising alone opens the page, and so does acting on CAPAs");
// import + dashboard helpers
const a = app.indexOf("const CAPA_LOSS="), b = app.indexOf("const capaSeen=");
const key = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const H = { capa: [], today: () => "2026-12-01", key };
const f = new Function("key", "today", "store", `let capa=[];${app.slice(a, b)};return{capaFromSheet,capaGroup,capaStats,capaJob,capaLoss,capaDays}`)(key, () => "2026-12-01", { get: () => [] });
assert.equal(f.capaJob("ZT-1619"), "ZT1619");
assert.equal(f.capaJob("NA"), "");
assert.equal(f.capaLoss("No Losses - but System By Pass"), "No loss (system bypass)");
assert.equal(f.capaLoss(" Raw Material"), "Raw material");
assert.equal(f.capaLoss("Rejected"), "Rejected / scrapped");
assert.equal(f.capaLoss("Scrap"), "Rejected / scrapped");
assert.ok(app.includes('"Rework","Rejected / scrapped"'), "tick box on the form");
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
assert.deepEqual([S.n, S.open, S.allotted, S.rcaGiven, S.working, S.closed, S.cust, S.cost, S.avgDays], [3, 1, 0, 0, 1, 1, 1, 3000, 5]);
assert.equal(f.capaStats([{ status: "Allotted" }, { status: "RCA given" }, {}]).open, 1, "no status counts as raised");
const g = f.capaGroup(L, (c) => c.dept);
assert.deepEqual(g.map((x) => [x.k, x.n, x.open]), [["Design", 2, 2], ["QC & CMM", 1, 0]]);
// flow: raise -> allot -> RCA (ERP or MY ZT) -> QC corrects and closes
assert.ok(app.includes('const CAPA_ST=["Open","Allotted","RCA given","Working","Closed"]'));
for (const a of ['data-cpact="${a}"', 'B("allot"', 'B("rca"', 'B("close","Approve RCA and close",1)', 'B("back","Send back")']) assert.ok(app.includes(a), a);
assert.ok(app.includes('"CAPA RCA to write"') && app.includes('"CAPA RCAs to approve"') && app.includes('"fb","qc"].forEach'), "home tasks and menu badge");
assert.ok(app.includes("rcaOrig:{root:R.root,corr:R.corr,prev:R.prev||\"\"}") && app.includes("o2.qcEdited=who"), "QC corrections are marked, the person's own words kept");
const ess = await import("../netlify/ess.mjs");
const c0 = { no: 7, prob: "Pocket big", status: "Allotted", rcaEid: "e1", rcaTo: "SUNIL", backNote: "Write more", qcNote: "x", cost: 2500 };
const emp = { id: "e1", name: "SUNIL", code: "E007" };
assert.equal(ess.rcaSubmit(null, emp, {}, "b", "t").code, 404);
assert.equal(ess.rcaSubmit({ ...c0, rcaEid: "e2" }, emp, { root: "a", corr: "b" }, "b", "t").code, 403);
assert.equal(ess.rcaSubmit({ ...c0, status: "RCA given" }, emp, { root: "a", corr: "b" }, "b", "t").code, 409);
assert.ok(ess.rcaSubmit(c0, emp, { root: " ", corr: "b" }, "b", "t").error.includes("root cause"));
assert.ok(ess.rcaSubmit(c0, emp, { root: "a", corr: "" }, "b", "t").error.includes("corrective"));
const ok = ess.rcaSubmit(c0, emp, { root: " Did not check ", corr: "Re-machined", prev: "Check after 10 mm" }, "SUNIL (E007)", "2026-12-01T10:00:00Z").capa;
assert.deepEqual([ok.status, ok.root, ok.rcaBy, ok.backNote, ok.cost, ok.rcaOrig.prev], ["RCA given", "Did not check", "SUNIL (E007)", "", 2500, "Check after 10 mm"]);
const v = ess.capaForEmp({ ...c0, cost: 9, qcNote: "secret" });
assert.equal(v.back, "Write more");
assert.ok(!("cost" in v) && !("qcNote" in v) && !("rcaEid" in v), "the employee sees only what they need");
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
assert.ok(/<div class="cheer" id="cheer">(&nbsp;)?<\/div>(`:""\})?<\/div>\$\{capaCard\(\)\}/.test(my) && my.includes('api("rca",b)'), "MY ZT home shows RCA to write");
// people offered for RCA are only of the CAPA's own plant
{const a2 = app.indexOf("const capaPlEmps="), b2 = app.indexOf("const capaEmpOf=");
 const g = new Function("emps", "key", "capaUsers", "seesBoth", `${app.slice(a2, b2)};return{capaRcaList,capaPlEmps}`)(
  [{ name: "SUNIL", dept: "VMC", plant: "P1" }, { name: "AKASH", dept: "VMC", plant: "P2" }, { name: "OLD", dept: "VMC" }, { name: "LEFT", plant: "P1", status: "Left" }], key,
  () => [{ name: "Admin", role: "Admin" }, { name: "Jadhav desk", plant: "P2" }, { name: "Talwade desk", plant: "P1" }], (u) => u.role === "Admin");
 assert.deepEqual(g.capaRcaList("VMC", "P1").map((x) => x.name), ["OLD", "SUNIL", "Admin", "Talwade desk"]);
 assert.deepEqual(g.capaRcaList("VMC", "P2").map((x) => x.name), ["AKASH", "Admin", "Jadhav desk"]);
 assert.ok(app.includes("const em=capaEmpOf(R.rcaTo,R.dept,R.plant);"), "allotting checks the plant");}
// QC dashboard for a QC person (owner 2026-12-02: numbers not right for QC)
{const a3 = app.indexOf("const capaNoPl="), b3 = app.indexOf("const capaSeen=");
 const mk = (cur, rights) => new Function("curPlant", "has", `${app.slice(a3, b3)};return{capaNoPl,capaInPl,capaAll}`)(cur, (r) => rights.includes(r));
 const p2 = mk("P2", ["qc.edit"]);
 assert.ok(p2.capaInPl({ old: 1, plant: "P1" }), "old sheet CAPAs (no plant in the form) count in both plants");
 assert.ok(!p2.capaInPl({ old: 1, plant: "P1", plantOk: 1 }), "once QC sets the plant, it counts only there");
 assert.ok(!p2.capaInPl({ plant: "P1" }) && p2.capaInPl({ plant: "P2" }));
 assert.ok(mk("", []).capaInPl({ plant: "P2" }), "all plants");
 assert.ok(p2.capaAll(), "qc.edit alone sees every CAPA and the dashboard");
 assert.ok(!mk("P2", ["qc.create"]).capaAll());
 assert.ok(app.includes("if(c.old)o2.plantOk=1"), "saving an old CAPA from the form fixes its plant");
 assert.ok(!/capa\.filter\(inPlant\)|capa\.filter\(c=>(inPlant|pl)\(c\)/.test(app), "every CAPA count uses the same plant rule");
 assert.ok(app.includes('chartBox("Open CAPAs by step"') && app.includes('"Still open",`${fmt0(n("Open"))} to allot'), "My dashboard shows the same five steps");}
assert.ok(!/internal rework/i.test(app) && !/internal rework/i.test(my), "owner 2026-12-02: Internal complaint, not internal rework");
assert.ok(app.includes('s==="Internal"?"Internal complaint":"Customer complaint"'), "stored value stays Internal");
console.log("capa ok");
