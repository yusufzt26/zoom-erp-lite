// node test/pursimple.test.mjs : screens cut down for Purchase logins (owner 2026-12-28 "keep only required ... as per simplified dash board", items 1-14)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const block = (s, e) => { const i = app.indexOf(s); assert.ok(i >= 0, s); return app.slice(i, app.indexOf(e, i)); };
const src = block("function purSimple(){", "\nconst can=");
const run = (me, rights = [], hod = false) => new Function("me", "rights", "hod", `
  const DGEN=1,has=r=>rights.includes(r),mastIsHod=()=>hod;
  ${src}
  return purSimple()`)(me, rights, hod);
assert.equal(run({ name: "SHUBHAM", role: "Purchase", dept: "Purchase", plant: "P2" }), true, "Purchase login");
assert.equal(run({ name: "SIDDHU", role: "Store", dept: "Store", plant: "P1" }, ["po.create"]), false, "Plant 1 store who makes POs unchanged");
assert.equal(run({ name: "ARATI", role: "Staff", dept: "HR", plant: "P1" }, ["po.create"]), false, "Plant 1 HR who makes POs unchanged");
assert.equal(run({ name: "X", role: "Purchase", dept: "Purchase" }, ["users.edit"]), false, "user admin keeps everything");
assert.equal(run({ name: "X", role: "Purchase", dept: "Purchase" }, [], true), false, "a HOD keeps everything");
assert.equal(run({ name: "Y", role: "Admin", dept: "Purchase" }), false, "Admin unchanged");
// where it is used
assert.ok(app.includes('const PUR_OFF=["jw","pjd","mast","qc"],PUR_PPL=["my","me","board","gantt"],PUR_QA=["New request","Make PO","Direct PO"]'), "pages, planning tabs, shortcut buttons");
assert.ok(app.includes('(PUR_OFF.includes(v)&&purSimple()&&!(v==="qc"&&'), "can() closes the pages, CAPA & PDI back when an RCA is theirs");
assert.ok(app.includes('.filter(x=>!(purSimple()&&!["day","ov"].includes(x[0])))'), "Home tabs Today + Overview");
assert.ok(app.includes('if(purSimple())K.push(...purOvK());'), "Purchase tab tiles on Overview");
assert.ok(app.includes('(purSimple()&&!PUR_QA.includes(t))'), "3 shortcut buttons");
assert.ok(app.includes('if(purSimple())$("#homeFlow").hidden=true;'), "no Purchase cycle at a glance");
assert.ok(app.includes('P.hidden=pgmOnly()||salSimple()||purSimple()||'), "no Weekly backup");
assert.ok(app.includes('const mrSeesAll=()=>!salSimple()&&(!purSimple())&&'), "Maintenance own requests");
assert.ok(app.includes('if(purSimple())for(let i=T.length-1;i>=0;i--)if(!PUR_PPL.includes(T[i][0]))T.splice(i,1);'), "planning tabs");
assert.ok(app.includes('if(purSimple()&&!(o0&&o0.open))return null;'), "quality box only with an open CAPA");
assert.ok(app.includes('jo=jwHodOff()||!can("jw")'), "GRN page: no Job work inward tab without the Job work page");
assert.ok(/function reqPurInit\(\)\{[^\n]*pl\.hidden=ps&&!pl\.value/.test(app), "requests: no plant picker");
assert.ok(app.includes('if(pe&&pe.value==="all")pe.value="fy"') && app.includes('<option value="open">Open requests</option>'), "requests: open requests of this year");
// request list status cell wraps (the Balance chip was drawn over the Updated date)
assert.ok(app.includes('`<div class="stw">${stChip(r.status)+reqPendChip(r)'), "status chips wrapped");
assert.ok(app.includes('table.lt .stw{display:flex;flex-wrap:wrap') && app.includes('["Status","stc"]'), "wrap style, wider status column");
console.log("pursimple ok");
