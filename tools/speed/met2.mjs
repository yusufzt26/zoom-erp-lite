// phone, user U, throttle 6: script/style/layout split for show(v)
import {createRequire} from "node:module";const {chromium}=createRequire(import.meta.url)("playwright");
const [url,u,...V]=process.argv.slice(2);
const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:800},isMobile:true,hasTouch:true});const pg=await ctx.newPage();
await pg.route(/cdn|cloudflare|googleapis|gstatic/,r=>r.fulfill({status:200,contentType:"text/javascript",body:""}));pg.on("dialog",d=>d.accept());
await pg.addInitScript(u=>localStorage.setItem("zpo:token",u),u);const cdp=await ctx.newCDPSession(pg);await cdp.send("Performance.enable");
await pg.goto(url);await pg.waitForFunction(()=>document.body.classList.contains("ready"),null,{timeout:300000});await new Promise(r=>setTimeout(r,3000));
await cdp.send("Emulation.setCPUThrottlingRate",{rate:6});
const M=async()=>Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map(m=>[m.name,m.value]));
for(const v of V){await pg.evaluate(()=>window.__ev('show("home")'));await new Promise(r=>setTimeout(r,1500));const a=await M();
const ms=await pg.evaluate(async v=>{const t=performance.now();window.__ev(`show("${v}")`);await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));return performance.now()-t},v);await new Promise(r=>setTimeout(r,1500));const z=await M();
const d=k=>Math.round((z[k]-a[k])*1000);console.log(v.padEnd(8),Math.round(ms),"script",d("ScriptDuration"),"style",d("RecalcStyleDuration"),"layout",d("LayoutDuration"),"nodes",await pg.evaluate(()=>document.getElementsByTagName("*").length))}
await b.close();process.exit(0)
