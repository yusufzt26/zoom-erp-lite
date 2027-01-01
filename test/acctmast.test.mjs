// node test/acctmast.test.mjs : owner 2027-01-01 "for accounts, make supplier and customer, and item master visible".
// then "accounts editable": Accounts (job or department) opens and edits Masters > Suppliers, Customers and Items only, with or without a Masters tick.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const line = s => { const i = app.indexOf(s); assert.ok(i >= 0, s); return app.slice(i, app.indexOf("\n", i)); };
const src = [line("const acctMast="), line("const mastAcctOn="), line("const MAST_HOD=")].join("\n");
const run = (me, rights = []) => new Function("me", "rights", `const isRole=(...r)=>r.includes(me.role),has=r=>rights.includes(r);
  ${src}; return {on:mastAcctOn(),acc:acctMast(),lim:mastLim()}`)(me, rights);
assert.deepEqual(run({ name: "SAROJ", role: "Accounts", dept: "Accounts" }), { on: true, acc: true, lim: true }, "Accounts job, no Masters tick: page opens, 3 lists");
assert.deepEqual(run({ name: "X", role: "Staff", dept: "Accounts" }), { on: true, acc: true, lim: true }, "Accounts department counts too");
assert.deepEqual(run({ name: "SAROJ", role: "Accounts", dept: "Accounts" }, ["mast.view"]), { on: false, acc: true, lim: true }, "with Masters tick: still 3 lists");
assert.deepEqual(run({ name: "B", role: "Director", dept: "Accounts" }), { on: false, acc: false, lim: false }, "Director unchanged");
assert.deepEqual(run({ name: "S", role: "Sales", dept: "Sales" }), { on: false, acc: false, lim: false }, "others unchanged");
assert.ok(line("const can=v=>").includes('||(v==="mast"&&typeof mastAcctOn==="function"&&mastAcctOn())'), "Masters page opens for Accounts");
assert.ok(line("const mastHodOff=").includes("acctMast()"), "an Accounts HOD is not shut out by the HOD rule");
assert.ok(line("const projCan=").includes("mastAcctOn()"), "Accounts is not sent to Projects only");
assert.ok(!app.includes("mastROrows"), "no locked rows any more");
assert.ok(line("function renderMastCusts(){").includes('ed=has("mast.edit")||has("sales.edit")||(typeof acctMast==="function"&&acctMast())'), "customer rows editable for Accounts");
assert.ok(app.includes('has("dc.create")||(typeof acctMast==="function"&&acctMast()),save:()=>{saveCusts()'), "Accounts can add a customer");
console.log("ok acctmast");
