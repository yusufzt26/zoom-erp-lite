// add live-size dispatched moulds to a speed data file (on-time delivery dashboard, 2026-12-16): node tools/speed/addotd.mjs < data3.json > data3o.json
// ~620 dispatched jobs Apr 2025 – Dec 2026 with plan, customer and actual dispatch dates; the 63 planned ZTs get dispatched too (their plan steps count by department)
import {readFileSync} from "node:fs";
const D=JSON.parse(readFileSync(0,"utf8"));let rev=D.rev;const add=(coll,id,data)=>D.records.push({coll,id:String(id),data,rev,created_rev:rev++});
let seed=7;const R=n=>{seed=(seed*16807)%2147483647;return seed%n};const dt=k=>new Date(+new Date("2026-12-11")+k*864e5).toISOString().slice(0,10);
/* sectors as typed in Part A (spelling differences on purpose), some empty */const SEC=["Automotive","Auto electrical","Automotive","Connectors","Medical Devices","Home appliances","Packaging","AUTOMOTIVE","Electrical","Toys","","Connectors","Automotive","Auto electrical","Aerospace","Agriculture"];
for(let i=0;i<620;i++){const a=-600+Math.floor(i*595/620),plan=a-R(14)+4,cd=plan+2+R(5);add("jobs","ZT"+(1700+i),{no:"ZT"+(1700+i),cust:"CUST "+R(40),pa:{value:300000+R(900000),cdue:dt(cd),sector:SEC[(i*7+(i>>3))%SEC.length]},pb:{cls:"ABCD"[R(4)],plan:dt(plan),actual:dt(a)},status:"Completed",plant:R(3)?"P2":"P1",start:dt(a-40)})}
D.records.filter(r=>r.coll==="jobs"&&/^ZT23/.test(r.id)&&R(2)).forEach(r=>{const a=-R(20);r.data.pb=Object.assign({},r.data.pb,{plan:dt(a-R(6)),actual:dt(a)});r.data.pa=Object.assign({},r.data.pa,{cdue:dt(a-R(8)+4)});r.data.status="Completed"});
D.rev=rev;process.stdout.write(JSON.stringify(D));
