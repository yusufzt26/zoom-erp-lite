// node test/tlplant.test.mjs : with one Tally company for both plants, To collect / To pay / Collected / Paid are split by plant bill by bill
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => src.slice(src.indexOf(a), src.indexOf(b));
const line = (a) => { const i = src.indexOf(a); return src.slice(i, src.indexOf("\n", i)); };
const code = [line("const key="), line("const OLD_PRE="), line("const tlAll="), line("const tlStatus="), line("const tlMap="), cut("const tlRef=", "function tlData(){"), cut("function tlData(){", "/* first day Tally sent purchase totals")].join("\n");
let curPlant = "", tally = [], map = {};
const ctx = {
  KEYM: new Map(), plants: () => [{ id: "P1", pre: "Z" }, { id: "P2", pre: "J" }],
  customers: [{ name: "Jyoti Plastics" }, { name: "Kiran Moulds" }, { name: "Both Plants Co" }], suppliers: [{ name: "Kirti Alloys" }, { name: "Sai Heat Treat" }],
  invoices: [{ cust: "Kiran Moulds", plant: "P2", no: 304 }, { cust: "Kiran Moulds", plant: "P2", no: 305 }, { cust: "Both Plants Co", plant: "P1", no: 10 }, { cust: "Both Plants Co", plant: "P2", no: 11 }, { cust: "Both Plants Co", plant: "P2", no: 12 }],
  invNos: (x) => [(x.plant === "P2" ? "J" : "Z") + String(x.no).padStart(4, "0")], invTot: () => 1000,
  grns: [{ sup: "Kirti Alloys", plant: "P2", inv: "KA/881", status: "Booked" }, { sup: "Kirti Alloys", plant: "P1", inv: "KA/882", status: "Booked" }, { sup: "Kirti Alloys", plant: "P1", inv: "KA/883", status: "Booked" },
    { sup: "Sai Heat Treat", plant: "P2", inv: "77", status: "Booked" }],
  grnCalc: () => ({ total: 500 }), obills: [],
  store: { get: (k) => (k === "tally" ? tally : map) },
};
const f = new Function(...Object.keys(ctx), "curPlantRef",
  "let curPlant='';const inPlant=x=>!curPlant||(x.plant||'P1')===curPlant;const withPlant=(id,fn)=>{const k=curPlant;curPlant=id;try{return fn()}finally{curPlant=k}};const me=null;const isRole=()=>false,has=()=>false;\n" +
  code + "\nreturn {tlData,tlDue,tlVch,withPlant,tlRef};")(...Object.values(ctx));
const co = "Zoom Technologies 26-27";
tally = [{ t: "s", at: new Date().toISOString() },
  { t: "l", co, name: "Jyoti Plastics", kind: "cust", due: 1500 }, { t: "l", co, name: "Kiran Moulds", kind: "cust", due: 2000 }, { t: "l", co, name: "Both Plants Co", kind: "cust", due: 0 },
  { t: "l", co, name: "Kirti Alloys", kind: "sup", due: 900 }, { t: "l", co, name: "Sai Heat Treat", kind: "sup", due: 300 },
  { t: "b", co, kind: "cust", ledger: "Jyoti Plastics", bill: "Z1647/26-27", date: "2026-11-01", due: 1000 }, { t: "b", co, kind: "cust", ledger: "Jyoti Plastics", bill: "J0304", date: "2026-11-02", due: 500 },
  { t: "b", co, kind: "cust", ledger: "Kiran Moulds", bill: "1234", date: "2026-11-02", due: 1200 }, // no letter: Kiran buys from Plant 2; 800 on account: Plant 2 too
  { t: "b", co, kind: "sup", ledger: "Kirti Alloys", bill: "KA-881", date: "2026-11-03", due: 400 }, { t: "b", co, kind: "sup", ledger: "Kirti Alloys", bill: "KA/882", date: "2026-11-03", due: 500 },
  { t: "b", co, kind: "sup", ledger: "Sai Heat Treat", bill: "INV-9", date: "2026-11-03", due: 300 },
  { t: "v", co, type: "rcpt", ledger: "Jyoti Plastics", amt: 700, narr: "Against J304 and J305", date: "2026-11-10", no: "1" },
  { t: "v", co, type: "rcpt", ledger: "Kiran Moulds", amt: 600, narr: "", date: "2026-11-10", no: "2" },
  { t: "v", co, type: "rcpt", ledger: "Both Plants Co", amt: 100, narr: "Z0010 and J0011", date: "2026-11-10", no: "3" },
  { t: "v", co, type: "pay", ledger: "Sai Heat Treat", amt: 250, narr: "", date: "2026-11-10", no: "4" },
  { t: "v", co, type: "pay", ledger: "Kirti Alloys", amt: 50, narr: "", date: "2026-11-10", no: "5" }];
const by = (fn) => ["P1", "P2"].map((p) => f.withPlant(p, fn));
assert.equal(f.tlRef("J0304/26-27"), "J304"); assert.equal(f.tlRef("KA-881"), f.tlRef("KA/881"));
assert.deepEqual(by(() => f.tlDue("cust")), [1000, 500 + 1200 + 800], "customer bills: by Z/J, else the plant the customer buys from");
assert.deepEqual(by(() => f.tlDue("sup")), [500, 400 + 300], "supplier bills: by the GRN with that invoice number, else the supplier's plant");
const amt = (t) => f.tlVch(t).reduce((a, v) => a + v.amt, 0);
assert.deepEqual(by(() => amt("rcpt")), [0, 700 + 600 + 100], "receipts: bill numbers in the narration, else the customer's plant (Both Plants Co mostly buys from Plant 2)");
assert.deepEqual(by(() => amt("pay")), [50, 250], "payments: the supplier's plant (Kirti Alloys mostly Plant 1)");
assert.equal(f.tlDue("cust") + f.tlDue("sup"), 3500 + 1200, "both plants together still match Tally");
map = { co: { [co]: "P2" } };
assert.deepEqual(by(() => f.tlDue("sup")), [0, 1200], "a Tally company set to one plant puts everything there");
console.log("tlplant: ok");
