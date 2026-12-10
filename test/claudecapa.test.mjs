// node test/claudecapa.test.mjs : prepare_capa (customer complaint CAPA raised by the owner's Claude) with a fake database
import assert from "node:assert/strict";
import { callDo } from "../netlify/claude-do.mjs";
const rec={capa:[{no:"332"},{no:"329"}]}, acts=[];let saved=null;
const q=async(sql,p=[])=>{
 if(sql.includes("coll='masters'"))return [{data:{users:[{name:"YUSUF",role:"Admin"}]}}];
 if(sql.startsWith("SELECT id, data FROM records WHERE coll=$1"))return p[0]==="customers"?[{id:"c1",data:{name:"Panasonic Life Solutions India Pvt. Ltd.",code:"C0600",gstin:"27AAA"}}]:[];
 if(sql.includes("coll='capa'"))return rec.capa;
 if(sql.startsWith("INSERT INTO claude_actions")){acts.push({id:p[0],kind:p[1],args:JSON.parse(p[2]),sig:p[3],created_at:new Date()});return []}
 if(sql.startsWith("SELECT * FROM claude_actions"))return acts.filter(a=>a.id===p[0]);
 if(sql.startsWith("SELECT 1 FROM records"))return [];
 if(sql.includes("INSERT INTO records")){saved={coll:p[0],id:p[1],data:JSON.parse(p[2])};return [{rev:5}]}
 if(sql.startsWith("UPDATE claude_actions"))return [];
 throw new Error("unexpected "+sql)};
let r=await callDo(q,"prepare_capa",{customer:"panasonic",plant:"P2",problem:"Dia 25H7 oversize 0.015",job:"ZT2282",part:"CORE PLATE",date:"2026-12-09",source:"email qa@x 09-12"},{doer:"YUSUF"});
assert.equal(r.preview["CAPA No."].slice(0,8),"CAPA-333"); assert.equal(r.preview.due,"2026-12-11");
r=await callDo(q,"confirm_action",{action_id:r.action_id},{doer:"YUSUF"});
assert.equal(r.saved,true); assert.equal(saved.coll,"capa"); assert.equal(saved.id,"333"); assert.equal(saved.data.status,"Open"); assert.equal(saved.data.src,"Customer"); assert.match(saved.data.prob,/Complaint: email/); assert.equal(saved.data.root,"");
r=await callDo(q,"prepare_capa",{customer:"panasonic",plant:"P9",problem:"x"},{doer:"YUSUF"}); assert.match(r.problem,/plant/);
r=await callDo(q,"prepare_capa",{customer:"panasonic",plant:"P2"},{doer:"YUSUF"}); assert.match(r.problem,/problem/);
console.log("capa ok",saved.data.no);
