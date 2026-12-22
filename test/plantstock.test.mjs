// node test/plantstock.test.mjs : separate stock for each plant (owner 2026-12-22): GRN/issue per plant, transfer, physical count, Not counted
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return app.slice(i, j); };
const src = [cut("const SLIP={", "\nfunction movements(){"), cut("function movements0(){", "const nextSlip=")].join("\n");
const make = new Function("grns", "slips", "dnotes", "items", "M", "bins", "TODAY", `
  const key=s=>String(s||"").toLowerCase().replace(/[^a-z0-9]/g,"");const IDX={};const idx={q:0};let curPlant="";
  const plantBy=id=>["P1","P2"].includes(id)?{id}:null,plantName=id=>id==="P2"?"Plant 2":"Plant 1",today=()=>TODAY;
  const lnJobs=()=>null,lnJob=()=>"",hdrJob=()=>"",lineNet=l=>+l.rate||0,dchallans=[],invoices=[],cnotes=[],dcLbl=x=>x,invNo=x=>x;
  const movements=()=>movements0();
  ${src}
  return {stockItems:pl=>{for(const k in IDX)delete IDX[k];return stockItems0(pl===undefined?curPlant:pl)},movements0,slipPl};`);
const grns = [{ no: 1, plant: "P1", date: "2026-12-01", sup: "A", lines: [{ desc: "Ejector pin 6", unit: "NOS", recv: 100, rej: 0, rate: 10 }] },
  { no: 1, plant: "P2", date: "2026-12-02", sup: "B", lines: [{ desc: "Ejector pin 6", unit: "NOS", recv: 40, rej: 0, rate: 12 }, { desc: "Spring", unit: "NOS", recv: 5, rej: 0, rate: 3 }] }];
const M = { users: [{ name: "Siddhu", plant: "P1" }, { name: "Anupma", plant: "P2" }] };
const k = "ejectorpin6";
const slips = [
  { type: "Issue", no: 1001, date: "2026-12-05", by: "Anupma", job: "ZT1", to: "Ravi", lines: [{ k, desc: "Ejector pin 6", unit: "NOS", qty: 10, rate: 10 }] }, // old slip: plant from store person
  { type: "Transfer", no: 1, plant: "P1", toPl: "P2", date: "2026-12-06", by: "Siddhu", lines: [{ k, desc: "Ejector pin 6", unit: "NOS", qty: 20, rate: 10 }] },
];
let F = make(grns, slips, [], [], M, {}, "2026-12-22");
const one = (pl, kk = k) => F.stockItems(pl).find(i => i.k === kk);
assert.equal(one("P1").bal, 80, "Plant 1: 100 in, 20 sent to Plant 2");
assert.equal(one("P2").bal, 50, "Plant 2: 40 in + 20 transfer - 10 issued by Plant 2 store");
assert.equal(one("").bal, 130, "All plants added together");
assert.deepEqual(one("").pb, { P1: 80, P2: 50 });
assert.equal(F.stockItems("P1").find(i => i.k === "spring"), undefined, "an item never at Plant 1 is not on its register");
assert.ok(!one("P1").nc, "before the count start date nothing is 'not counted'");
// from 23 Dec: physical count sets the balance; later entries add/take as usual; uncounted items with stock are marked
slips.push({ type: "Count", no: 1, plant: "P1", date: "2026-12-23", by: "Siddhu", createdAt: "2026-12-23T05:00:00Z", lines: [{ k, desc: "Ejector pin 6", unit: "NOS", qty: 30 }] });
slips.push({ type: "Issue", no: 1002, plant: "P1", date: "2026-12-23", by: "Siddhu", createdAt: "2026-12-23T07:00:00Z", job: "ZT2", to: "Raj", lines: [{ k, desc: "Ejector pin 6", unit: "NOS", qty: 5, rate: 10 }] });
F = make(grns, slips, [], [], M, {}, "2026-12-23");
assert.equal(one("P1").bal, 25, "count 30, then 5 issued");
assert.equal(one("P1").cnt, "2026-12-23"); assert.equal(one("P1").cntQ, 30); assert.equal(one("P1").adj, -50, "count took 50 off the book");
assert.ok(!one("P1").nc, "counted");
assert.ok(one("P2").nc, "Plant 2 not counted yet");
assert.ok(one("P2", "spring").nc);
assert.equal(one("P2").bal, 50, "Plant 2 untouched by Plant 1's count");
// count 0 empties the plant; average rate still from GRNs
slips.push({ type: "Count", no: 2, plant: "P2", date: "2026-12-24", by: "Anupma", lines: [{ k: "spring", desc: "Spring", unit: "NOS", qty: 0 }] });
F = make(grns, slips, [], [], M, {}, "2026-12-24");
assert.equal(one("P2", "spring").bal, 0); assert.ok(!one("P2", "spring").nc);
assert.equal(Math.round(one("P1").avg * 100) / 100, Math.round((100 * 10 + 40 * 12) / 140 * 100) / 100);
assert.equal(F.slipPl({ by: "Nobody" }), "P1", "unknown store person: Plant 1");
// pages and readers use the plant: request-from-store, GRN correction, minimum stock, Excel count sheet
assert.ok(app.includes('const it=stkOf(x.name,r.plant||"P1")') && app.includes('plant:r.plant||"P1",date:today()'), "From store uses the request's plant");
assert.ok(app.includes('stockItems(g.plant||"P1").map(i=>[i.k,i.bal])'), "GRN correction checks its own plant's stock");
assert.ok(/function lowStock\(\)\{const pl=curPlant/.test(app) && app.includes("const itemMin=(x,pl)=>"), "minimum stock per plant");
assert.ok(app.includes("async function stkCountSheet()") && app.includes("async function stkCountUp(e)"), "count sheet download / upload");
assert.ok(app.includes('function renderStock(){if(stkHodPage())return;if($("#view-stock").hidden)return;'), "stock page drawn only when shown");
console.log("plantstock ok");
