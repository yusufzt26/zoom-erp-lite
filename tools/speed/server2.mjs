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
 if(u.pathname.startsWith("/api/")){let b="";q.on("data",c=>b+=c);q.on("end",()=>send(s,{ok:true,rev:D.rev,records:[],results:[]}));return}
 let f=path.join(PUB,u.pathname==="/"?"index.html":u.pathname);if(!existsSync(f)){s.statusCode=404;return s.end()}
 s.setHeader("content-type",f.endsWith(".html")?"text/html":f.endsWith(".js")?"text/javascript":"application/octet-stream");s.end(readFileSync(f))}).listen(port);
