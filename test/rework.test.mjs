// node test/rework.test.mjs : reopen a dispatched project for corrections / replacement parts (owner 2026-12-19, picked both:
// rework round on the same ZT for free corrections, new linked ZT when the customer pays).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const help = readFileSync(new URL("../public/help.js", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
const run = (src, names, ctx) => new Function(...Object.keys(ctx), src + "\nreturn {" + names.join(",") + "}")(...Object.values(ctx));
const key = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();

// open round = last round without a re-dispatch date
const { pjRwOpen } = run(app.match(/const pjRwOpen=[^\n]+/)[0], ["pjRwOpen"], {});
assert.equal(pjRwOpen({}), null);
assert.equal(pjRwOpen({ rw: [{ n: 1, done: "2026-12-01" }] }), null);
assert.equal(pjRwOpen({ rw: [{ n: 1, done: "2026-12-01" }, { n: 2 }] }).n, 2);

// a project in rework stays "dispatched" for counts, but is open, listed under In rework, and live in planning
assert.ok(app.includes('rw:done?pjRwOpen(j):null,link:j&&j.link||""}}'), "pjView carries the open round and the link");
assert.ok(app.includes('if(v.done&&v.rw){const r=v.rw;return{k:"disp",rw:1,'), "pjState keeps k disp (OTD, dispatched counts) with rw flag");
assert.ok(app.includes('(pjF==="open"?(r.s.k!=="disp"||r.s.rw)&&r.s.k!=="cx":pjF==="rw"?!!r.s.rw:') && app.includes('["rw","🔁 In rework"]'), "Projects filters");
assert.ok(body("function pplShutWhy(p,v){", "function pplShutMap(").includes('if(v&&v.rw)return"";'), "plan live while in rework (manual close still wins)");
assert.ok(app.includes("function pplOpenRows(){const pl=curPlant,t=today();return pjAll().filter(r=>(!r.v.done||r.v.rw)&&"), "planning board");
assert.ok(app.includes('st=j.status==="Completed"&&!pjRwOpen(j)?"Closed":"Active"'), "back in Job No. lists (Masters > Projects Active)");
assert.ok(body("function pjRwMaster(J){", "\n").includes('J.status==="Completed"&&!pjRwOpen(J)?"Closed":"Active"'), "master status kept in step on reopen / close");
assert.ok(app.includes('R=RL&&RL.length&&!RL[RL.length-1].done?RL[RL.length-1]:null;if(R&&pb.actual){') && app.includes("now:`🔁 Rework R${R.n}`"), "job board shows the rework in progress");

// costs from the round's start go to "ZT R<n>", off the original budget (and its over-budget checks)
const B = body("function budCalc0(){", "\n/* heading of a stock item");
assert.ok(B.includes("const cell=(job,h,dt)=>{const k=rk(job,dt);") && B.includes("cell(r.job,h,p.date)") && B.includes("jk=rk(r.job,p.date)") && B.includes("cell(docJobs(g)[0],BUD_TR,g.date)") && B.includes("rk(x.job,x.date)") && B.includes("rk(v.job,v.date)") && B.includes(",n.date).dn+=a"), "every dated cost goes through rk");
const rkSrc = B.match(/const rk=\(job,dt\)=>\{[^\n]+/)[0];
const rk = (jobs) => new Function("key", "jobs", "const RW=new Map();jobs.forEach(j=>{if(j&&j.rw&&j.rw.length)RW.set(key(j.no),j.rw)});" + rkSrc + "\nreturn rk")(key, jobs);
const f = rk([{ no: "ZT2421", rw: [{ n: 1, at: "2026-11-01", done: "2026-11-20" }, { n: 2, at: "2026-12-10" }] }]);
assert.equal(f("ZT2421", "2026-10-30"), "ZT2421");
assert.equal(f("ZT2421", "2026-11-05"), "ZT2421 R1");
assert.equal(f("ZT2421", "2026-11-25"), "ZT2421");
assert.equal(f("ZT2421", "2026-12-19"), "ZT2421 R2");
assert.equal(f("ZT9999", "2026-12-19"), "ZT9999");
assert.equal(f("ZT2421", ""), "ZT2421");
assert.ok(app.includes('function pjRwCost(no,n,C){const m=(C||budCalc()).by.get(key(no)+" R"+n)'), "round cost read from the same key");

// reopen: steps tagged rw, old open steps put aside, Re-dispatch always added, PDI tagged; close by step or button; cancel restores
const S = body("function pjRwStart(no,o){", "async function pjRwDone(");
assert.ok(S.includes("p.rwLeft||(p.rwLeft={}))[n]=left") && S.includes("delete p.shut") && S.includes('mk("post","Re-dispatch"+sfx') && S.includes("{rd:1}") && S.includes("pplOpWho(") && S.includes("pplPut(p)") && S.includes("pd.rw=n"), "reopen builds the round");
assert.ok(S.includes("jobs.unshift(J)"), "sheet-only dispatched project gets a record");
assert.ok(body("async function pjRwDone(no,dt){", "async function pjRwCancel(").includes("await zAsk("), "re-dispatch asks first");
const C = body("async function pjRwCancel(no){", "/* the round closes by itself");
assert.ok(C.includes("await zAsk(") && C.includes("(s.done||s.st)") && C.includes("(p.rwLeft||{})[R.n]"), "cancel asks, only before work started, restores old steps");
assert.ok(app.includes("try{pplFlowSaved(p)}catch(e){console.error(e)}try{pplRwSync(p)}catch(e){console.error(e)}") && body("function pplRwSync(p){", "\n").includes("x.rw===R.n&&x.rd&&x.done"), "ticking Re-dispatch (Rn) closes the round");
assert.ok(app.includes("${!NW&&B&&v.done?pjRwHTML(j):\"\"}") && app.includes('id="pj-rwnew"') && app.includes('id="pj-rwdone"') && app.includes('id="pj-lnk"'), "project window panel");
assert.ok(app.includes("const pjRwOk=()=>!!me&&(pjCan(\"b\",\"edit\")||isRole(\"Admin\",\"Director\")||pplEd());"), "who may reopen");

// linked new ZT
const L = body("function pjNewLinked(no){", "\n");
assert.ok(L.includes('if(!pjCan("a","create"))') && L.includes("j.link=o.no") && L.includes("pjBlank(zNext())"), "new ZT linked to the old one");
assert.ok(app.includes('const pjRwLinked=no=>grpBy("jobs:link",jobs,'), "later projects found through an index");
assert.ok(help.includes('id: "rework-after-dispatch"'), "help answer");
console.log("rework ok");
