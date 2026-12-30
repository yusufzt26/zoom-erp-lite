import test from "node:test";import assert from "node:assert";import fs from "node:fs";
const app=fs.readFileSync(new URL("../app.html",import.meta.url),"utf8");
test("Projects dashboard, Sales orders and Credit notes closed for Plant 1 (owner 2026-12-30)",()=>{
  assert.ok(app.includes('const P1_PG_OFF=["pjd","so","cn","pj"];'),"pages");
  assert.ok(app.includes('const p1PgOff=()=>!!me&&(curPlant==="P1"||(!curPlant&&userPlant()==="P1"&&!isRole("Admin","Director")));'),"Plant 1 rule");
  assert.ok(app.includes('(v==="mast"&&mastHodOff())||(P1_PG_OFF.includes(v)&&p1PgOff())||'),"can() closes the pages and their menu entries");
  assert.ok(app.includes('else P1_PG_OFF.forEach(x=>{const t=$("#tab-"+x);if(t)t.hidden=!can(x)})'),"plant switch hides the tabs");
  assert.ok(app.includes('function sdOpen(t,rec,isNew){if(t==="so"&&!can("so")){p1NoPg("so");return}'),"no sales order form in Plant 1");
  assert.ok(app.includes('function ntFromInv(v,full){if(!can("cn")){p1NoPg("cn");return}'),"no credit note from a Plant 1 invoice");
  assert.ok(app.includes('has("cn.create")&&can("cn")?`<button class="btn" type="button" id="sd-mkcn">'),"Credit note button hidden");
  assert.ok(app.includes('&&can("so")?`<button class="btn" id="dl-so"'),"Make sales order on quotation hidden");
  assert.ok(app.includes('function invViaSO(d){if(!has("so.create")||!can("so")){'),"invoice from customer PO without making an SO");
  assert.ok(app.includes('const mnavPin=h=>h===MNAV_P1&&p1PgOff()&&!mnavP1Fold();'),"Production section kept open for Plant 1");
  assert.ok(app.includes('const on=h===open||mnavPin(h);'),"menu draws it open");
  assert.ok(app.includes('function pdiRows(){if(p1PgOff())return[];'),"no PDI lists/alerts for Plant 1");
  assert.ok(app.includes('const pdiDocMiss=x=>(x&&x.plant)==="P1"?[]:['),"Plant 1 challans/invoices never wait for a PDI");
  assert.ok(app.includes('${esc(v==="qc"&&p1PgOff()?"CAPA":t)}'),"menu says CAPA for Plant 1");
});
