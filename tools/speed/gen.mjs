// synthetic real-size data: ~2,400 POs, 2,200 GRNs, 1,950 invoices, 300 projects with budgets, store issues, debit notes
const R=(n)=>Math.floor(Math.random()*n);
const recs=[];let rev=1;const add=(coll,id,data)=>recs.push({coll,id:String(id),data,rev:rev,created_rev:rev++});
const heads=["Raw material","Standard parts","Hot runner","Pre-machining (excluding grinding)","Surface grinding","Heat treatment","Transportation","Others"];
const jobsN=242,jobNo=i=>"ZT"+(2120+i);
const items=[];for(let i=0;i<3000;i++)items.push({id:"I"+i,name:"ITEM "+i+" STEEL PART",cat:heads[i%6],stock:i%3?"Yes":"No",unit:"Nos"});
const users=[{name:"Boss",role:"Director"},{name:"Buyer",role:"Purchase"}];
add("masters","_",{users,depts:[],projects:[]});
items.forEach(i=>add("items",i.id,i));
for(let i=0;i<jobsN;i++){const b={};heads.forEach(h=>b[h]=20000+R(80000));add("jobs",jobNo(i),{no:jobNo(i),cust:"CUST "+(i%40),pa:{value:800000},pb:{cls:"ABCD"[i%4]},bud:b,status:"Open"})}
const d0=new Date("2026-04-01");const dt=k=>new Date(+d0+k*864e5).toISOString().slice(0,10);
const pos=[];
for(let i=0;i<4035;i++){const job=jobNo(R(jobsN)),lines=[];for(let l=0;l<3;l++){const it=items[R(items.length)];lines.push({desc:it.name,item:it.name,qty:1+R(20),rate:100+R(5000),unit:"Nos",cat:i%5?it.cat:"",job:i%4?job:""})}
  const p={no:"J/"+(100+i)+"/26-27",sup:"SUP "+(i%200),date:dt(Math.floor(i/10)),savedAt:dt(Math.floor(i/10))+"T10:00:00Z",status:"Approved",job,lines,total:lines.reduce((a,l)=>a+l.qty*l.rate,0),history:[{action:"Sent for approval",by:"Buyer"}]};
  if(i%7==0){p.frt="fix";p.frtAmt=500}pos.push(p)}
pos.push({no:"J/2501/26-27",sup:"Bhansali Profile And Steels",date:"2026-12-07",savedAt:"2026-12-07T07:00:00Z",status:"Pending approval",job:"ZT2417",reqNo:"901",lines:[{desc:items[5].name,qty:2,rate:2609,unit:"Nos",job:"ZT2417"}],total:5218,history:[{action:"Sent for approval",by:"Buyer"}]});
pos.push({no:"J/2502/26-27",sup:"SHREEYASH ENGINEERING",date:"2026-12-07",savedAt:"2026-12-07T07:10:00Z",status:"Pending approval",job:"ZT2417",lines:[{desc:items[7].name,qty:1,rate:667,unit:"Nos",job:"ZT2417"}],total:667,history:[{action:"Sent for approval",by:"Buyer"}]});
add("jobs","ZT2417",{no:"ZT2417",cust:"X",pa:{value:900000},pb:{cls:"B"},bud:{"Raw material":50000,"Standard parts":3000},status:"Open"});
pos.forEach(p=>add("saved",p.no,p));
for(let i=0;i<2494;i++){const p=pos[i];add("grns",1000+i,{no:1000+i,poNo:p.no,sup:p.sup,date:p.date,createdAt:p.savedAt,job:p.job,lines:p.lines.map(l=>({desc:l.desc,recv:l.qty,rej:0,rate:l.rate,unit:"Nos",job:l.job})),oc:i%10==0?[{what:"Transport",amt:300,tax:18}]:undefined})}
for(let i=0;i<1500;i++){const it=items[R(items.length)];add("slips","Issue-"+(1+i),{type:"Issue",no:1+i,date:dt(R(240)),job:jobNo(R(jobsN)),lines:[{k:it.name.toUpperCase().replace(/[^A-Z0-9]+/g," ").trim(),desc:it.name,qty:1+R(5),rate:100+R(900),unit:"Nos"}]})}
for(let i=0;i<120;i++){const g=1000+R(2200);add("dnotes",i+1,{no:i+1,grn:g,party:"SUP 1",reason:"Returned after acceptance",date:dt(R(240)),lines:[{desc:pos[g-1000].lines[0].desc,qty:1,rate:100}]})}
for(let i=0;i<2104;i++)add("invoices","2026-27-"+(i+1),{no:i+1,fy:"2026-27",date:dt(R(240)),cust:"CUST "+(i%40),lines:[{desc:items[R(3000)].name,qty:1,rate:1000}]});
for(let i=0;i<2687;i++)add("deals",i+1,{no:i+1,date:dt(R(240)),cust:"CUST "+(i%40),stage:"Quoted"});
process.stdout.write(JSON.stringify({records:recs,rev}));
