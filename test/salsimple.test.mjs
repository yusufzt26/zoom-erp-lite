// node test/salsimple.test.mjs : screens cut down for Plant 2 sales (owner 2026-12-25 "AS YOU SUGGESTED, BUT KEEP SOHAIL SAME", items 1-16 without 7)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const block = (s, e) => { const i = app.indexOf(s); assert.ok(i >= 0, s); return app.slice(i, app.indexOf(e, i)); };
const src = block("function salSimple(){", "\nconst pplTab0=");
const run = (me, rights = [], hod = false) => new Function("me", "rights", "hod", `
  const DGEN=1,has=r=>rights.includes(r),mastIsHod=()=>hod;
  ${src.split("\n/*")[0]}
  return salSimple()`)(me, rights, hod);
assert.equal(run({ name: "SOHEB", role: "Sales", dept: "Sales", plant: "P2" }), true, "Plant 2 sales person");
assert.equal(run({ name: "SNEHAL", role: "Sales", dept: "Sales", plant: "P1" }), false, "Plant 1 sales unchanged");
assert.equal(run({ name: "SOHAIL", role: "Admin", dept: "Sales", plant: "" }), false, "Admin Sohail unchanged");
assert.equal(run({ name: "X", role: "Sales", dept: "Sales", plant: "P2" }, [], true), false, "a sales HOD keeps everything");
assert.equal(run({ name: "X", role: "Sales", dept: "Sales", plant: "P2" }, ["users.edit"]), false, "user admin keeps everything");
assert.equal(run({ name: "X", role: "Staff", dept: "Sales", plant: "P2" }), false, "only the Sales job");
// where it is used
assert.ok(app.includes('const SAL_OFF=["req","jw","plog","mast"],SAL_PPL=["wkd","board","gantt"]'), "pages and planning tabs");
assert.ok(app.includes('const can=v=>(SAL_OFF.includes(v)&&salSimple())||'), "can() closes the pages");
assert.ok(!/SAL_OFF=\[[^\]]*"kz"/.test(app), "Kaizen stays (item 7 not picked)");
assert.ok(app.includes('if(salSimple())for(let i=T.length-1;i>=0;i--)if(!SAL_PPL.includes(T[i][0]))T.splice(i,1);'), "planning tabs");
assert.ok(app.includes('const mrSeesAll=()=>!salSimple()&&('), "maintenance: own requests only, no extra tabs");
assert.ok(app.includes('.filter(x=>x[3]&&!(salSimple()&&["sal","pur","prod"].includes(x[0])))'), "Home tabs Today + Overview");
assert.ok(app.includes('(salSimple()&&!SAL_QA.includes(t))'), "5 shortcut buttons");
for (const t of ["New sales invoice", "Payment received", "New sales order", "Quotation", "Raise CAPA"]) assert.ok(app.includes(`"${t}","`) || app.includes(`"${t}"]`), t);
assert.ok(app.includes('P.hidden=pgmOnly()||salSimple()||'), "weekly backup box hidden");
assert.ok(app.includes('${day===t&&salSimple()?`<div id="sfHome">${sfHomeHTML()}</div>`:""}'), "sales cards on Today");
assert.ok(app.includes('if(salSimple()&&!(o0&&o0.open))return null;'), "quality box only with an open CAPA");
assert.ok(app.includes('A(on,"Won quotations with no sales order","sales",W,d=>d.date);A(on,"Sales orders with no project","so",N,s=>s.date)'), "to clear: sales work");
// the sales cards are worked out once per data change, never per row
const sf = block("function sfData(){", "\nfunction sfHomeHTML(");
assert.ok(sf.includes('if(sfData.g===g&&sfData.v)return sfData.v'), "sfData cached");
assert.ok(sf.includes('grpBy("fups:deal"'), "follow-ups by index");
const nw = block("function sfWonNoSO(){", "\nlet sfL=");
assert.ok(nw.includes('grpBy("sorders:deal"') && nw.includes('grpBy("jobs:so"') && nw.includes('grpBy("jobs:no"'), "no scans per row");
console.log("salsimple ok");
