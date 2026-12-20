// adds department quality data to a gen3/gen4 file: CAPAs with type of loss, customer/internal, cost and every RCA step,
// and a year of gun drilling production log days with Rejection ₹. Usage: node tools/speed/addqd.mjs in.json > out.json
import {readFileSync} from "node:fs";
const D=JSON.parse(readFileSync(process.argv[2],"utf8"));let rev=D.rev;const R=n=>Math.floor(Math.random()*n),pick=a=>a[R(a.length)];
const dt=k=>new Date(+new Date("2026-12-20")+k*864e5).toISOString().slice(0,10),iso=(d,h)=>new Date(+new Date(d+"T00:00:00Z")+h*36e5).toISOString();
const DEPTS=["Tool Room","Tool Room","Design","VMC","Gun drilling","CAM","QC","Store","Purchase"],LOSS=["Time loss","Rework","Rework","Rejected / scrapped","Manufacturing","Raw material","Machine breakdown"];
const E=D.records.filter(r=>r.coll==="emps");E.slice(80,100).forEach(r=>r.data.dept="Gun drilling");
const C=D.records.filter(r=>r.coll==="capa");C.forEach((r,i)=>{const x=r.data,d=dt(-R(330));Object.assign(x,{date:d,src:R(4)?"Internal":"Customer",dept:pick(DEPTS),prob:pick(["Cavity insert oversize after finishing","Wrong ejector pin length","Core plate cooling hole missed","Parting line flash on trial","Surface finish poor on slider","Hardness not as drawing"]),
  loss:[...new Set([pick(LOSS),...(R(3)?[]:[pick(LOSS)])])],cost:R(3)?R(40)*1000:0,plant:i%2?"P1":"P2",plantOk:true,old:false,emp:pick(E).data.name});
  const st=R(10);delete x.rcaAt;delete x.apprAt;delete x.rcaFirst;x.due=dt(Math.min(20,(+new Date(d)-+new Date("2026-12-20"))/864e5+7+R(10)));
  if(+new Date(d)<+new Date("2026-11-20")||st<5){x.status="Closed";x.rcaTo=x.emp;x.rcaAt=iso(d,24*(2+R(12)));x.apprAt=iso(d,24*(14+R(5)));x.closed=x.apprAt.slice(0,10)}
  else x.status=["Open","Allotted","Allotted","RCA given","Working"][R(5)],x.rcaTo=x.status==="Open"?"":x.emp,x.status==="RCA given"||x.status==="Working"?x.rcaAt=iso(d,24*(1+R(8))):0});
for(let i=0;i<300;i++){const d=dt(-i);if(new Date(d).getUTCDay()===0)continue;const pl=i%2?"P1":"P2";
  D.records.push({coll:"plog",id:"GD"+i,data:{id:"GD"+i,kind:"gd",date:d,plant:pl,rows:Array.from({length:6},()=>{const e=pick(E.slice(78,100));return{sh:"Day",mac:"GD "+(1+R(4)),op:e.data.id,opn:e.data.name,str:R(40),ang:R(8),set:1+R(4),rej:R(6)?0:500*(1+R(8))}})},rev,created_rev:rev++})}
D.rev=rev;process.stdout.write(JSON.stringify(D));
