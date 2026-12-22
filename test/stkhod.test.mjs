// node test/stkhod.test.mjs : Stock & issue for HODs (owner 2026-12-22): only what is in stock and what was issued to their department and person,
// view only, no rates / values / vendors / customers / Excel; Tool Room, VMC and Grinding HODs get the page; Store, Purchase, Accounts keep the full page.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const fn = n => { const i = app.indexOf(n); assert.ok(i >= 0, n + " exists"); return app.slice(i, app.indexOf("\n", app.indexOf("return true}", i)) + 1) };
assert.ok(app.includes('<div class="panel stack" id="stkHod" hidden></div>'), "HOD panel on the Stock page");
assert.ok(app.includes('function renderStock(){if(stkHodPage())return;'), "the full register is not built for the HOD view");
assert.ok(app.includes('||(v==="stock"&&stkHodSee())'), "Tool Room / VMC / Grinding HODs can open the page");
assert.ok(/const stkHodSee=\(\)=>\{try\{return hodOfAny\(\/\^\(tool\\s\*room\|vmc\|machining\|grinding\)\$\/i\)/.test(app), "the three departments");
assert.ok(app.includes('mastIsHod(me)&&!has("stock.issue")&&!hodOfAny(/^(store|purchase|accounts?)$/i)'), "store / purchase / accounts HODs and issuers keep the full page");
const P = fn("function stkHodPage(){");
for (const bad of ["avg", "i.value", "₹", "fmt(", "data-ltx", "Export", "data-ledger", "data-bin", "<input data-", "party", "x.sup", "cust"]) assert.ok(!P.includes(bad), "HOD view has no " + bad);
assert.ok(P.includes("limN(\"stkh-in\",200)") && P.includes("limMore(\"stkh-iss\""), "newest 200 rows, Show all for the rest");
assert.ok(P.includes("my.includes(x.dept)"), "issued list only for the HOD's own departments");
const S = fn("function stkIssued(){");
assert.ok(S.startsWith("function stkIssued(){const g=DGEN+") , "issued list kept per data change (speed)");
assert.ok(app.includes('["store","📦","Store",can("grn")||stkFull()]') && app.includes('if(stkFull()&&homeSee("stock"))K.push(kpi("Stock value"'), "no stock value on Home for the HOD view");
assert.ok(app.includes('function renderReorder(){const P=$("#reorderPanel");if(!P||stkHodOn())return;'), "no reorder work in the HOD view");
console.log("stkhod ok");
