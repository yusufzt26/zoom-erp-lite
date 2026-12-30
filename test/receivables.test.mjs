// node test/receivables.test.mjs : Accounts > Receivables (owner 2026-12-30): both plants for people who see both, own plant only otherwise,
// same bills and totals as the Home Receivable card (custDues), fast list (ltT, cached per plant)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('<button id="tab-rcv" data-view="rcv">Receivables</button>') && app.includes('<section id="view-rcv"'), "tab and page");
assert.ok(app.includes('views.push("rcv")') && app.includes('["rcv","💰","Receivables"]') && app.includes('Accounts:["acct","rcv","pled"'), "in the Accounts menu after Accounts");
assert.ok(app.includes('(v==="rcv"?rcvCan():false)') && app.includes('function rcvCan(){return!!me&&(isBoss()||has("inv.view")||pledCan())}'), "who sees it");
assert.ok(app.includes('okPlants(me)'), "plants limited to the login's plants");
assert.ok(/function rcvPlant\(p\)\{const g=DGEN\+"\|"\+today\(\)\+"\|"\+p/.test(app) && app.includes("CD=custDues(ok)"), "cached per plant on DGEN + day, same source as the Home card");
assert.ok(app.includes('if(!P||$("#view-rcv").hidden)return'), "drawn only when shown");
assert.ok(/html=A\.length\?ltT\(/.test(app) && /html=L\.length\?ltT\(/.test(app), "lists through ltT (newest 200 + Excel)");
assert.ok(app.includes('LQR.rcv=') && app.includes('lqBox("rcv"'), "search box filters before drawing");
console.log("receivables ok");
