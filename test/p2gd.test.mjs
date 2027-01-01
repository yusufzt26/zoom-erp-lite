// node test/p2gd.test.mjs : Planning > "From Plant 2" (owner 2026-12-13 "can we give inhouse job list and priority from plant 2 to plant 1,
// which they can see live and planned date", gun drilling, option A; the Plant 1 gun drilling HOD picks the operator)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const src = app.slice(app.indexOf("const p2Pri="), app.indexOf("let p2T="));
assert.ok(src.length > 500);

const run = (plans, macs, cur) => new Function("plans", "macs", "cur", `let DGEN=1,curPlant=cur;const today=()=>"2026-12-14",key=x=>String(x||"").toUpperCase().trim(),
  PPL_GUN_PL="P1",pplXG=()=>false,pplSet=()=>({ops:[["VMC roughing"],["Gun drilling"],["Final grinding"]]}),pplLive=()=>plans.filter(p=>!p.shut),pplDspStep=s=>false,
  pplMacFind=n=>macs.filter(m=>m.name===n),pplD=d=>d,pplAdd=(d,n)=>d,pplDiff=(a,b)=>Math.round((Date.parse(a)-Date.parse(b))/864e5),esc=x=>String(x),
  pplSt=(s,t)=>s.done?"done":s.hold?"hold":s.pe&&s.pe<t?"late":s.st?"run":s.ps&&s.ps<=t?"due":"todo",plantName=x=>x==="P2"?"Plant 2":"Plant 1";
  ${src};return{R:p2Rows(),st:x=>p2St(x,"2026-12-14")[0],from:p2From}`)(plans, macs, cur);

const S = (op, o) => Object.assign({ id: op + (o.plate || ""), op, g: "op", ps: "", pe: "", st: "", done: "" }, o);
const macs = [{ name: "Gun drill 1", plant: "P1", dept: "GUN DRILLING" }, { name: "VMC 9", plant: "P2" }, { name: "VMC 1", plant: "P1" }, { name: "VMC 1", plant: "P2" }];
const plans = [
  { id: "ZT30", plant: "P2", prio: 1, steps: [S("VMC roughing", { plate: "Core", mac: "VMC 9", done: "2026-12-12" }), S("Gun drilling", { plate: "Core", mac: "Gun drill 1", ps: "2026-12-14", pe: "2026-12-14" }),
    S("VMC roughing", { plate: "Cavity", mac: "VMC 9", ps: "2026-12-15" }), S("Gun drilling", { plate: "Cavity", mac: "Gun drill 1", ps: "2026-12-16", pe: "2026-12-16" })] },
  { id: "ZT41", plant: "P2", steps: [S("Gun drilling", { plate: "Core", mac: "Gun drill 1", ps: "2026-12-11", pe: "2026-12-12" })] },          // no priority = 3, late
  { id: "ZT42", plant: "P2", prio: 2, steps: [S("Gun drilling", { plate: "Core", mac: "Gun drill 1", ps: "2026-12-13", pe: "2026-12-14", st: "2026-12-13" })] },
  { id: "ZT53", plant: "P2", steps: [S("VMC roughing", { plate: "Core", mac: "VMC 1", ps: "2026-12-14" })] },                            // name in both plants = own machine
  { id: "ZT50", plant: "P1", steps: [S("Gun drilling", { plate: "Core", mac: "Gun drill 1", ps: "2026-12-14" })] },                       // own plant: not listed
  { id: "ZT51", plant: "P2", steps: [S("Gun drilling", { plate: "Core", mac: "Gun drill 1", ps: "2026-12-14", out: { v: "X" } })] },       // sent outside: not listed
  { id: "ZT52", plant: "P2", shut: { by: "x" }, steps: [S("Gun drilling", { plate: "Core", mac: "Gun drill 1", ps: "2026-12-14" })] },     // closed plan: not listed
];
const r = run(plans, macs, "P1");
assert.deepEqual(r.R.map(x => x.p.id + " " + x.s.plate), ["ZT30 Core", "ZT30 Cavity", "ZT42 Core", "ZT41 Core"]);
assert.deepEqual(r.R.map(r.st), ["Ready", "Waiting · VMC roughing", "Running · since 2026-12-13", "Late 2 d"]);
assert.equal(r.R[0].prev.op, "VMC roughing");
assert.equal(r.R[0].md, "GUN DRILLING"); // operators and HOD come from the machine's department (live steps say "Projects")
assert.equal(r.from(r.R), "Plant 2");
// Plant 2 in the header sees nothing here: its own steps are on its own pages
assert.equal(run(plans, macs, "P2").R.length, 0);
// All plants (owner 2026-12-14 "not able to see it"): the same jobs, each with its machine's plant
const all = run(plans, macs, "");
assert.deepEqual(all.R.map(x => x.p.id + " " + x.s.plate + " " + x.tp), ["ZT30 Core P1", "ZT30 Cavity P1", "ZT42 Core P1", "ZT41 Core P1"]);

// wiring: tab, Machine load tag, HOD picks the operator through the logged HOD edit, operator gets it in My tasks (pplMyList takes every plan)
assert.ok(app.includes('if(p2See()){const i=T.findIndex(x=>x[0]==="load"),j=T.findIndex(x=>x[0]==="my");T.splice(i>=0?i+1:j>=0?j:T.length,0,["p2",p2Lbl()])}'));
assert.ok(app.includes(':pplTab==="load"?p2Link()+pplLoadHTML():'));
assert.ok(app.includes("function p2See(){if(!me)return false;"));
assert.ok(app.includes('pplTab==="p2"?p2HTML()'));
assert.equal((app.match(/\$\{pplDgB\(j,d\)\}\$\{pplUdB\(j,d\)\}\$\{p2Tag\(j\)\}/g) || []).length, 3);
assert.ok(/const p2Pick=\(s,p\)=>pplXG\(p,s\)\?pplGunP1\(\):pplEd\(\)\|\|isRole\("Admin","Director"\)\|\|pplHod\(s\)\|\|pplMacHod\(s\)\|\|p2SalesOk\(p,s\)/.test(app)); // Sales picks operator + machine (2026-12-14)
assert.ok(app.includes('data-p2mac=') && app.includes('pplHodEdit(pid,sid,"mac",v)'));
assert.ok(app.includes('pplHodEdit(pid,sid,"who",v)'));
assert.ok(/function pplMyList\(\)\{const t=today\(\),ED=pplEd\(\),out=\[\](,T=pplSet\(\),PG=new Map\(\))?;pplLive\(\)\.forEach/.test(app));
assert.ok(app.includes('function pplDoneOk(s){return pplEd()||pplMine(s)||pplHod(s)||pplMacHod(s)}'));
assert.ok(app.includes('isRole("Admin","Director","Sales","Store")||/^(sales|stor)/i.test(String(me.dept||"").trim())')); // owner 2026-12-14: Sales and Store see it
assert.ok(app.includes("O=p2Ops(s,d,AW,x.tp,x.md),"));
assert.ok(app.includes('if(!pplDoneOk(s)&&!p2SalesOk(p,s)){toast(')); // owner 2026-12-14: Sales Start / Done on these jobs only
assert.ok(app.includes('const p2SalesOk=(p,s)=>p2Sales()&&p2Cross(p,s);'));
console.log("p2gd ok");
