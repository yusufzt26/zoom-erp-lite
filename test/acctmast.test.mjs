// node test/acctmast.test.mjs : owner 2027-01-01 "for accounts, make supplier and customer, and item master visible".
// Accounts (job or department) opens Masters with Suppliers, Customers and Items only, view only unless a Masters tick is given.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const line = s => { const i = app.indexOf(s); assert.ok(i >= 0, s); return app.slice(i, app.indexOf("\n", i)); };
const src = [line("const acctMast="), line("const mastAcctRO="), line("const MAST_HOD=")].join("\n");
const run = (me, rights = []) => new Function("me", "rights", `const isRole=(...r)=>r.includes(me.role),has=r=>rights.includes(r);
  ${src}; return {ro:mastAcctRO(),lim:mastLim()}`)(me, rights);
assert.deepEqual(run({ name: "SAROJ", role: "Accounts", dept: "Accounts" }), { ro: true, lim: true }, "Accounts job, no Masters tick: view only, 3 lists");
assert.deepEqual(run({ name: "X", role: "Staff", dept: "Accounts" }), { ro: true, lim: true }, "Accounts department counts too");
assert.deepEqual(run({ name: "SAROJ", role: "Accounts", dept: "Accounts" }, ["mast.view"]), { ro: false, lim: true }, "with Masters tick: edits, still 3 lists");
assert.deepEqual(run({ name: "B", role: "Director", dept: "Accounts" }), { ro: false, lim: false }, "Director unchanged");
assert.deepEqual(run({ name: "S", role: "Sales", dept: "Sales" }), { ro: false, lim: false }, "others unchanged");
assert.ok(line("const can=v=>").includes('||(v==="mast"&&typeof mastAcctRO==="function"&&mastAcctRO())'), "Masters page opens for Accounts");
assert.ok(line("const mastHodOff=").includes("acctMast()"), "an Accounts HOD is not shut out by the HOD rule");
assert.ok(line("const projCan=").includes("mastAcctRO()"), "Accounts is not sent to Projects only");
assert.ok(app.includes("function mastROrows(B)") && (app.match(/mastROrows\(/g) || []).length >= 4, "rows switched off in all 3 lists");
assert.ok(app.includes("const ro=!!x&&typeof mastAcctRO===\"function\"&&mastAcctRO()&&!K.ok();") && app.includes("if(ro)return;const val={}"), "detail window view only, no Save");
console.log("ok acctmast");
