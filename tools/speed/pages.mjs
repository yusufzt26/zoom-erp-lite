// time every page (show(v) + next paint) and planning tabs; args url throttle [phone]
import {createRequire} from "node:module";const {chromium}=createRequire(import.meta.url)("playwright");
const [url,thr,phone]=[process.argv[2],+process.argv[3]||1,process.argv[4]==="phone"];
const b=await chromium.launch();const ctx=await b.newContext(phone?{viewport:{width:390,height:800},isMobile:true,hasTouch:true}:{viewport:{width:1400,height:900}});const pg=await ctx.newPage();
await pg.route(/cdn|cloudflare|googleapis|gstatic/,r=>r.fulfill({status:200,contentType:"text/javascript",body:""}));
pg.on("dialog",d=>d.accept());const errs=[];pg.on("pageerror",e=>errs.push(String(e).slice(0,160)));
await pg.addInitScript(()=>localStorage.setItem("zpo:token","t"));
const cdp=await ctx.newCDPSession(pg);
await pg.goto(url);await pg.waitForFunction(()=>document.body.classList.contains("ready"),null,{timeout:300000});await new Promise(r=>setTimeout(r,4000));
await cdp.send("Emulation.setCPUThrottlingRate",{rate:thr});
const time=async(l,src)=>{const r=await Promise.race([pg.evaluate(async s=>{const t=performance.now();window.__ev(s);await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));return performance.now()-t},src),new Promise(r=>setTimeout(()=>r(-1),120000))]);const ms=r===-1?">120000":Math.round(r);console.log(l.padEnd(22),ms);return r};
const only=process.env.ONLY?process.env.ONLY.split(","):null;
const V=await pg.evaluate(()=>window.__ev("views.slice()"));
for(const v of V){if(only&&!only.includes(v))continue;await time("page "+v,`show("${v}")`);await new Promise(r=>setTimeout(r,300))}
if(!only||only.includes("pplt"))for(const t of ["board","gantt","load","hod","my","me","eff","chk","mast"]){await pg.evaluate(()=>window.__ev(`show("home")`));await time("planning "+t,`pplTab="${t}";show("ppl")`);await new Promise(r=>setTimeout(r,300))}
if(!only||only.includes("jwp"))for(const v of ["enq","data","prog","plan","pl","mac","done"]){await pg.evaluate(()=>window.__ev(`show("home")`));await time("job work plan P1 "+v,`curPlant="P1";pplTab="jwp";jwpV="${v}";show("ppl")`);await new Promise(r=>setTimeout(r,300))}
if(!only||only.includes("pplm"))for(const c of ["m","d"]){await time("planning load "+c,`pplTab="load";pplCalV="${c}";renderPpl()`)}
console.log("errors",JSON.stringify(errs.slice(0,5)));await b.close();process.exit(0);
