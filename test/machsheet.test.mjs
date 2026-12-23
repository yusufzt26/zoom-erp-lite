// node test/machsheet.test.mjs : Machine load > ⬆ Upload machine sheet (owner 2026-12-15 "our machine plan is not as per exactly running on the machine",
// "can i upload it so that erp can re assigne machines", "make it usable for me"): the VMC planner's Machining Load Sheet is read as it is (a block per
// machine), each row finds its plan step, Apply puts it on that machine with the sheet's hours, dates and order.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i > 0 && j > i, a); return app.slice(i, j); };
const line = a => { const i = app.indexOf(a); assert.ok(i > 0, a); return app.slice(i, app.indexOf("\n", i)); };
const src = cut("let pplMSLast=null;", "async function pplMSIn(") + cut("function pplMSApply(", "/* the whole upload back");
const helpers = [line("const pplNk="), line("const pplNums="), line("const pplAdd=")].join("\n") + "\n" + (() => { const i = app.indexOf("const pplXD="), m = /\n(?=\S)/g; m.lastIndex = i; m.exec(app); return app.slice(i, m.lastIndex); })();
const mk = (plans, macs) => new Function("plans", "macs", `const KEYM=new Map(),key=s=>String(s||"").toUpperCase().replace(/[^A-Z0-9]+/g," ").trim(),esc=x=>String(x),
  today=()=>"2026-12-15",pplD=d=>d,curPlant="P2",me={name:"T"},PPL_VF=["plates","steps"],log=[],ls={};
  const localStorage={getItem:k=>ls[k]||null,setItem:(k,v)=>ls[k]=v};
  const pplRec=no=>plans.find(p=>key(p.id)===key(no))||null,pplShut=p=>!!p.shut,pplLive=()=>plans.filter(p=>!p.shut),pplStepName=s=>s.plate?s.op+" · "+s.plate:s.op;
  const pplSet=()=>({ops:[["VMC roughing","VMC"],["VMC finishing","VMC"],["Final grinding","Grinding"]]}),pplMacN=m=>m.name+" ("+m.code+")";
  const pplMacs=(pl,t)=>macs.filter(m=>m.plant===pl&&m.type===t).map(pplMacN),pplMacFind=(n,pl)=>macs.filter(m=>pplMacN(m)===n&&(!pl||m.plant===pl));
  let n=0;const itId=()=>"n"+(++n),pplHodOk=()=>true,pplMlAll=()=>true,pplMlDeptOk=()=>true,pplVOf=p=>JSON.parse(JSON.stringify({plates:p.plates,steps:p.steps})),pplSnap=(p,w)=>{(p.vers||(p.vers=[])).push(w)},pplLog=(p,w)=>log.push(p.id+": "+w),put=[],pplPut=(p,o)=>put.push([p.id,o]);
  ${helpers}
  ${src};return{pplMSParse,pplMSScore,pplMSMac,pplMSCheck,pplMSApply,log,put}`)(plans, macs);

const macs = [["BFW Sooraj BMV 65+", "VMC/01"], ["BFW Virat Double Column", "VMC/02"], ["CVM 800", "VMC/03"], ["BFW BMV PRO 1", "VMC/04"], ["BFW BMV PRO 2", "VMC/05"], ["Takumi", "VMC/06"], ["Macpower", "VMC/07"], ["Hwacheon", "VMC/08"], ["BFW CHACKRA", "VMC/09"], ["MAKINO PS105", "VMC/10"], ["KAFO BMC 2015", "VMC/11"]]
  .map(([name, code]) => ({ name, code, type: "VMC", plant: "P2" })).concat([{ name: "Takumi", code: "VMC/06", type: "VMC", plant: "P1" }]);
const S = (id, op, plate, o) => Object.assign({ id, g: "op", op, plate, mac: "", hrs: "", ps: "", pe: "", st: "", done: "" }, o);
const plans = [
  { id: "ZT2380", plant: "P2", plates: ["Core Plate", "Manifold Front Plate", "Cavity Plate", "Cavity Plate 2", "Top Spacer Plate"], steps: [
    S("a", "VMC roughing", "Core Plate", { done: "2026-12-07" }), S("b", "VMC finishing", "Core Plate", { mac: "Macpower (VMC/07)", mA: 1 }),
    S("c", "VMC finishing", "Manifold Front Plate", { mac: "Hwacheon (VMC/08)", mA: 1 }), S("d", "VMC finishing", "Cavity Plate"), S("e", "VMC finishing", "Cavity Plate 2"),
    S("f", "VMC finishing", "Top Spacer Plate", { mac: "Takumi (VMC/06)", mA: 1, hrs: "6" }), S("g", "VMC finishing", "Top Spacer Plate", { mac: "Takumi (VMC/06)" }), { id: "h", g: "post", op: "Ready for dispatch" }] },
  { id: "ZT2373", plant: "P2", plates: ["Cavity"], steps: [S("k", "VMC finishing", "Cavity")] },
  { id: "ZT2400", plant: "P2", shut: 1, plates: [], steps: [] }];
const X = mk(plans, macs);
// machine names as written on the sheet
const L = macs.filter(m => m.plant === "P2").map(m => m.name + " (" + m.code + ")");
for (const [h, want] of [["Takumi", "Takumi (VMC/06)"], ["Macpower", "Macpower (VMC/07)"], ["BFW65", "BFW Sooraj BMV 65+ (VMC/01)"], ["VIRAT", "BFW Virat Double Column (VMC/02)"], ["CHAKRA", "BFW CHACKRA (VMC/09)"],
  ["BMV PRO 1", "BFW BMV PRO 1 (VMC/04)"], ["BMV PRO 2", "BFW BMV PRO 2 (VMC/05)"], ["Kafo", "KAFO BMC 2015 (VMC/11)"], ["Makino", "MAKINO PS105 (VMC/10)"], ["CVM800", "CVM 800 (VMC/03)"], ["Hwacheon", "Hwacheon (VMC/08)"], ["BMV", ""]])
  assert.equal(X.pplMSMac(h, L, "P2"), want, h);
// plate names: abbreviations, brackets, near spellings
assert.equal(X.pplMSScore("MFP PLATE", "Manifold Front Plate"), 1);
assert.equal(X.pplMSScore("CAVITY PLATE (493)", "Cavity Plate"), 1);
assert.ok(X.pplMSScore("CAVITY PLATE (488)", "Cavity Plate 2") >= 0.5);
assert.ok(X.pplMSScore("CORE PLATE", "Manifold Front Plate") < 0.5);
// the sheet: title row, machine row, heading, rows; the next block has heading cells left empty (columns of the first block kept); year typed wrong
const d = (y, m, dd) => (Date.UTC(y, m - 1, dd) / 864e5) + 25569;
const R = [["Machining Load Sheet"], ["Takumi"], ["Sr.", "Mould No.", "Mat.", "Job Discription", "Oprt.", "Qty", "Duration", "Plan Start", "Plan End", "Remarks"],
  [1, "ZT2373", 2085, "CAVITY", "FINISH", 1, 24, d(2026, 12, 12), d(2026, 12, 12)],
  [2, "ZT2380", 2085, "CORE PLATE", "FINISH", "1+1", 30, d(2026, 12, 14), d(2026, 12, 16)],
  [3, "ZT2380", 2085, "MFP PLATE", "FINISH", 1, 15, d(2026, 12, 30), d(2026, 1, 2)], [34], [35],
  ["Macpower"], ["Sr.", "Mould No.", "", "Job Discription", "", "", "", "Plan Start", "Plan End", "Remarks"],
  [1, "ZT2380", "", "CAVITY PLATE (493)", "FINISH", 1, 18, d(2026, 12, 17), d(2026, 12, 18)],
  [2, "ZT2380", "", "CAVITY PLATE (488)", "FINISH", 1, 18, d(2026, 12, 18), d(2026, 12, 19)],
  [3, "ZT2380", "", "GUIDE RAIL", "FINISH", 1, 4, d(2026, 12, 19), d(2026, 12, 19)],
  [4, "ZT2266", "", "CORE", "ROUGH", 1, 4, d(2026, 12, 19), d(2026, 12, 19)],
  [5, "ZT2400", "", "CORE", "ROUGH", 1, 4, d(2026, 12, 19), d(2026, 12, 19)]];
const B = X.pplMSParse(R);
assert.deepEqual(B.map(b => [b.name, b.rows.length]), [["Takumi", 3], ["Macpower", 5]], "title row and empty Sr. rows left out");
assert.equal(B[0].rows[0].ps, "2026-12-12"); assert.equal(B[0].rows[1].h, 30); assert.equal(B[1].rows[0].h, 18, "Duration column kept from the first heading");
assert.equal(B[0].rows[2].pe, "2027-01-02", "end typed as Jan 2026 after a Dec 2026 start = Jan 2027");
const C = X.pplMSCheck(B, false);
assert.deepEqual(B.map(b => b.mac), ["Takumi (VMC/06)", "Macpower (VMC/07)"], "P2 machine, not the P1 Takumi");
const r = B[1].rows;
assert.equal(r[0].s.id, "d"); assert.equal(r[1].s.id, "e", "second cavity row takes the plate not used yet");
assert.equal(r[2].pick, "-", "unknown plate left out until picked"); assert.match(r[3].e, /No plan/); assert.match(r[4].e, /closed/);
assert.equal(B[0].rows[0].s.id, "k"); assert.equal(B[0].rows[1].s.id, "b");
assert.deepEqual(C.off.map(z => z.s.id), ["f"], "auto machine on a sheet machine, not on the sheet (hand-picked g kept)");
const res = X.pplMSApply(B, C, { done: true, run: true, off: true }, "VMC Machining Plan_Dec.xlsx");
const st = id => plans.flatMap(p => p.steps).find(s => s.id === id);
assert.equal(st("k").done, "2026-12-12", "ended before today: done"); assert.equal(st("k").doneBy, "Machine sheet");
assert.equal(st("b").mac, "Takumi (VMC/06)"); assert.equal(st("b").hrs, "30"); assert.equal(st("b").st, "2026-12-14", "running today"); assert.equal(st("b").mA, undefined); assert.equal(st("b").ord, 2);
assert.equal(st("d").mac, "Macpower (VMC/07)"); assert.equal(st("d").ps, "2026-12-17"); assert.equal(st("d").pe, "2026-12-18"); assert.equal(st("d").st, ""); assert.equal(st("e").ord, 2);
assert.equal(st("c").mac, "Takumi (VMC/06)", "MFP row moved it to Takumi");
assert.equal(st("f").mac, ""); assert.equal(st("f").mNo, 1, "taken off, auto fill leaves it"); assert.equal(st("g").mac, "Takumi (VMC/06)");
assert.equal(res.np, 2); assert.equal(res.done, 1); assert.equal(res.run, 1); assert.equal(res.off, 1);
assert.ok(X.put.every(([, o]) => o && o.noAuto), "saved without the auto machine fill");
assert.ok(plans[0].vers.includes("Machine sheet upload"), "Undo version kept");
// a new plate picked by hand
const B2 = X.pplMSParse([["Macpower"], ["Sr.", "Mould No.", "Mat.", "Job Discription", "Oprt.", "Qty", "Duration", "Plan Start", "Plan End"], [1, "ZT2380", "", "GUIDE RAIL", "ROUGH", 1, 4, d(2026, 12, 20), d(2026, 12, 20)]]);
X.pplMSCheck(B2, false); B2[0].rows[0].pick = "+"; const C2 = X.pplMSCheck(B2, true); X.pplMSApply(B2, C2, { done: true, run: true, off: false }, "f");
assert.ok(plans[0].plates.includes("GUIDE RAIL")); const nw = plans[0].steps.find(s => s.plate === "GUIDE RAIL");
assert.equal(nw.op, "VMC roughing"); assert.equal(nw.mac, "Macpower (VMC/07)"); assert.equal(plans[0].steps[plans[0].steps.length - 1].op, "Ready for dispatch", "new step before the steps after plates");
// wiring
assert.ok(app.includes('id="ppl-msin"') && app.includes('id="ppl-msfile"') && app.includes("pplMSIn(e.target.files[0])"), "button + file input");
assert.ok(app.includes('!s.mac&&!s.mNo&&+s.hrs>0') && app.includes("if((s.mac||s.mNo)&&!force)return;"), "auto fill leaves taken-off steps");
console.log("machsheet ok");
// owner 2026-12-16: Dispatched right after Ready for dispatch; the PDI sits on the RFD day and waits for what RFD waits for
assert.ok(app.includes("pd.forEach(x=>L.set(x.id,ok.slice()))"), "PDI links = Ready for dispatch links");
assert.ok(app.includes("if(pplIsPdi(s)&&!s.st){const rf=S.find("), "PDI planned on the RFD day in the queue");
console.log("pdi on rfd day ok");
