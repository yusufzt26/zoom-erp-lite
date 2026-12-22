// live counts 2026-12-11 + planning data (63 plans like ZT2413, 51 machines, plog, leaves)
import {execFileSync} from "node:child_process";
const D=JSON.parse(execFileSync("node",["./tools/speed/gen2.mjs"],{maxBuffer:2e9}).toString());
let rev=D.rev;const R=n=>Math.floor(Math.random()*n);const add=(coll,id,data)=>D.records.push({coll,id:String(id),data,rev,created_rev:rev++});
const dt=k=>new Date(+new Date("2026-12-11")+k*864e5).toISOString().slice(0,10);
const ppl=["Suvarna Mahashay","Deepu krishnan GK","Manish Kumar Singh","Shubham Shinde","Santosh Magadum","Randhir Jadhav","Gorakh Jagtap","Pratigya Mane","Hemant Gaikwad","Sudeep Kumar Maurya","Nargis Pardhi","Akhilesh Yadav","Janardan Yadav","Mayuri Dige","Anupma Prasad"];
const types=[["VMC",14],["Surface grinder",9],["Radial drill",3],["Gun drill",2],["CMM",1],["Tapping",2],["EDM",4],["Wire cut",3],["Lathe",3],["Cylindrical grinder",2],["Measuring / QC instrument",8]];
const macs=[];types.forEach(([t,n])=>{for(let i=0;i<n;i++){const code=t.slice(0,3).toUpperCase()+"/"+String(i+1).padStart(2,"0");const m={id:"M"+macs.length,code,name:t.toUpperCase()+" "+i,type:t,make:"MAKE",plant:i%2?"P1":"P2",status:"Working",dept:"Tool Room",length:"1270",width:"500",travel:"800 x 500 x 500",pmf:"MONTHLY"};macs.push(m);add("macs",m.id,m)}});
const mn=t=>{const L=macs.filter(m=>m.type===t);const m=L[R(L.length)];return m?m.name+" ("+m.code+")":""};
const ops=[["Roughing programming","Programmer",""],["VMC roughing","Programmer","VMC"],["Rough grinding","Grinding","Surface grinder"],["Finishing programming","Programmer",""],["Program cross checking","Programmer",""],["VMC finishing","Programmer","VMC"],["Gun drilling","Projects","Gun drill"],["Bench work","Tool Room","Radial drill"],["Final grinding","Grinding","Surface grinder"],["Feature inspection","QC",""],["CMM","QC","CMM"],["EDM","Tool Room","EDM"]];
const pre=["Steel order","Steel receival","BOM","Colour coding data","Colour coding data release","2D plate drawing","2D plate drawing release","BOP release","BOP order","BOP receival"];
const post=["Pre assembly","Core assembly","Cavity assembly","Child parts suiting","Ready for dispatch","Dispatched","Delivered to customer"];
const plates=["CAVITY HOUSING","CORE HOUSING","PARALLEL BLOCK","EJECTOR PLATE","EJECTOR BACK PLATE","BOTTOM PLATE","CAVITY INSERT","CORE INSERT","SLIDER","TOP PLATE"];
let sid=0;const id=()=>"s"+(sid++).toString(36);
for(let k=0;k<63;k++){const no="ZT"+(2360+k),start=-30+R(30),st=[],nP=5+R(6);let d=start;
 const mk=(g,op,dept,mac,plate,off,hrs)=>{const ps=dt(off),pe=dt(off+R(2)),done=off<-2&&R(3)?ps:"";const s={g,id:id(),op,pe,ps,st:done,hrs:String(hrs||""),mac,rem:"",who:ppl[R(ppl.length)],dept,done,plate,doneBy:done?"SARVESH":""};if(mac)s.mA=1;if(g==="op"&&R(2)){s.q0={pe,ps};s.qps=ps;s.qpe=pe;s.qw=plate+"|"+ps}st.push(s)};
 pre.forEach((o,i)=>mk("pre",o,i<2||i>7?"Purchase":"Design","","",start+i));
 plates.slice(0,nP).forEach((pl,pi)=>ops.forEach(([o,dep,t],oi)=>{if(oi>9&&R(2))return;mk("op",o,dep,t?mn(t):"",pl,start+10+oi*2+pi,1+R(14))}));
 post.forEach((o,i)=>mk("post",o,"Tool Room","","",start+40+i,2));
 const log=Array.from({length:30+R(50)},(_,i)=>({at:"2026-12-1"+R(2)+"T10:00:00Z",by:"SARVESH",what:"Linked steps: 7 steps moved later to start after the steps before (CMM · CAVITY HOUSING waits for Feature inspection · CAVITY HOUSING, which ends 23 Dec)"}));
 const s1={pre:ppl[0],tre:ppl[1],mord:ppl[0],mpur:ppl[3],mrec:ppl[3],pchk:ppl[4],plan:ppl[2],prog:ppl[5]};
 const P={id:no,no,plant:k%3?"P2":"P1",at:"2026-12-11T09:49:40Z",by:"SARVESH",s1,s1At:"2026-12-08T13:42:31Z",s2At:"2026-12-11T09:49:40Z",steps:st,plates:plates.slice(0,nP),log,vers:[{at:"2026-12-10T09:00:00Z",by:"SARVESH",s1,steps:JSON.parse(JSON.stringify(st)),plates:plates.slice(0,nP)}],psz:{},pmat:{},pqty:{}};
 add("plans",no,P);
 add("jobs",no,{no,cust:"CUST "+k,pa:{value:900000},pb:{cls:"B"},bud:{"Raw material":50000},status:"Open",plant:P.plant,start:dt(start),due:dt(start+45)});
}
for(let i=0;i<191;i++)add("plog","L"+i,{date:dt(-R(60)),plant:"P2",mac:mn("VMC"),job:"ZT"+(2360+R(63)),hrs:R(12),who:ppl[R(15)]});
for(let i=0;i<131;i++)add("leaves","LV"+i,{emp:"E"+R(120),from:dt(-R(90)),to:dt(-R(90)),status:["Approved","Pending","Rejected"][R(3)],plant:"P2"});
for(let i=0;i<158;i++)add("reqs","RQ"+i,{no:i+1,date:dt(-R(120)),status:["Closed","PO approved","PO raised"][R(3)],plant:"P2",lines:[{desc:"ITEM "+R(3000)+" STEEL PART",qty:1+R(9)}]});
for(let i=0;i<92;i++)add("dchallans","DC"+i,{no:i+1,date:dt(-R(200)),cust:"CUST "+R(40),plant:i%3?"P1":"P2",lines:[{desc:"MOULD",qty:1}]});
/* Plant 1 job work plan (2026-12-22): 5 gun drills + 12 gun drilling operators at Plant 1, 120 of the newest Plant 1 inward lines planned (some running/done) */
{const dn=k=>new Date(Date.now()+k*864e5).toISOString().slice(0,10),T0=new Date(Date.now()-3*36e5).toISOString();const G=["ZONJET-15-1612","ZONJET-10-1008","ZONJET13-1310","ZONJET DHD100","VANTO V3-1818S"].map((n,i)=>{const m={id:"GD"+i,code:"M0"+(i+1),name:n,type:"Gun drilling",plant:"P1",status:"Working",dept:"GUN DRILLING"};add("macs",m.id,m);return n+" (M0"+(i+1)+")"});
 for(let i=0;i<12;i++)add("emps","GDE"+i,{code:"G"+i,name:"GD OPERATOR "+i,dept:"GUNDRILLING",plant:"P1"});
 const J=D.records.filter(r=>r.coll==="jwins"&&r.data.plant==="P1").sort((a,b)=>String(b.data.date).localeCompare(String(a.data.date))).slice(0,60);
 for(let i=0;i<60;i++){const j=J[i%J.length].data,desc=(i<30?j.lines[0].desc:"NEW PART "+i+" CORE PLATE")+"\nSTRAIGHT HOLES : "+(500+R(4000))+" MM\nBAFFLE HOLES : "+R(2000)+" MM\nCOUNTER : "+R(60)+" NOS\nTAPPING : "+R(20)+" NOS";add("deals","GDQ"+i,{no:5000+i,pre:"ZQ-",plant:"P1",stage:["Enquiry","Quotation sent","Won"][i%3],date:dn(-R(40)),cust:i<30?j.cust:"CUST "+R(40),title:"GUN DRILLING",lines:[{desc,qty:1+R(4),unit:"NOS",rate:5000+R(40000)}]})}
 J.forEach((r,k)=>r.data.lines.forEach((l,j)=>{const n=k*2+j;l.jp=n%4===1?{data:dn(-1),w:{s:200+R(900)}}:n%4===2?{data:dn(-2),prog:dn(-1),w:{s:300+R(900),c:R(4)},hrs:1+R(6),due:dn(2+R(10))}:{pr:1+R(5),due:dn(1+R(8)),data:dn(-3),prog:dn(-2),w:{s:300+R(1500),t:R(6)},mac:G[n%5],who:"GD OPERATOR "+R(12),hrs:1+R(12)};if(n%4!==1&&n%4!==2&&n%5===0&&n<20)l.jp.st=T0;if(n%13===0&&l.jp.mac){l.jp.st=T0;l.jp.done=new Date().toISOString()}}))}
{const m=D.records.find(r=>r.coll==="masters");m.data.users=[["Boss","Director",""],["Admin1","Admin",""],["Buyer","Purchase","Purchase"],["Storeman","Store","Store"],["Acct","Accounts","Accounts"],["Salesman","Sales","Sales"],["Prodman","Production","Tool Room"],["Hod","Department head","Design"],["Staffer","Staff","Tool Room"],["Hrman","Staff","HR"],["Qcman","Staff","QC"],["Mntman","Staff","Maintenance"]].map(([name,role,dept])=>({name,role,dept,plant:"P2",plants:"both"}));m.data.depts=["Purchase","Store","Accounts","Sales","Tool Room","Design","HR","QC","Maintenance"].map(n=>({name:n,hod:n==="Design"?"Hod":""}))}
D.rev=rev;process.stdout.write(JSON.stringify(D));
