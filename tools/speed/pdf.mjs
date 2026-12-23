// time every PDF download, Preview and Print: args url throttle phone|pc user. Real jsPDF/html2canvas from npm pack in /tmp/libs (cd /tmp/libs && npm pack jspdf@2.5.1 html2canvas@1.4.1 xlsx@0.18.5 qrcode-generator@1.4.4, untar each into a folder of its name)
import {createRequire} from "node:module";import {readFileSync} from "node:fs";const {chromium}=createRequire(import.meta.url)("playwright");
const [url,thr,dev,user]=process.argv.slice(2);const phone=dev==="phone";
const L="/tmp/libs/",lib={jspdf:L+"jspdf-2.5.1/package/dist/jspdf.umd.min.js",html2canvas:L+"html2canvas-1.4.1/package/dist/html2canvas.min.js",xlsx:L+"xlsx-0.18.5/package/dist/xlsx.full.min.js",qrcode:L+"qrcode-generator-1.4.4/package/qrcode.js"};
const b=await chromium.launch();const ctx=await b.newContext({...(phone?{viewport:{width:390,height:800},isMobile:true,hasTouch:true}:{viewport:{width:1400,height:900}}),acceptDownloads:true});const pg=await ctx.newPage();
await pg.route(/cdn|cloudflare|googleapis|gstatic/,r=>{const u=r.request().url();const k=Object.keys(lib).find(k=>u.includes(k));if(k)return r.fulfill({status:200,contentType:"text/javascript",body:readFileSync(lib[k])});return r.fulfill({status:200,contentType:u.includes("css")?"text/css":"text/javascript",body:""})});
pg.on("dialog",d=>d.accept());const errs=[];pg.on("pageerror",e=>errs.push(String(e).slice(0,160)));
await pg.addInitScript(u=>localStorage.setItem("zpo:token",u),user);
const cdp=await ctx.newCDPSession(pg);
await pg.goto(url);await pg.waitForFunction(()=>document.body.classList.contains("ready"),null,{timeout:300000});await new Promise(r=>setTimeout(r,4000));
// open the pages a sales person / director uses, so the page holds them (as in real use)
const V=await pg.evaluate(()=>window.__ev("views.filter(v=>can(v)&&!document.getElementById('tab-'+v).hidden)"));
for(const v of V){await pg.evaluate(v=>window.__ev(`show("${v}")`),v);await new Promise(r=>setTimeout(r,150))}
await pg.evaluate(()=>window.__ev('show("home")'));
const nEl=await pg.evaluate(()=>document.getElementsByTagName("*").length);console.log("user",user,"pages opened",V.length,"elements",nEl);
await cdp.send("Emulation.setCPUThrottlingRate",{rate:+thr});
// refs: newest of each kind the user can see
const refs=await pg.evaluate(()=>window.__ev(`(()=>{const R=[];const L=a=>a[a.length-1];
 if(deals.length)R.push(["Quotation","qt",dealKey(L(deals.filter(d=>(d.lines||[]).length))||L(deals))]);
 if(invoices.length)R.push(["Tax invoice (3 copies)","sd","inv:"+sdId("inv",L(invoices))]);
 if(dchallans.length)R.push(["Sales challan","sd","dc:"+sdId("dc",L(dchallans))]);
 if(sorders.length)R.push(["Sales order","sd","so:"+sdId("so",L(sorders))]);
 if(saved.length)R.push(["Purchase order","po","#"+(saved.length-1)]);
 if(rgps.length)R.push(["Returnable challan","rc",String(L(rgps).no)]);
 return R})()`));
const out={};
for(const [lab,k,ref] of refs){
  const r=await pg.evaluate(async([k,ref])=>window.__ev(`(async()=>{const s=sendSpec(${JSON.stringify(k)},${JSON.stringify(ref)});if(!s)return null;
   const t0=performance.now();const h=s.html();const t1=performance.now();
   const H=window.html2canvas;let hc=0;window.html2canvas=async(...a)=>{const a0=performance.now();const c=await H(...a);hc+=performance.now()-a0;return c};
   await savePDF(h,s.filename);window.html2canvas=H;const t2=performance.now();
   const p0=performance.now();pvGo(${JSON.stringify(k)},${JSON.stringify(ref)},false);await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));const p1=performance.now();const m=document.getElementById("docPv");if(m)m.remove();
   const P=window.print;let pr=0;window.print=()=>{pr=performance.now()};const q0=performance.now();await printDoc(h,s.filename);await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));const q1=performance.now();window.dispatchEvent(new Event("afterprint"));await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));const q2=performance.now();window.print=P;
   return{doc:Math.round(t1-t0),pdf:Math.round(t2-t1),html2canvas:Math.round(hc),preview:Math.round(p1-p0),print:Math.round(pr-q0),printBack:Math.round(q2-q1)}})()`),[k,ref]);
  out[lab]=r;console.log(lab.padEnd(24),JSON.stringify(r));await new Promise(r=>setTimeout(r,500))}
console.log("errors",JSON.stringify(errs.slice(0,5)));await b.close();process.exit(0);
