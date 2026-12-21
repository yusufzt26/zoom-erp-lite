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
assert.match(body, /cogs:cogsErp\+fix,cogsErp,fix/, "COGS = ERP purchases + fixed expenses (payout and MY ZT estimate both use A.cogs)");
assert.ok(src.includes("+ fixed expenses: ${inr0(C.A.fix)}"), "the card shows the expenses as their own line");
assert.ok(/const o=\{id:"set-"\+pl[^\n]*,fx\};/.test(src), "settings Save keeps the lines");
assert.ok(src.includes("[data-pfxdel]\",b=>zaskQ(b)"), "removing a line asks first");
console.log("ok poutfixed");
