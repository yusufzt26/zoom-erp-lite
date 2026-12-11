// speed fixes 2026-12-11: machine lookups kept per click, Actions-menu scan only on new rows, no body:has() style rules, Masters built after first paint
import assert from "node:assert";import {readFileSync} from "node:fs";
const app=readFileSync(new URL("../app.html",import.meta.url),"utf8");
assert.ok(!/body:has\(/.test(app),"no body:has() rule: it re-styles the whole page after every change once many pages are open");
assert.ok(app.includes("body.grn-pop{overflow:hidden}")&&app.includes('document.body.classList.toggle("grn-pop",'),"GRN pop-up still stops the page behind from scrolling");
assert.ok(app.includes("body.fptray-on .toast{")&&app.includes('document.body.classList.toggle("fptray-on",!!L.length)'),"toasts still sit above the minimised-windows bar");
assert.ok(app.includes('const FC=idx("macs:find",macs,')&&app.includes("function pplMacFind0(x,pl)"),"machine lookups are kept until the machine list changes");
assert.ok(app.includes('idx("macs:pnk",macs,'),"machine display name uses a name count, not a compare with every machine");
assert.ok(app.includes("function amScan(R){if(!R){document.querySelectorAll(AM_SEL)"),"Actions menu packing looks only at new rows after a redraw");
assert.ok(app.includes("requestAnimationFrame(()=>setTimeout(renderMasters,30));"),"Masters is built just after the first screen");
// pplMacD / pplMacFind give the same answers as the old whole-list compare
const key=s=>String(s||"").toUpperCase().replace(/[^A-Z0-9]+/g," ").trim();
const IDX={};function idx(n,arr,build){let c=IDX[n];if(c&&c.arr===arr&&c.n===arr.length)return c.v;c=IDX[n]={arr,n:arr.length,v:build(arr)};return c.v}
const src=app.slice(app.indexOf("const pplNk=x=>"),app.indexOf("/* an operation can use machines of another plant"));
let macs=[{name:"VMC 1",code:"V/1",make:"BFW",model:"X",plant:"P2"},{name:"vmc-1",code:"V/2",make:"MAKINO",plant:"P2"},{name:"VMC 1",code:"V/3",plant:"P1"},{name:"VMC 1",code:"V/4",plant:"P2",status:"Scrapped"},{name:"CMM",code:"CMM/01",plant:"P2"},{name:"",code:"E/1",make:"SODICK",model:"AQ",plant:"P1"}];
const macLbl=m=>m.code||m.name;
const F=new Function("key","idx","macs","macLbl",src.replace(/^\/\*[\s\S]*?\*\//gm,"")+";return{pplMacD,pplMacN,pplMacFind}")(key,idx,macs,macLbl);
const pplNk=x=>key(x).replace(/[^A-Z0-9+]/g,""),pplMM=m=>[m.make,m.model].filter(Boolean).join(" ");
const oldD=m=>{const n=String(m.name||"").trim();return n&&!macs.some(q=>q!==m&&q.status!=="Scrapped"&&(q.plant||"P1")===(m.plant||"P1")&&pplNk(q.name)===pplNk(n))?n:pplMM(m)||n};
macs.forEach(m=>assert.strictEqual(F.pplMacD(m),oldD(m),"display name of "+m.code));
assert.strictEqual(F.pplMacD({name:"VMC 1",plant:"P1"}),oldD({name:"VMC 1",plant:"P1"}),"a machine not in the list counts every listed machine of that name");
assert.deepStrictEqual(F.pplMacFind("BFW X (V/1)").map(m=>m.code),["V/1"]);assert.deepStrictEqual(F.pplMacFind("CMM","P2").map(m=>m.code),["CMM/01"]);assert.deepStrictEqual(F.pplMacFind("CMM","P1"),[]);
console.log("speed1211 ok");
// part 2: Home figures kept per plant until data / day / user changes; same plan-history line not repeated
assert.ok(app.includes("function homeData0(")&&app.includes('const g=DGEN+"|"+today()+"|"+(me?me.name:""),k=curPlant||"";if(homeData.g!==g)'),"Home figures kept until data changes");
assert.ok(app.includes("function briefData0(day)")&&app.includes("briefData.m.set(k,v)"),"Today brief kept until data changes");
assert.ok(app.includes("let DGEN=0;const dropIdx=coll=>{DGEN++;"),"every save / sync still moves DGEN on");
{const src=app.slice(app.indexOf("const pplLog=(p,what)=>"),app.indexOf("\n",app.indexOf("const pplLog=(p,what)=>")));let me={name:"DEEPU"};
 const pplLog=new Function("me",src+";return pplLog")(me),p={log:[{at:"2026-12-11T13:55:04.000Z",by:"DEEPU",what:"x"}]};
 pplLog(p,"Linked steps: 7");pplLog(p,"Linked steps: 7");pplLog(p,"Linked steps: 7");assert.strictEqual(p.log.length,2,"same line from the same person is kept once");
 pplLog(p,"Done CMM");assert.strictEqual(p.log.length,3,"a different line is added");}
console.log("speed1211 part 2 ok");
