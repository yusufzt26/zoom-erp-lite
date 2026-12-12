// per-user: start time + every page that user can open; args url throttle phone|pc users...
import {createRequire} from "node:module";const {chromium}=createRequire(import.meta.url)("playwright");
const [url,thr,dev,...users]=process.argv.slice(2);const phone=dev==="phone";
const b=await chromium.launch();const res={};
for(const u of users){const ctx=await b.newContext(phone?{viewport:{width:390,height:800},isMobile:true,hasTouch:true}:{viewport:{width:1400,height:900}});const pg=await ctx.newPage();
await pg.route(/cdn|cloudflare|googleapis|gstatic/,r=>r.fulfill({status:200,contentType:"text/javascript",body:""}));pg.on("dialog",d=>d.accept());const errs=[];pg.on("pageerror",e=>errs.push(String(e).slice(0,120)));
await pg.addInitScript(u=>localStorage.setItem("zpo:token",u),u);const cdp=await ctx.newCDPSession(pg);
await pg.goto(url);await pg.waitForFunction(()=>document.body.classList.contains("ready"),null,{timeout:300000});await new Promise(r=>setTimeout(r,3000));
await cdp.send("Emulation.setCPUThrottlingRate",{rate:+thr});
const t0=Date.now();await pg.reload();await pg.waitForFunction(()=>document.body.classList.contains("ready"),null,{timeout:300000});const st=Date.now()-t0;await new Promise(r=>setTimeout(r,3000));
const V=await pg.evaluate(()=>window.__ev("views.filter(v=>can(v)&&!document.getElementById('tab-'+v).hidden)"));
const T={start:st,landing:await pg.evaluate(()=>window.__ev("curV()"))};
for(const v of V){const r=await Promise.race([pg.evaluate(async v=>{const t=performance.now();window.__ev(`show("${v}")`);await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));return performance.now()-t},v),new Promise(r=>setTimeout(()=>r(-1),60000))]);T[v]=Math.round(r);await new Promise(r=>setTimeout(r,200))}
if(V.includes("ppl"))for(const t of ["board","gantt","load","hod","my","chk"]){await pg.evaluate(()=>window.__ev('show("home")'));T["ppl-"+t]=Math.round(await pg.evaluate(async t=>{const a=performance.now();window.__ev(`pplTab="${t}";show("ppl")`);await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));return performance.now()-a},t))}
T.errs=errs.length;res[u]=T;console.log(u,JSON.stringify(T));await ctx.close()}
await b.close();process.exit(0)
