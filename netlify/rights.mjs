// MADE BY tools/make-rights.mjs FROM app.html: do not edit by hand. The rules of Users & rights (job defaults, rights per plant, rSave).
export function rightsKit(plantList) {
const plants = () => plantList;
const MODS=[["Purchase","req","Purchase requests","vced"],["Purchase","est","Make PO","vced"],["Purchase","po","Purchase orders and PO list","vced"],["Purchase","rates","Last price paid (in Rates & costing)","ve"],
  ["Store","grn","GRN (material receipt)","vce"],["Store","rgp","Returnable challans","vce"],["Store","stock","Stock issue and return","vce"],
  ["Accounts","acct","GRN booking and vendor payments","vce"],["Accounts","dn","Debit notes","vced"],["Accounts","fin","Final accounts (Trial Balance, P&L, Balance Sheet, closing stock)","ve"],["Accounts","gst","GST and tax reports (GSTR-1, GSTR-3B, TDS)","v"],
  ["Sales","sales","RFQs, quotations and customers","vced"],["Sales","so","Sales orders","vced"],["Sales","dc","Sales challans","vced"],["Sales","inv","Tax invoices","vced"],["Sales","cn","Credit notes","vced"],["Sales","proj","Projects (Job Nos.)","vced"],["Sales","pja","Project list – Part A","vced"],["Sales","pjb","Project list – Part B","vce"],
  ["Production","prod","Production and job cards","vce"],["Production","plgd","Daily production log: gundrill","vce"],["Production","plvmc","Daily production log: VMC","vce"],["Production","plcam","Daily production log: CAM / programming","vce"],["Production","ppl","Project planning (planner)","vce"],["HR","hr","Cash book","vce"],["HR","emp","Employee master","vce"],["HR","att","Attendance, holidays and attendance rules","vce"],["HR","lv","Leave and gate pass (HR approval, leave balances)","vce"],["HR","sal","Salary rates and pay (private)","vce"],["HR","adv","Salary advances: see all, pay and recover (private)","ve"],["HR","kz","Kaizen: evaluate as HR and keep up to date","ve"],["HR","fb","Anonymous feedback (read, reply) and notices","ve"],["HR","gate","Gate: let people out on a gate pass","ve"],["QC","qc","QC: CAPA (complaints and reworks)","vced"],["Maintenance","mnt","Maintenance (machines; see and work on all requests)","vced"],["Admin","rep","Reports","v"],["Admin","mast","Masters (items, suppliers, plants)","ve"],["Admin","imp","Import old data: customers, suppliers and items (also needs Masters edit)","v"],["Admin","users","Users and rights","ve"],
  ["Dashboard","mydash","My dashboard (own work and what to clear)","v"],["Dashboard","eff","Efficiency score (View = own score; Edit = change weights and limits)","ve"],
  /* each dashboard and Home tile, per person (owner 2026-12-14 picked "per person in the Rights tab"); defaults = the rules used before (dbDef) */
  ["Dashboard","dbday","Home: Today tab (daily brief)","v"],["Dashboard","dbsal","Home: Sales this month / this year, To collect, sales chart","v"],["Dashboard","dbpay","Home: To pay (vendors)","v"],
  ["Dashboard","dbpur","Home: Purchases this year, purchase chart","v"],["Dashboard","dbstk","Home: Stock alerts, stock value, items to reorder","v"],["Dashboard","dbprd","Home: Production this week","v"],
  ["Dashboard","dbhqm","Home: HR, Maintenance and QC right now","v"],["Dashboard","dbflow","Home: Request flow (with checker, approver, POs)","v"],
  ["Dashboard","dbco","Dashboard: Company performance","v"],["Dashboard","dbemp","Dashboard: Employees (whole plant needs Efficiency: see everyone; else own team)","v"],
  ["Dashboard","dbpj","Projects dashboard (also needs Project list Part A or Part B View)","v"],["Dashboard","dbpjm","Projects dashboard: order value, budget used, money (also needs Part A View)","v"],
  ["Dashboard","dbotd","Dashboard: On-time delivery of dispatched moulds (customer date also needs Project list Part A View)","v"],
  ["Dashboard","dbtool","Dashboard: Tools & cutters of their department (in store and issued to them)","v"]];
const ACTS=[["v","view","View"],["c","create","Create"],["e","edit","Edit"],["d","delete","Delete"]];
const APPROVALS=[["req.check","Approve or send back purchase requests (department head)","For their own department"],["req.approve","Approve requests left from the older two-step flow (director)","Any department"],["req.all","See all departments' requests","Check any department if also allowed to check"],["po.approve","Approve and sign POs","Their signature goes on the PO"],["sales.all","See all salespeople's enquiries","Otherwise only their own"],["eff.team","Efficiency: see their team's scores","People of their own department and whose requests they approve"],["eff.all","Efficiency: see everyone's scores","Company score, each role and every person"],["st.give","Give special tasks to HODs","On My dashboard; Admin and Director always can"]];
const ALL_KEYS=[...MODS.flatMap(([,m,,a])=>ACTS.filter(([c])=>a.includes(c)).map(([,x])=>m+"."+x)),...APPROVALS.map(a=>a[0])];
const LEG2NEW={"page.req":["req.view"],"req.create":["req.create","req.edit"],"page.est":["est.view"],"page.po":["po.view"],"page.saved":["po.view"],"page.rates":["rates.view"],
  "po.create":["est.create","est.edit","po.create","po.edit","rates.edit"],"po.delete":["po.delete","est.delete"],"page.grn":["grn.view","rgp.view"],"grn.create":["grn.create","grn.edit"],"rgp.manage":["rgp.create","rgp.edit"],
  "page.stock":["stock.view"],"stock.issue":["stock.create","stock.edit"],"page.acct":["acct.view","dn.view"],"acct.book":["acct.create","acct.edit","dn.create","dn.edit"],
  "page.sales":["proj.view","sales.view","so.view","dc.view","inv.view","cn.view"],"sales.edit":["proj.create","proj.edit","sales.create","sales.edit","so.create","so.edit","dc.create","dc.edit","inv.create","inv.edit","cn.create","cn.edit"],
  "page.prod":["prod.view"],"prod.edit":["prod.create","prod.edit"],"page.rep":["rep.view"],"page.mast":["mast.view","mast.edit"],"page.users":["users.view","users.edit"],"page.hr":["hr.view"],"page.qc":["qc.view"],"page.mnt":["mnt.view"],"page.emp":["emp.view"],"page.appr":[]};
const legToNew=arr=>[...new Set(arr.flatMap(k=>LEG2NEW[k]||[k]))].filter(k=>ALL_KEYS.includes(k));
const ROLE_RIGHTS_OLD={Staff:["qc.create","page.req","req.create"],"Department head":["qc.create","page.req","req.create","req.check"],Purchase:["qc.create","page.req","req.create","page.est","page.po","page.saved","page.rates","po.create"],
 Director:["qc.create","page.req","req.create","req.approve","proj.view","page.po","page.saved","page.appr","page.rep","page.stock","page.sales","sales.all","page.prod","po.approve","po.delete","fin.view","gst.view","hr.view","qc.view","emp.view","mnt.view","att.view","lv.view","sal.view","gate.view","adv.view","kz.view","fb.view","pja.view","pjb.view"],Store:["qc.create","page.req","req.create","page.grn","page.stock","grn.create","rgp.manage","stock.issue"],Accounts:["qc.create","page.req","req.create","page.acct","acct.book","fin.view","fin.edit","gst.view","pja.view"],Sales:["qc.create","page.req","req.create","page.sales","sales.edit","proj.view","proj.create","proj.edit","proj.delete","pja.view","pja.create","pja.edit","pja.delete","pjb.view"],Production:["qc.create","page.req","req.create","page.prod","prod.edit","page.stock","proj.view","pjb.view","pjb.create","pjb.edit"]};
const ROLE_RIGHTS=Object.fromEntries(Object.entries(ROLE_RIGHTS_OLD).map(([r,a])=>[r,legToNew(a)]));ROLE_RIGHTS.Admin=ALL_KEYS.slice();ROLE_RIGHTS.Maker=ROLE_RIGHTS.Requester=ROLE_RIGHTS.Staff;ROLE_RIGHTS.Checker=ROLE_RIGHTS.HOD=ROLE_RIGHTS["Department head"];ROLE_RIGHTS.Approver=ROLE_RIGHTS.Director;ROLE_RIGHTS.Purchaser=ROLE_RIGHTS.Purchase;

const dashDef=role=>{const r=String(role||"");return["mydash.view","eff.view",...(/^(Department head|HOD|Checker)$/i.test(r)?["eff.team"]:[]),...(/^(Director|Approver)$/i.test(r)?["eff.team","eff.all","eff.edit"]:[])]};
const dashAdd=(a,u)=>[...new Set(a.concat(dashDef(u&&u.role)))];
Object.keys(ROLE_RIGHTS).forEach(r=>{if(r!=="Admin")ROLE_RIGHTS[r]=dashAdd(ROLE_RIGHTS[r],{role:r})});
/* SHOP PC (owner 2026-12-17): one shared login per department + plant for a PC on the shop floor. It opens only /floor (public/floor.html), where
   each person of that department picks their name and sees their own machine jobs and plan steps with Start / Done. The server gives it no ERP data. */
const SHOP_PC="Shop PC";ROLE_RIGHTS[SHOP_PC]=[];
const baseRights=u=>{if(!u)return[];if(Array.isArray(u.rights)&&u.rights.includes("db3"))return baseRights0(u);const c=DBC.get(u),h=dbHods();
  if(c&&c.r===u.rights&&c.ro===u.role&&c.d===u.dept&&c.h===h)return c.v;const v=Array.isArray(u.rights)&&u.rights.includes("db1")?dbToolAdd(u.rights.includes("db2")?baseRights0(u):dbOtdAdd(baseRights0(u),u),u):dbAdd(baseRights0(u),u);DBC.set(u,{r:u.rights,ro:u.role,d:u.dept,h,v});return v};
/* has() runs this many times a click: the added dashboard ticks are kept per person until their rights, job, department or the HOD list change */
const DBC=new WeakMap(),dbHods=()=>{try{return M&&M.hods}catch(e){return null}};
const baseRights0=u=>{if(!u)return[];if(Array.isArray(u.rights))return u.rights.includes("v2")?(u.rights.includes("v3")?u.rights.filter(k=>ALL_KEYS.includes(k)):dashAdd(u.rights.filter(k=>ALL_KEYS.includes(k)),u)):dashAdd(legToNew(u.rights),u);const r=ROLE_RIGHTS[u.role]||[];const x=isHrDept(u)?["hr.view","hr.create","hr.edit","emp.view","emp.create","emp.edit","att.view","att.create","att.edit","lv.view","lv.create","lv.edit","sal.view","sal.create","sal.edit","gate.view","gate.edit","adv.view","adv.edit","kz.view","kz.edit","fb.view","fb.edit"]:isQcDept(u)?["qc.view","qc.create","qc.edit"]:isMntDept(u)?["mnt.view","mnt.create","mnt.edit"]:isSecDept(u)?["gate.view","gate.edit"]:[];return x.length?[...new Set([...r,...x])]:r};
const isQcDept=u=>/^(qc|qa|quality( control| assurance)?)$/i.test(String(u&&u.dept||"").trim());
const isMntDept=u=>/^(maint|maintenance|maintenance dept\.?|maintenance department)$/i.test(String(u&&u.dept||"").trim());
const isHrDept=u=>/^(hr|human resources?)$/i.test(String(u&&u.dept||"").trim());
const isSecDept=u=>/^(security|gate|security guard|watchman)$/i.test(String(u&&u.dept||"").trim());
/* dashboard and Home tile ticks (db*.view). Rights saved before these existed (no "db1" mark, or u.prights without u.prDb) get them from the rules used
   until now, worked out from the person's job, department and other rights, so nobody's Home changes until the Admin changes a tick. */
const DB_AL={"page.acct":["acct.view","dn.view"],"po.create":["po.create","po.edit","est.create"],"acct.book":["acct.create","acct.edit"]};
const dbDef=(u,a)=>{if(!u)return[];const s=new Set(a),hs=k=>(DB_AL[k]||[k]).some(x=>s.has(x)),boss=/^(Admin|Director)$/.test(u.role||"")||hs("users.edit"),
  J=[u.role,u.dept].map(x=>String(x||"").trim().toLowerCase()),is=(...x)=>x.some(y=>J.includes(y)),R=[];
  const on=(k,ok)=>{if(boss||ok)R.push(k+".view")};
  on("dbday",["inv.view","cn.view","acct.view","dn.view","po.view","po.approve","grn.view","rgp.view","sales.view","so.view","dc.view","att.view"].some(hs));
  on("dbsal",hs("inv.view"));on("dbpay",hs("page.acct")&&is("accounts"));on("dbpur",(hs("page.acct")||hs("po.view"))&&is("accounts","purchase"));
  on("dbstk",hs("stock.view")&&is("accounts","purchase","store"));on("dbprd",hs("prod.view"));on("dbhqm",false);
  on("dbflow",["req.all","po.create","po.approve","acct.book"].some(hs));on("dbco",false);
  on("dbemp",hs("eff.all")||hs("eff.team")||/^(Department head|HOD)$/i.test(u.role||"")||(()=>{try{return effIsHod(u)}catch(e){return false}})());on("dbpj",hs("pja.view")||hs("pjb.view"));on("dbpjm",J.some(x=>/^(sales|accounts?)\b/.test(x)));
  /* On-time delivery (2026-12-16): Director/Admin, Sales, the planner, HODs */
  on("dbotd",J.some(x=>/^sales\b/.test(x))||hs("ppl.create")||hs("ppl.edit")||hs("req.check")||/^(Department head|HOD)$/i.test(u.role||"")||(()=>{try{return effIsHod(u)}catch(e){return false}})());
  /* Tools & cutters (owner 2026-12-20: "for VMC HOD and CAM programmers"): VMC and CAM departments, the store (they issue them) */
  on("dbtool",J.some(x=>/^(vmc|cam)\b|machining|programm/.test(x))||hs("stock.create")||hs("stock.issue"));
  return R};
/* rights saved after "db1" but before the On-time delivery tick existed (no "db2" mark, or u.prights without u.prDb2) get its default too */
const dbOtdAdd=(a,u)=>a.includes("dbotd.view")||!dbDef(u,a).includes("dbotd.view")?a:a.concat("dbotd.view");
/* ... and rights saved before the Tools & cutters tick (no "db3" mark, or u.prights without u.prDb3) get that default */
const dbToolAdd=(a,u)=>a.includes("dbtool.view")||!dbDef(u,a).includes("dbtool.view")?a:a.concat("dbtool.view");
const dbAdd=(a,u)=>{const d=dbDef(u,a).filter(k=>ALL_KEYS.includes(k));return d.length?[...new Set(a.concat(d))]:a};

const pRightsOn=u=>!!u&&u.role!=="Admin"&&!!u.prights&&typeof u.prights==="object"&&plants().some(p=>Array.isArray(u.prights[p.id]));
const rightsIn=(u,pl)=>{if(!pRightsOn(u))return baseRights(u);const a=u.prights[pl||"P1"];if(!Array.isArray(a))return baseRights(u);const c=DBC.get(a),h=dbHods();if(c&&c.v3===u.prV3&&c.db===u.prDb&&c.db2===u.prDb2&&c.db3===u.prDb3&&c.ro===u.role&&c.d===u.dept&&c.h===h)return c.v;
  const v=(x=>u.prDb?(u.prDb3?x:dbToolAdd(u.prDb2?x:dbOtdAdd(x,u),u)):dbAdd(x,u))((x=>u.prV3?x:dashAdd(x,u))(a.filter(k=>ALL_KEYS.includes(k))));DBC.set(a,{v3:u.prV3,db:u.prDb,db2:u.prDb2,db3:u.prDb3,ro:u.role,d:u.dept,h,v});return v};

const rSetBase=(u,arr)=>{const def=rJobDef(u),set=new Set(arr);if(arr.length===def.length&&def.every(x=>set.has(x)))delete u.rights;else u.rights=[...arr,"v2","v3","db1","db2","db3",...(set.has("users.edit")?["page.users"]:[])]};
/* the person's job defaults: job rights + department extras + dashboard ticks from the old rules */
const rJobDef=u=>baseRights(Object.assign({},u,{rights:undefined,prights:undefined}));
function rSave(u,arr,pl){const PL=plants();
  if(!pl){delete u.prights;delete u.prV3;delete u.prDb;delete u.prDb2;delete u.prDb3;rSetBase(u,arr);return}
  if(!pRightsOn(u))u.prights=Object.fromEntries(PL.map(p=>[p.id,baseRights(u).slice()]));else if(!u.prV3||!u.prDb||!u.prDb2||!u.prDb3)PL.forEach(p=>{if(Array.isArray(u.prights[p.id]))u.prights[p.id]=rightsIn(u,p.id)});u.prV3=1;u.prDb=1;u.prDb2=1;u.prDb3=1;
  u.prights[pl]=arr.slice();PL.forEach(p=>{if(!Array.isArray(u.prights[p.id]))u.prights[p.id]=baseRights(u).slice()});
  const L=PL.map(p=>u.prights[p.id]),uni=ALL_KEYS.filter(k=>L.some(a=>a.includes(k)));
  if(L.every(a=>a.length===L[0].length&&a.every(k=>L[0].includes(k)))){delete u.prights;delete u.prV3;delete u.prDb;delete u.prDb2;delete u.prDb3}rSetBase(u,uni)}

return { ALL_KEYS, ROLE_RIGHTS, baseRights, pRightsOn, rightsIn, rSave };
}
