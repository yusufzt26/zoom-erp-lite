// node test/poutfixed.test.mjs : a plant's monthly fixed expenses (rent, electricity ...) are added to the payout's purchases (owner 2026-12-21)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const fx = src.match(/const poutFx=pl=>[^\n]*\nconst poutFxTot=pl=>[^\n]*/);
assert.ok(fx, "fixed expenses read from the plant's settings");
const run = new Function("pouts", `const poutSetRec=pl=>pouts.find(x=>x.id==="set-"+pl)||null;${fx[0]};return [poutFxTot("P1"),poutFxTot("P2")]`);
assert.deepEqual(run([{ id: "set-P1", fx: [{ n: "Rent", a: 150000 }, { n: "Electricity", a: "200000" }, { n: "blank", a: 0 }] }]), [350000, 0]);
assert.deepEqual(run([]), [0, 0], "no settings: nothing added");
const i = src.indexOf("function poutAuto("), body = src.slice(i, src.indexOf("\n/* Plant 2 VMC", i));
assert.match(body, /cogsErp=reg\("pur",cm\),fix=poutFxTot\(pl\)/, "ERP purchases and fixed expenses kept apart");
assert.match(body, /cogs:cogsErp\+fix\+padj,cogsErp,fix,padj/, "COGS = ERP purchases + fixed expenses + the month's Purchase adjustments (payout and MY ZT estimate both use A.cogs)");
assert.match(body, /sale:saleErp\+sadj,saleErp,sadj/, "Sale = ERP sales + the month's Sales adjustments");
// the month's adjustments (owner 2026-12-31): Sales or Purchase, plus or minus, on the month record, blank for a new month
const aj = src.match(/const poutAdjL=[^\n]*\nconst poutAdjTot=[^\n]*/);
assert.ok(aj, "adjustments read from the month record");
const runA = new Function("pouts", `const poutRec=(pl,m)=>pouts.find(x=>x.id===pl+"-"+m)||null;${aj[0]};return [poutAdjTot("P1","2026-12","s"),poutAdjTot("P1","2026-12","p"),poutAdjTot("P1","2027-01","s"),poutAdjTot("P2","2026-12","p")]`);
assert.deepEqual(runA([{ id: "P1-2026-12", adj: [{ n: "Billed late", k: "s", a: 200000 }, { n: "Credit", k: "s", a: -50000 }, { n: "Scrap sold", k: "p", a: "-30000" }, { n: "Steel", a: 10000 }] }]), [150000, -20000, 0, 0]);
assert.ok(/poutPut\(pl,am,\{adj,flog\}\)/.test(src), "Save puts the adjustments on that month and logs the change");
const api = readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8"), lite = api.slice(api.indexOf("export function poutLite"), api.indexOf("\n}\n", api.indexOf("export function poutLite")));
assert.ok(!/adj/.test(lite), "HR's cut-down payout copy carries no adjustments (owner: not visible to any other user or MY ZT)");
assert.ok(src.includes("+ fixed expenses: ${inr0(C.A.fix)}"), "the card shows the expenses as their own line");
assert.ok(/const o=\{id:"set-"\+pl[^\n]*,fx\};/.test(src), "settings Save keeps the lines");
assert.ok(src.includes("[data-pfxdel]\",b=>zaskQ(b)"), "removing a line asks first");
console.log("ok poutfixed");
