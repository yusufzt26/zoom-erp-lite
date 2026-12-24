// mock /api with paged sync like the live api.mjs, plus a delay per API call (LAT ms) to stand in for the internet + Netlify function + database
import http from "node:http";import {readFileSync,existsSync} from "node:fs";import path from "node:path";
const PUB=process.argv[2],D=JSON.parse(readFileSync(process.argv[3],"utf8")),port=+process.argv[4]||8123,LAT=+process.env.LAT||0,MBPS=+process.env.MBPS||0;
D.records.sort((a,b)=>a.rev-b.rev);let calls=0;
const send=(s,o)=>{const b=JSON.stringify(o);s.setHeader("content-type","application/json");const w=MBPS?b.length/(MBPS*125000)*1000:0;setTimeout(()=>s.end(b),LAT+w)};
http.createServer((q,s)=>{const u=new URL(q.url,"http://x");
 if(u.pathname.startsWith("/api/"))calls++;
 if(u.pathname==="/api/calls")return s.end(String(calls));
 if(u.pathname==="/api/status")return send(s,{ok:true,needsSetup:false});
 if(u.pathname==="/api/sync"&&q.method==="GET"){const since=+u.searchParams.get("since")||0,limit=+u.searchParams.get("limit")||0,upto=+u.searchParams.get("upto")||Infinity,plan=u.searchParams.get("plan");
   let rows=D.records.filter(r=>r.rev>since&&r.rev<=upto);const all=rows;if(limit)rows=rows.slice(0,limit);
   const me=((q.headers.authorization||"").split(" ")[1]||"Boss");const o={records:rows,rev:D.rev,logins:[],me:me==="t"?"Boss":me,vk:"v1"+me};
   if(limit){o.more=rows.length===limit&&all.length>limit;o.last=rows.length?rows[rows.length-1].rev:since;
     if(plan&&o.more){o.cuts=[];for(let i=limit*2-1;i<all.length;i+=limit)o.cuts.push(all[i].rev);o.top=D.rev}}
   return send(s,o)}
 if(u.pathname==="/api/empranks"){/* mock of the MY ZT ranks (same shape as ess.mjs ranks) for Dashboard > Employees */
   const pl=u.searchParams.get("plant")||"P1",y=u.searchParams.get("y"),E=D.records.filter(r=>r.coll==="emps"&&(r.data.plant||"P1")===pl);let h=0;const rnd=()=>{h=(h*9301+49297)%233280;return h/233280};
   const months=y?Array.from({length:9},(_,i)=>new Date(Date.UTC(+y,3+i,1)).toISOString().slice(0,7)):[];
   const rows=E.map(r=>{const att=Math.round(20+rnd()*10),time=Math.round(10+rnd()*10),info=Math.round(10+rnd()*5),kz=Math.round(rnd()*3),sc=att+time+info+kz*5;
     return{id:r.id,name:r.data.name,dept:r.data.dept,score:sc,parts:{att,time,info,kz:kz*5},kz,d:{days:26,atWork:22+Math.round(rnd()*4),leave:Math.round(rnd()*2),late:Math.round(rnd()*4),awi:Math.round(rnd()*1.3),came:24,workMin:12000+Math.round(rnd()*3000),otMin:Math.round(rnd()*900),punchDays:22},months:Object.fromEntries(months.map(m=>[m,Math.round(50+rnd()*40)]))}}).sort((a,b)=>b.score-a.score);
   rows.forEach((r,i)=>{r.rank=i+1;r.of=rows.length;r.drank=1;r.dof=1});
   return send(s,{ok:true,rows,months,parts:[["att","Attendance",30],["time","On time",20],["info","No absence without information",15],["kz","Kaizen",15]]})}
 if(u.pathname==="/api/tally/ledger"&&u.searchParams.get("sum")){/* mock of Dashboard > Cash flow sums (same shape as api.mjs): receipts per customer from its invoices, payments per supplier from its GRNs */
   const f=u.searchParams.get("from")||"",t=u.searchParams.get("to")||"9",cut=u.searchParams.get("cut")||"",M=new Map(),put=(co,n,k,vt,dr,cr,pre)=>{const kk=[n,k,vt,pre].join("|"),o=M.get(kk)||M.set(kk,[co,n,k,vt,0,0,pre?1:0]).get(kk);o[4]+=dr;o[5]+=cr};
   D.records.forEach(r=>{const x=r.data||{},d=x.date||"";if(!d||d<f||d>t)return;const h=[...String(x.no||r.id)].reduce((a,c)=>a*31+c.charCodeAt(0)>>>0,7)%100000;
     if(r.coll==="invoices"&&!x.cancelled)put("ZOOM TECHNOLOGIES -(from 1-Apr-2020)",x.cust,"cust","Receipt",0,70000+h*0.9,d<cut);
     if(r.coll==="grns")put("ZOOM TECHNOLOGIES -(from 1-Apr-2020)",x.sup,"sup","Payment",42000+h*0.4,0,d<cut)});
   if(process.env.CFDEMO){put("ZOOM TECHNOLOGIES -(from 1-Apr-2020)","MSEDCL","sup","Payment",9*185000,0,false);put("RAY PRECICOMP- (from 1-Apr-2020","RAY CUSTOMER","cust","Receipt",0,5e7,false)}
   return send(s,{from:f,to:t,rows:[...M.values()],status:[{t:"ls",co:"ZOOM TECHNOLOGIES",from:"2025-04-01",to:t}]})}
 if(u.pathname.startsWith("/api/")){let b="";q.on("data",c=>b+=c);q.on("end",()=>send(s,{ok:true,rev:D.rev,records:[],results:[]}));return}
 let f=path.join(PUB,u.pathname==="/"?"index.html":u.pathname);if(!existsSync(f)){s.statusCode=404;return s.end()}
 s.setHeader("content-type",f.endsWith(".html")?"text/html":f.endsWith(".js")?"text/javascript":"application/octet-stream");s.end(readFileSync(f))}).listen(port);
