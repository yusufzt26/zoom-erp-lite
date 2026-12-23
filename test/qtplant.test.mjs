// node test/qtplant.test.mjs : RFQs and quotations follow the plant at the top of the screen; someone kept to Plant 1 never sees Plant 2 RFQs or their follow-ups
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const grab = re => { const m = app.match(re); assert.ok(m, String(re)); return m[1]; };
const make = new Function("S", `let curPlant=S.cur,me=S.me,all=S.all;const seeAllSales=()=>all;const deals=S.deals;const dealKey=d=>String(d.no);
  const inPlant=${grab(/const inPlant=(x=>[^\n]*?);\n/)};const dealBy=k=>deals.find(x=>dealKey(x)===String(k));
  const myDeal=${grab(/const myDeal=(d=>[^\n]*?);\n/)};const myFup=${grab(/const myFup=(f=>\{[^\n]*?\});\n/)};return{myDeal,myFup}`);
const deals = [{ no: 1, plant: "P1", owner: "Ravi" }, { no: 2, plant: "P2", owner: "Amol" }, { no: 3, owner: "Amol" }];
const fups = [{ deal: "1", by: "Amol" }, { deal: "2", by: "Amol" }, { by: "Amol" }];
// Plant 1 salesperson who may see everyone's enquiries: only Plant 1 (old enquiries without a plant are Plant 1)
let R = make({ cur: "P1", me: { name: "Ravi" }, all: true, deals });
assert.deepEqual(deals.filter(R.myDeal).map(d => d.no), [1, 3]);
assert.deepEqual(fups.filter(R.myFup).map(f => f.deal || "-"), ["1", "-"]);
// Plant 1 salesperson with own enquiries only: their own, and only in Plant 1
R = make({ cur: "P1", me: { name: "Amol" }, all: false, deals });
assert.deepEqual(deals.filter(R.myDeal).map(d => d.no), [3]);
// All plants (Admin, Director, or someone allowed both plants): everything, as before
R = make({ cur: "", me: { name: "Boss" }, all: true, deals });
assert.deepEqual(deals.filter(R.myDeal).map(d => d.no), [1, 2, 3]);
assert.equal(fups.filter(R.myFup).length, 3);
// other lists that mixed plants: PO approvals and POs to receive (lfOk), Home to-do counts and menu badges, returnable challans, Accounts GRN lists
assert.ok(app.includes("const lfOk=(k,job,parts,x)=>{if(x&&!inPlant(x))return false;"), "lists with project / plant pickers keep to the header plant");
assert.ok(app.includes("const W=[];const IP=A=>A.filter(inPlant);"), "Home to-do counts use the header plant");
assert.ok(app.includes("const L=IP(saved).filter(poPendAppr);add(L.length,\"POs to approve\""), "POs to approve count");
assert.ok(app.includes("const RP=rgps.filter(inPlant)"), "returnable challans list");
assert.ok(app.includes('grns.filter(g=>inPlant(g)&&g.status==="With accounts")'), "Accounts GRNs to book");
console.log("qtplant ok");
