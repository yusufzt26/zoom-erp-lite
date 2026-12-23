// PDF drawn with and without ignoreElements must be the same pixels: args url user (libs as in pdf.mjs)
import {createRequire} from "node:module";import {readFileSync} from "node:fs";const {chromium}=createRequire(import.meta.url)("playwright");
const [url,user]=process.argv.slice(2);
const L="/tmp/libs/",lib={jspdf:L+"jspdf-2.5.1/package/dist/jspdf.umd.min.js",html2canvas:L+"html2canvas-1.4.1/package/dist/html2canvas.min.js",xlsx:L+"xlsx-0.18.5/package/dist/xlsx.full.min.js",qrcode:L+"qrcode-generator-1.4.4/package/qrcode.js"};
const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1400,height:900}});const pg=await ctx.newPage();
await pg.route(/cdn|cloudflare|googleapis|gstatic/,r=>{const u=r.request().url();const k=Object.keys(lib).find(k=>u.includes(k));if(k)return r.fulfill({status:200,contentType:"text/javascript",body:readFileSync(lib[k])});return r.fulfill({status:200,contentType:u.includes("css")?"text/css":"text/javascript",body:""})});
await pg.addInitScript(u=>localStorage.setItem("zpo:token",u),user);
await pg.goto(url);await pg.waitForFunction(()=>document.body.classList.contains("ready"),null,{timeout:300000});await new Promise(r=>setTimeout(r,3000));
for(const v of ["sales","inv","so","dc","po","saved"])await pg.evaluate(v=>window.__ev(`show("${v}")`),v).catch(()=>0);
const R=await pg.evaluate(()=>window.__ev(`(async()=>{const L=a=>a[a.length-1],out=[];
 const specs=[["qt",dealKey(L(deals.filter(d=>(d.lines||[]).length)))],["sd","inv:"+sdId("inv",L(invoices))],["sd","dc:"+sdId("dc",L(dchallans))],["po","#"+(saved.length-1)]];
 for(const [k,ref] of specs){const s=sendSpec(k,ref);let h=s.html();h=Array.isArray(h)?h[0]:h;const shots=[];
  for(const ign of [false,true]){const host=document.createElement("div");host.style.cssText="position:fixed;left:-10000px;top:0;width:794px";host.innerHTML='<div class="paper" style="box-shadow:none;width:794px">'+h+'</div>';document.body.appendChild(host);
   const o={scale:2,backgroundColor:"#ffffff",useCORS:true,windowWidth:834};if(ign)o.ignoreElements=n=>n.parentNode===document.body&&n!==host&&n.tagName!=="STYLE"&&n.tagName!=="LINK";
   const c=await html2canvas(host.firstChild,o);host.remove();shots.push(c)}
  const [a,b]=shots,da=a.getContext("2d").getImageData(0,0,a.width,a.height).data,db=(b.width===a.width&&b.height===a.height)?b.getContext("2d").getImageData(0,0,b.width,b.height).data:null;
  let diff=0;if(db)for(let i=0;i<da.length;i++)if(da[i]!==db[i])diff++;
  out.push([k,ref,a.width+"x"+a.height,b.width+"x"+b.height,db?diff:"size differs"])}
 return out})()`));
console.log(JSON.stringify(R,null,1));await b.close();process.exit(0)
