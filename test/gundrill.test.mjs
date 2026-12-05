// node test/gundrill.test.mjs : Gun drilling calculator on Plant 1 quotations, rate lookup (customer rate > last quoted > default), minimum per part, Excel upload, quoted part rate for job work
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
for (const id of ['id="gdRates"', "data-gdopen=", "function renderGdCalc(", "function renderGdRates(", "function gdImport(", "_gd,...rec}=d"]) assert.ok(app.includes(id), "missing " + id);
assert.ok(app.includes("function jwRateFor(cust,proc,part){"), "job work rate looks at the quoted part rate first");
const fns = app.slice(app.indexOf("const GD_TYPES="), app.indexOf("let customers=store.get("));
const imp = app.slice(app.indexOf("function gdImportRows("), app.indexOf("async function gdImport("));
const key = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const ctx = { M: {}, deals: [], key, store: { get: (k, d) => d }, qtNo: (d) => d.no, dealKey: (d) => d.no, today: () => "2026-12-05", me: { name: "T" },
  itNum: (v) => { if (v == null || v === "") return ""; const n = parseFloat(String(v).replace(/,/g, "")); return isFinite(n) ? n : ""; }, custByName: (n) => ({ name: String(n).trim() }) };
const f = new Function("ctx", `with(ctx){${fns};${imp};return{gdIndex,gdType,gdParse,gdRate,gdLast,gdMinFor,gdNew,gdFromLine,gdApply,gdCalc,qtPartRate,gdLastAll,gdImportRows}}`)(ctx);

// hole types from the words used on old quotations
assert.equal(f.gdType("SIDE COOLING HOLES"), "Cooling holes");
assert.equal(f.gdType("STRAIGHT HOLE"), "Cooling holes");
assert.equal(f.gdType("COUNTER WITH TAPPING"), "Counter");
assert.equal(f.gdType("LIFTING HOLES WITH TAPPING"), "Lifting holes");
assert.equal(f.gdType("SIDE RELIEF HOLES"), "Relief holes");
assert.equal(f.gdType("Ejector Relief Holes"), "Relief holes");
assert.equal(f.gdType("ANGULAR HOLES"), "Angular holes");
assert.equal(f.gdType("BAFFLES HOLES"), "Baffle holes");
assert.equal(f.gdType("Tapping"), "Tapping holes");
assert.equal(f.gdType("GRINDING"), "");

// old ERP text
let p = f.gdParse("EM25-31 CAVITY / COOLING HOLES : 1874 X 1.5/MM / BAFFLE HOLES : 226 X 1.5/MM / COUNTER : 9 X 150/NOS / LABOUR CHARGES FOR GUN DRILLING");
assert.equal(p.part, "EM25-31 CAVITY");
assert.deepEqual(p.rows.map((r) => [r.t, r.q, r.r]), [["Cooling holes", 1874, 1.5], ["Baffle holes", 226, 1.5], ["Counter", 9, 150]]);
p = f.gdParse("LABOUR CHARGES FOR GUN DRILLING OF 75558 Cavity / Cooling Holes : 3005 mm / Counter : 4 Nos");
assert.equal(p.part, "75558 Cavity");
assert.deepEqual(p.rows.map((r) => [r.t, r.q, r.r]), [["Cooling holes", 3005, ""], ["Counter", 4, ""]]);
p = f.gdParse("X / COOLING HOLES : 12,153 X 1 = 12153/- / RELIEF HOLE DIA 11 : 1850 X 1.5/mm");
assert.deepEqual(p.rows.map((r) => [r.t, r.q, r.r, r.dia]), [["Cooling holes", 12153, 1, ""], ["Relief holes", 1850, 1.5, 11]]);

// last quoted builds itself from saved quotations, newest first; customer rate beats it; default for new customers
ctx.deals.push(
  { no: "ZQ/1", plant: "P1", cust: "MARCOPOLO", qtDate: "2026-01-10", lines: [{ desc: "A / COOLING HOLES : 100 X 1.2/MM / LABOUR CHARGES FOR GUN DRILLING", rate: 120 }] },
  { no: "ZQ/2", plant: "P1", cust: "MARCOPOLO", qtDate: "2026-06-10", lines: [{ desc: "B CORE / COOLING HOLES : 100 X 1.25/MM / COUNTER : 2 X 100/NOS / LABOUR CHARGES FOR GUN DRILLING", rate: 325 }] },
  { no: "JQ/9", plant: "P2", cust: "MARCOPOLO", qtDate: "2026-07-10", lines: [{ desc: "GUN DRILLING / COOLING HOLES : 100 X 9/MM", rate: 900 }] });
assert.deepEqual(f.gdRate("Marcopolo", "Cooling holes", ""), { rate: 1.25, src: "last", no: "ZQ/2", dt: "2026-06-10", der: false }, "Plant 2 quotations are left out");
assert.deepEqual(f.gdRate("New Co", "Cooling holes", ""), { rate: "", src: "" });
ctx.M.gdRates = [{ cust: "", type: "Cooling holes", dmin: "", dmax: "", rate: 1.5 }, { cust: "", type: "Counter", rate: 150 }, { cust: "MARCOPOLO", type: "Cooling holes", dmin: "", dmax: "", rate: 1.3 },
  { cust: "MARCOPOLO", type: "Cooling holes", dmin: 20, dmax: 32, rate: 2 }, { cust: "", type: "Minimum per part", rate: 500 }];
assert.equal(f.gdRate("New Co", "Cooling holes", "").src, "default");
assert.equal(f.gdRate("Marcopolo", "Cooling holes", "").rate, 1.3, "customer rate beats last quoted");
assert.equal(f.gdRate("Marcopolo", "Cooling holes", 25).rate, 2, "dia band");
assert.equal(f.gdRate("Marcopolo", "Cooling holes", 10).rate, 1.3, "outside the band: the all-sizes rate");
assert.equal(f.gdRate("Marcopolo", "Counter", "").rate, 100, "no customer rate for counter: last quoted");
assert.equal(f.gdMinFor("Marcopolo"), 500);

// calculator: text, total, minimum per part
const l = { desc: "", hsn: "998898", qty: 1, unit: "NOS", rate: "" };
l.gd = f.gdNew("EM26-44 Cavity");
l.gd.rows[0].q = 1000; l.gd.rows[4].q = 3;
let c = f.gdApply(l, "Marcopolo");
assert.equal(c.total, 1300 + 300);
assert.equal(l.rate, 1600);
assert.equal(l.desc, "LABOUR CHARGES FOR GUN DRILLING OF EM26-44 Cavity\nCooling holes : 1000 mm x 1.3 = 1300/-\nCounter : 3 Nos x 100 = 300/-");
l.gd.show = false; f.gdApply(l, "Marcopolo");
assert.equal(l.desc, "LABOUR CHARGES FOR GUN DRILLING OF EM26-44 Cavity\nCooling holes : 1000 mm\nCounter : 3 Nos");
l.gd.rows[0].q = 100; l.gd.rows[4].q = ""; c = f.gdApply(l, "Marcopolo");
assert.ok(c.minHit); assert.equal(l.rate, 500);
assert.ok(l.desc.endsWith("Minimum charge per part : 500/-"));
l.gd.rows[0].r = 4; l.gd.rows[0].own = 1; f.gdApply(l, "Marcopolo");
assert.equal(l.rate, 500, "typed rate kept, still under the minimum");
l.gd.rows[0].q = 200; f.gdApply(l, "Marcopolo"); assert.equal(l.rate, 800);
// the calculator's own text reads back the same
const back = f.gdFromLine({ desc: "LABOUR CHARGES FOR GUN DRILLING OF P1\nCooling holes (Dia 8) : 500 mm x 1.5 = 750/-\nCounter : 2 Nos x 150 = 300/-" });
assert.equal(back.part, "P1");
assert.deepEqual([back.rows[0].q, back.rows[0].r, back.rows[0].dia, back.rows[0].own], [500, 1.5, 8, 1]);

// accepted quotation: job work inward / invoice use the quoted rate of that part
assert.equal(f.qtPartRate("Marcopolo", "b core"), 325);
assert.equal(f.qtPartRate("Marcopolo", "unknown part"), "");
assert.ok(f.gdLastAll().some((x) => x.cust === "MARCOPOLO" && x.t === "Counter" && x.rate === 100));

// quotations with mm / Nos only: the rate is worked out from the part total (real Elite Mega quotes, Nov 2026)
ctx.deals.push(
  { no: "ZQ/0245", plant: "P1", cust: "ELITE", qtDate: "2025-11-14", lines: [{ desc: "EM25-31 CAVITY / COOLING HOLES : 1874 X 1.5/MM / COUNTER : 9 X 150/NOS / LABOUR CHARGES FOR GUN DRILLING", rate: 4161 }] },
  { no: "ZQ/0202", plant: "P1", cust: "ELITE", qtDate: "2026-11-10", lines: [{ desc: "EM-26-56 CAVITY / Straight Holes : 5498 mm / Counter : 18 Nos / LABOUR CHARGES FOR GUN DRILLING", rate: 12596 }] },
  { no: "ZQ/0203", plant: "P1", cust: "ODD", qtDate: "2026-11-10", lines: [{ desc: "X / Straight Holes : 1000 mm / LABOUR CHARGES FOR GUN DRILLING", rate: 1234 }] });
ctx.M.gdRates = [];
let w = f.gdRate("Elite", "Cooling holes", "");
assert.deepEqual([w.rate, w.no, w.der], [1.8, "ZQ/0202", true]);
assert.equal(f.gdRate("Elite", "Counter", "").rate, 150);
assert.equal(f.gdRate("Odd", "Cooling holes", "").rate, "", "1.234 per mm is not a round rate: not used");

// Excel upload
ctx.M.gdRates = [];
const n = f.gdImportRows([["Gun drilling rates"], ["Customer", "Hole type", "Dia from", "Dia to", "Rate"], ["Default", "Cooling holes", "", "", 1.5], ["ELITE", "Counter", "", "", 150], ["ELITE", "Counter", "", "", 160], ["X", "Grinding", "", "", 5], ["", "Minimum charge", "", "", 500]]);
assert.deepEqual(n, { add: 3, upd: 1, bad: 1 });
assert.equal(ctx.M.gdRates.find((r) => r.cust === "ELITE").rate, 160);
assert.equal(ctx.M.gdRates.find((r) => r.type === "Minimum per part").cust, "");
console.log("gundrill ok");
