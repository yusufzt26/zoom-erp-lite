// "Offline, will retry" for planners / Admin (2026-12-20): the start-up plan fills saved all 83 plans (~9 MB with undo copies) in one call,
// the server answered 413 (over 6 MB) every 15 s and nothing those users saved reached the server. Saves now go in parts under 2.5 MB,
// and a server answer is shown as "Not saved, will retry", not "Offline".
import assert from "node:assert";import {readFileSync} from "node:fs";
const app=readFileSync(new URL("../app.html",import.meta.url),"utf8");
const src=app.slice(app.indexOf("const CLOUD_MAX="),app.indexOf("async function cloudRenumber(list){"));
const cloud={pending:new Map(),busy:false,status:"ok"};const server=new Map(),badges=[],calls=[];let timer=null;
const api=async(path,o)=>{const body=JSON.stringify(o.body);calls.push(body.length);if(body.length>6e6)throw Object.assign(new Error("Server error"),{status:413});
  o.body.changes.forEach(c=>server.set(c.coll+"\u0001"+c.id,c));return{results:o.body.changes.map(c=>({coll:c.coll,id:c.id,rev:1}))}};
const F=new Function("cloud","api","cloudBadge","cloudSoon","cloudPull","toast","$","cloudRenumber","cloudKeep",src+";return{cloudFlush,cloudPart}")(
  cloud,api,s=>{cloud.status=s;badges.push(s)},ms=>{timer=ms},async()=>{},()=>{},()=>null,async()=>{},()=>{});
const big="x".repeat(105000);
for(let i=0;i<83;i++)cloud.pending.set("plans\u0001ZT"+(2350+i),{coll:"plans",id:"ZT"+(2350+i),data:{no:"ZT"+(2350+i),vers:[big]}});
cloud.pending.set("saved\u00011",{coll:"saved",id:"1",data:{no:1}});
for(let n=0;n<20&&cloud.pending.size;n++)await F.cloudFlush();
assert.strictEqual(cloud.pending.size,0,"every change saved");assert.strictEqual(server.size,84);
assert.ok(calls.every(n=>n<3e6),"each call under 3 MB: "+calls.join(","));assert.ok(!badges.includes("offline")&&!badges.includes("srv"));
assert.strictEqual(F.cloudPart().length,0);
// one record bigger than a part still goes alone; a 413 keeps it and says Not saved, will retry
cloud.pending.set("plans\u0001HUGE",{coll:"plans",id:"HUGE",data:{v:"y".repeat(6.5e6)}});cloud.pending.set("saved\u00012",{coll:"saved",id:"2",data:{no:2}});
await F.cloudFlush();assert.strictEqual(cloud.status,"srv");assert.ok(cloud.pending.has("plans\u0001HUGE"));assert.strictEqual(timer,60000,"too big: next try after a minute");
assert.ok(!server.has("saved\u00012"),"the huge record went alone");
await F.cloudFlush();assert.ok(server.has("saved\u00012"),"the huge record goes to the back, so it never blocks other saves");
console.log("syncsplit ok");
