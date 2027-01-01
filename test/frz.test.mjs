// ERP pause recorder (owner 2027-01-01 "every users pc is freezing"): browser notes pauses over 1 s, /api/frz keeps them outside sync
import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
import {cleanFrz,frzId,FRZ_DAY_MAX} from "../netlify/frz.mjs";
const app=readFileSync(new URL("../app.html",import.meta.url),"utf8"),api=readFileSync(new URL("../netlify/functions/api.mjs",import.meta.url),"utf8");
test("cleanFrz keeps only pauses of 1 s or more, cut to known fields",()=>{
  assert.equal(cleanFrz({ms:400}),null);assert.equal(cleanFrz(null),null);
  const x=cleanFrz({ms:3200.4,at:"2027-01-01T08:00:00.000Z",v:"home<script>",sc:[{f:"renderHome",i:"TimerHandler:setTimeout",ms:3000,fl:10,extra:1}],dom:123456,evil:"x"});
  assert.equal(x.ms,3200);assert.equal(x.v,"homescript");assert.equal(x.sc[0].f,"renderHome");assert.equal(x.sc[0].extra,undefined);assert.equal(x.evil,undefined);assert.equal(x.dom,123456);
  assert.match(cleanFrz({ms:1500,at:"bad"}).at,/^\d{4}-\d{2}-\d{2}T/);assert.ok(FRZ_DAY_MAX>=100);
  assert.equal(frzId("RAM 'X'","2027-01-01"),"RAM _X_|2027-01-01");
});
test("frz is kept out of every browser's sync and read only by Admin / Director",()=>{
  assert.match(api,/const NOSYNC = \[[^\]]*"frz"/);assert.match(api,/path === "frz"/);assert.match(api,/u\.role === "Director"/);
});
test("the ERP notes long frames and sends them at most every 2 minutes",()=>{
  assert.match(app,/"long-animation-frame"/);assert.match(app,/e\.duration<1000/);assert.match(app,/setInterval\(frzSend,120000\)/);
  assert.match(app,/id="frzPanel" data-ut="alerts"/);assert.match(app,/renderPca\(\);renderFrz\(\)/);
});
