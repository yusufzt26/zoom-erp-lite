// real-size counts (live 2026-12-09): base gen.mjs + rates, customers, suppliers, jwins, tally, att, sorders, rgps, capa
import {execFileSync} from "node:child_process";
const D=JSON.parse(execFileSync("node",["./tools/speed/gen.mjs"],{maxBuffer:1e9}).toString());
let rev=D.rev;const R=n=>Math.floor(Math.random()*n);const add=(coll,id,data)=>D.records.push({coll,id:String(id),data,rev,created_rev:rev++});
const dt=k=>new Date(+new Date("2025-04-01")+k*864e5).toISOString().slice(0,10);
for(let i=0;i<6693;i++)add("rates","R"+i,{item:"ITEM "+R(3000)+" STEEL PART",sup:"SUP "+R(200),rate:100+R(9000),date:dt(R(600)),unit:"Nos",gst:18});
for(let i=0;i<1157;i++)add("customers","C"+i,{name:"CUSTOMER "+i+" PVT LTD",gstin:"27AAAAA"+i+"Z5",addr:"Plot "+i+", MIDC Bhosari, Pune 411026",phone:"98"+R(1e8),email:"a"+i+"@x.com",state:"Maharashtra"});
for(let i=0;i<599;i++)add("suppliers","S"+i,{name:"SUP "+i,gstin:"27BBBBB"+i+"Z5",addr:"Gat "+i+", Chakan, Pune",phone:"97"+R(1e8)});
for(let i=0;i<2142;i++)add("jwins","JW"+i,{no:i+1,date:dt(R(600)),cust:"CUST "+(i%40),plant:i%5?"P1":"P2",dc:"DC"+i,lines:[{desc:"GUN DRILL DIA "+(4+R(28))+" X "+R(900)+" MM",qty:1+R(10),rate:500+R(4000)},{desc:"DEEP HOLE "+R(20),qty:1,rate:900}]});
for(let i=0;i<6125;i++)add("tally","T"+i,{t:"lbva"[i%4],co:"Zoom Technologies",party:"PARTY "+R(900),bill:"B"+i,date:dt(R(600)),dueOn:dt(R(650)),due:R(500000),amt:R(500000),kind:i%2?"cust":"sup"});
for(let i=0;i<739;i++)add("att","A"+i,{emp:"E"+R(120),month:"2026-"+String(1+R(12)).padStart(2,"0"),days:Array.from({length:30},()=>({in:"08:5"+R(9),out:"17:3"+R(9),st:"P"}))});
for(let i=0;i<444;i++)add("sorders","SO"+i,{no:i+1,date:dt(R(600)),cust:"CUST "+(i%40),job:"ZT"+(2120+R(300)),lines:[{desc:"MOULD",qty:1,rate:900000}]});
for(let i=0;i<241;i++)add("rgps","G"+i,{no:i+1,date:dt(R(600)),party:"SUP "+R(200),lines:[{desc:"PLATE",qty:1}]});
for(let i=0;i<263;i++)add("capa","Q"+i,{no:i+1,date:dt(R(600)),desc:"Problem "+i,status:"Closed"});
for(let i=0;i<120;i++)add("emps","E"+i,{code:"E"+i,name:"EMP "+i,dept:"Tool Room",plant:i%2?"P1":"P2"});
for(let i=0;i<536;i++)add("jobs","ZTX"+i,{no:"ZTX"+i,cust:"CUST "+(i%40),status:"Closed"});
D.rev=rev;process.stdout.write(JSON.stringify(D));
