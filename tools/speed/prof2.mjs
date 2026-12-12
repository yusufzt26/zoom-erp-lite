// CPU profile of one expression after boot; args url expr...
import {createRequire} from "node:module";const {chromium}=createRequire(import.meta.url)("playwright");
const url=process.argv[2],exprs=process.argv.slice(3);
const b=await chromium.launch();const pg=await b.newPage(process.env.PHONE?{viewport:{width:390,height:800},isMobile:true,hasTouch:true}:{viewport:{width:1400,height:900}});
await pg.route(/cdn|cloudflare|googleapis|gstatic/,r=>r.fulfill({status:200,contentType:"text/javascript",body:""}));
pg.on("dialog",d=>d.accept());
await pg.addInitScript(u=>localStorage.setItem("zpo:token",u),process.env.U||"t");
const cdp=await pg.context().newCDPSession(pg);await cdp.send("Profiler.enable");await cdp.send("Profiler.setSamplingInterval",{interval:100});
await pg.goto(url);await pg.waitForFunction(()=>document.body.classList.contains("ready"),null,{timeout:300000});await new Promise(r=>setTimeout(r,4000));
for(const e of exprs){
await cdp.send("Profiler.start");const ms=await pg.evaluate(async s=>{const t=performance.now();window.__ev(s);await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));return performance.now()-t},e);await new Promise(r=>setTimeout(r,400));
const {profile}=await cdp.send("Profiler.stop");
const byId=new Map(profile.nodes.map(n=>[n.id,n])),parent=new Map();profile.nodes.forEach(n=>(n.children||[]).forEach(c=>parent.set(c,n.id)));
const dt=new Map();profile.samples.forEach((s,i)=>dt.set(s,(dt.get(s)||0)+(profile.timeDeltas[i]||0)));
const incl=new Map(),self=new Map();
for(const [id,t] of dt){const seen=new Set();let x=id;while(x){const n=byId.get(x);const k=(n.callFrame.functionName||"(anon)")+":"+n.callFrame.lineNumber;if(!seen.has(k)){seen.add(k);incl.set(k,(incl.get(k)||0)+t)}if(x===id)self.set(k,(self.get(k)||0)+t);x=parent.get(x)}}
console.log("=== "+e+"  "+Math.round(ms)+" ms");
console.log("INCL "+[...incl].sort((a,b)=>b[1]-a[1]).filter(([k])=>!/^\(|^:/.test(k)).slice(0,25).map(([k,v])=>k+" "+(v/1000|0)).join(" | "));
console.log("SELF "+[...self].sort((a,b)=>b[1]-a[1]).slice(0,12).map(([k,v])=>k+" "+(v/1000|0)).join(" | "));}
await b.close();process.exit(0)
