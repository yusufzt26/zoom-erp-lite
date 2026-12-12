// time the start of the ERP: page load -> body.ready, split into sync wait and app build
import {createRequire} from "node:module";const {chromium}=createRequire(import.meta.url)("playwright");
const [url,thr,phone]=[process.argv[2],+process.argv[3]||1,process.argv[4]==="phone"];
const b=await chromium.launch();const ctx=await b.newContext(phone?{viewport:{width:390,height:800}}:{viewport:{width:1400,height:900}});const pg=await ctx.newPage();
import {readFileSync} from "node:fs";const L="/home/claude/libs/";const LIB={"xlsx.full.min.js":L+"xlsx-0.18.5/package/dist/xlsx.full.min.js","jspdf.umd.min.js":L+"jspdf-2.5.1/package/dist/jspdf.umd.min.js","html2canvas.min.js":L+"html2canvas-1.4.1/package/dist/html2canvas.min.js"};
await pg.route(/cdn|cloudflare|googleapis|gstatic/,r=>{const k=Object.keys(LIB).find(k=>r.request().url().endsWith(k));if(process.env.REALLIB&&k)return r.fulfill({status:200,contentType:"text/javascript",headers:{"cache-control":"public, max-age=31536000"},body:readFileSync(LIB[k])});return r.fulfill({status:200,contentType:"text/javascript",body:""})});
const errs=[];pg.on("pageerror",e=>errs.push(String(e).slice(0,200)));
await pg.addInitScript(()=>{localStorage.setItem("zpo:token","t");
  const f=window.fetch;window.__sync=[];window.fetch=async(...a)=>{const t=performance.now();const r=await f(...a);if(String(a[0]).includes("/api/sync"))window.__sync.push([t,performance.now()]);return r};
});
const cdp=await ctx.newCDPSession(pg);await cdp.send("Emulation.setCPUThrottlingRate",{rate:thr});
for(const run of ["first start","next start"]){
const t0=Date.now();await pg.goto(url);;await pg.waitForFunction(()=>document.body.classList.contains("ready"),null,{timeout:300000,polling:50});const tot=Date.now()-t0;
await new Promise(r=>setTimeout(r,3000));
const m=await pg.evaluate(()=>({dcl:performance.getEntriesByType("navigation")[0].domContentLoadedEventEnd,s:window.__sync,zm:window.__zm,bt:window.__bt}));
const s0=m.s.length?m.s[0][0]:0,s1=m.s.length?Math.max(...m.s.map(x=>x[1])):0;
console.log(run,JSON.stringify({total_ms:tot,html_and_scripts_ms:Math.round(m.dcl),sync_calls:m.s.length,sync_wait_ms:Math.round(s1-s0),bt:m.bt,app_build_ms:m.zm?Math.round(m.zm[1]-m.zm[0]):null,errs:errs.slice(0,3)}));
}
await b.close();process.exit(0);
