// gen3 + people for Dashboard > Efficiency and Employees: ~40 ERP users by role, their names on POs/GRNs/requests/leaves/quotations/CAPAs,
// HODs with teams, employees named like the users, special tasks. Use with server2.mjs (which also mocks api/empranks).
import {execFileSync} from "node:child_process";
const D=JSON.parse(execFileSync("node",["./tools/speed/gen3.mjs"],{maxBuffer:2e9}).toString());
let rev=D.rev;const R=n=>Math.floor(Math.random()*n),pick=a=>a[R(a.length)];const add=(coll,id,data)=>D.records.push({coll,id:String(id),data,rev,created_rev:rev++});
const iso=(d,h)=>new Date(+new Date(d+"T00:00:00Z")+(h||5)*36e5).toISOString();const dt=k=>new Date(+new Date("2026-12-11")+k*864e5).toISOString().slice(0,10);
const U=[];const mk=(n,role,dept,k)=>{for(let i=0;i<n;i++)U.push({name:k+" "+String.fromCharCode(65+i)+"K",role,dept,plant:i%2?"P1":"P2",plants:"both"})};
mk(5,"Purchase","Purchase","BUY");mk(5,"Store","Store","STO");mk(4,"Staff","HR","HRP");mk(4,"Sales","Sales","SAL");mk(10,"Department head","Design","HOD");mk(3,"Staff","QC","QCP");mk(6,"Staff","Tool Room","OPR");mk(3,"Accounts","Accounts","ACC");
U.forEach(u=>{if(u.dept==="HR")u.rights=["hr.create","hr.edit","dash.view","eff.view"];if(u.dept==="QC")u.rights=["qc.edit","eff.view"]});
const by=r=>U.filter(u=>u.role===r||u.dept===r).map(u=>u.name);const BUY=by("Purchase"),STO=by("Store"),HR=by("HR"),SAL=by("Sales"),HOD=by("Department head"),QC=by("QC");
const m=D.records.find(r=>r.coll==="masters");m.data.users=m.data.users.concat(U);
m.data.hods=HOD.map((h,i)=>({hod:h,backup:"",users:U.filter((u,j)=>j%10===i&&u.role!=="Department head").map(u=>u.name)}));
for(const r of D.records){const x=r.data;
 if(r.coll==="saved"){const b=pick(BUY);x.history=[{action:"Sent for approval",by:b,at:iso(x.date,4)},{action:"Approved",by:"Boss",at:iso(x.date,8)}];x.need=dt(-R(200));x.by=b}
 if(r.coll==="grns"){x.by=pick(STO);x.createdAt=iso(x.date,30+R(48))}
 if(r.coll==="deals"){x.owner=pick(SAL);x.createdAt=iso(x.date);if(R(2))x.sentAt=iso(x.date,R(60))}
 if(r.coll==="invoices")x.by=pick(SAL);
 if(r.coll==="sorders")x.by=pick(SAL);
 if(r.coll==="rgps"){x.by=pick(STO);x.expected=dt(-R(150))}
 if(r.coll==="reqs"){x.by=pick(U).name;x.subTs=iso(x.date,4);if(R(3)){x.chkBy=pick(HOD);x.chkTs=iso(x.date,4+R(30));x.apprAt=x.chkTs.slice(0,10)}else x.status="Submitted";x.lines.forEach(l=>{if(R(2))l.store={by:pick(STO),at:iso(x.date,30+R(80)),how:"give",q:1}})}
 if(r.coll==="leaves"){x.at=iso(x.from,-30);x.name="EMP";x.hod=pick(HOD);x.hodOk={by:x.hod,at:iso(x.from,-20+R(10))};if(x.status==="Approved")x.hrOk={by:pick(HR),at:iso(x.from,-10+R(10))}}
 if(r.coll==="capa"){x.due=dt(-R(200));x.dept=pick(["Design","Tool Room","QC"]);x.rcaAt=iso(x.date,40);if(R(2))x.apprAt=iso(x.date,90+R(100));x.allotAt=iso(x.date,20);x.by=pick(QC)}
 if(r.coll==="emps"){const i=+r.id.slice(1);x.id=r.id;if(i<U.length){x.name=U[i].name;x.dept=U[i].dept}}}
for(let i=0;i<600;i++){const d=dt(-R(400));add("leaves","LX"+i,{emp:"E"+R(120),name:"EMP",from:d,to:d,status:"Approved",plant:i%2?"P1":"P2",at:iso(d,-30),hod:pick(HOD),hodOk:{by:pick(HOD),at:iso(d,-20)},hrOk:{by:pick(HR),at:iso(d,-10+R(20))}})}
for(let i=0;i<30;i++)add("stasks","ST"+i,{hod:pick(HOD),what:"Task "+i,freq:pick(["daily","weekly","monthly"]),from:"2026-04-01",pts:1+R(3),plant:i%2?"P1":"P2",done:{}});
D.rev=rev;process.stdout.write(JSON.stringify(D));
