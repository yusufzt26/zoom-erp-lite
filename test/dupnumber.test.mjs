// Request 436 (2026-12-26): a request form takes its number when it is opened. Another person saved 436 first; this one was then put
// beside it in the list with the same number, only one of the two could be sent, and a PO made from the lost one pointed at the other
// request's lines. Now: the request / PO takes the next number, any two records with one number in a list get split before saving,
// and the server writes a new numbered document only if the number is free, in one statement (two at the same moment cannot both win).
import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const app=readFileSync(new URL("../app.html",import.meta.url),"utf8");
const cut=(a,b)=>{const i=app.indexOf(a),j=app.indexOf(b,i);assert.ok(i>=0&&j>i,a);return app.slice(i,j)};
const src=cut("function cloudFlat(","cloud.get=")+cut("const cloudBase=","function cloudSoon(")+cut("async function cloudRenumber(list){","function cloudApply(");
const SYNC={reqs:{id:r=>String(r.no),newest:1,renum:1},jobs:{id:j=>String(j.no),renum:j=>!!(j&&j.zNew)}};
const cloud={cache:{},shadow:{},pending:new Map(),rv:{}};const toasts=[];
const run=new Function("SYNC","cloud","cloudRv","cloudSoon","dropIdx","toast","nextReqNo","est","po","sdCur",src+";return{cloudFlat,cloudDupFix,cloudRenumber}");
const reqs=[];const nextReqNo=()=>String(Math.max(66,...reqs.map(r=>parseInt(r.no,10)||0))+1).padStart(3,"0");
const F=run(SYNC,cloud,k=>cloud.rv[k]||(cloud.rv[k]={}),()=>{},()=>{},t=>toasts.push(t),nextReqNo,null,null,null);
// the server has SUVARNA's 436 (pulled in); ARATI's form opened earlier also says 436 and is now put in front of the list
const theirs={no:"436",by:"SUVARNA",plant:"P2",lines:[{desc:"CAVITY_HOUSING"}]};reqs.push(theirs,{no:"435"});
cloud.cache.reqs=reqs;cloud.shadow.reqs={"436":JSON.stringify(theirs),"435":JSON.stringify({no:"435"})};
const mine={no:"436",by:"ARATI",plant:"P1",lines:[{desc:"STAMP"}]};reqs.unshift(mine);
cloud.set("reqs",reqs);
assert.equal(theirs.no,"436","the saved request keeps its number");assert.equal(mine.no,"437","the new one takes the next number");
const p=cloud.pending.get("reqs\u0001437");assert.ok(p&&p.isNew&&p.data===mine,"the new one is sent as new");
assert.ok(!cloud.pending.has("reqs\u0001436"),"the other person's request is not sent over");
assert.match(toasts.at(-1),/436 was just used by another user, so this was saved as 437/);
// an old (imported) record or a project that is not a new number is never renumbered
const j1={no:"ZT1"},j2={no:"ZT1",cust:"X"};cloud.cache.jobs=[j1,j2];cloud.shadow.jobs={ZT1:JSON.stringify(j1)};cloud.set("jobs",[j1,j2]);assert.equal(j2.no,"ZT1");
// one record twice in a list is not a clash
cloud.pending.clear();cloud.set("reqs",[...reqs,mine]);assert.equal(mine.no,"437");
// request submit and new PO take the next number when theirs was saved meanwhile
assert.match(app,/let took="";if\(!reqs\.includes\(cur\)&&reqs\.some\(x=>String\(x\.no\)===String\(cur\.no\)\)\)\{took=cur\.no;cur\.no=nextReqNo\(\)\}/);
assert.match(app,/if\(po\.fresh\)\{delete po\.fresh;if\(saved\.some\(s=>String\(s\.no\)===String\(po\.no\)\)\)\{took=po\.no;po\.no=nextPONo\(/);
assert.equal((app.match(/po=\{fresh:1,no:nextPONo\(/g)||[]).length,2,"Direct PO and PO from pre-estimate are marked new");
// server: no check-then-write for a new number
const srv=readFileSync(new URL("../netlify/functions/api.mjs",import.meta.url),"utf8");
assert.ok(!srv.includes(`SELECT rev FROM records WHERE coll=$1 AND id=$2 AND NOT deleted", [coll, id]`));
assert.match(srv,/ON CONFLICT \(coll,id\) DO UPDATE SET [^`]*WHERE records\.deleted`\)/);
console.log("dupnumber ok");
