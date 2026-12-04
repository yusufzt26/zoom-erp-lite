// node test/supinv.test.mjs : Purchase > Supplier invoices page (booked GRNs + debit notes), tiles agree with the Purchase register and Home
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('<button id="tab-pinv" data-view="pinv">Supplier invoices</button>') && app.includes('<section id="view-pinv"'), "tab and page");
assert.ok(app.includes('views.push("pinv");GROUPS.pur.splice(') && app.includes('["pinv","🧾","Supplier invoices"]'), "registered in views, Purchase group and left menu");
assert.ok(app.includes('(v==="preg"||v==="pinv"?regCan("pur"):false)'), "same rights as the Purchase register");
assert.ok(app.includes('x.status==="With accounts"||sortDay(x.invDate||x.date).slice(0,7)!==mo)return;g+=grnBill(x)') && app.includes('d.reason==="Rejected at GRN"||sortDay(d.date)'), "billed = booked GRN bills by invoice date less debit notes, like the register");
assert.ok(app.includes('if(tlOn()){const B=tlData().B.filter(b=>b.kind==="sup"&&ok(b))'), "To pay from Tally when it is on");
assert.ok(app.includes('PER_RENDER.pinv=renderPinv') && app.includes('id="per-pinv"') && app.includes('id="prj-pinv"'), "period, project and plant filters");
assert.ok(app.includes('s0(v);if(navCur()==="pinv")renderPinv()}}'), "page draws when opened and on refresh");
assert.ok(app.includes('[["sal","sreg"],["pur","preg"]].forEach(([g,v])=>{const i=GROUPS[g].indexOf(v);if(i>=0)GROUPS[g].splice(i,1)})'), "registers leave the Sales and Purchase groups");
assert.ok(app.includes('MNAV.find(s=>s[0]==="Accounts")') && app.includes('g.after(...["#tab-sreg","#tab-preg"]'), "registers go under Stock & accounts after GST & tax");
assert.ok(app.includes('const AGE_T=["0-30 days","31-60 days","61-90 days","Over 90 days"]') && app.includes("PINV_SHOW[\"a\"+i]"), "To pay split by age, each age lists its bills");
assert.ok(app.includes('obills.filter(o=>o.kind==="sup").forEach(o=>R.push({k:"o"'), "opening bills listed under To pay");
assert.ok(app.includes('["Production",L.filter(x=>PR.includes(x[0]))],["Accounts",L.filter(x=>AC.includes(x[0]))]') && app.includes('["Store",L.filter('), "Stock & accounts split into Store, Production and Accounts");
assert.ok(app.includes('A.splice(k+1,0,["dnv","↩️","Debit notes"])') && app.includes('id="tab-dnv"') && app.includes('(v==="dnv"?has("dn.view"):false)') && app.includes('if(v==="dnv"){s0(can("acct")?"acct":v)'), "Debit notes menu item opens Accounts at the debit notes box");
assert.ok(app.includes('if(m)m[0]="Masters & admin"'), "Masters & admin heading");
console.log("supinv ok");
