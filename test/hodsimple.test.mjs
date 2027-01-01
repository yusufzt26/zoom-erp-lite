// node test/hodsimple.test.mjs : screens cut down for the HODs of Tool Room, VMC, Grinding and Quality (owner 2026-12-25 "OK":
// items 1-7, 9, V1, V2, G1, Q1-Q5, T1-T3; Kaizen and the planning Board stay)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const block = (s, e) => { const i = app.indexOf(s); assert.ok(i >= 0, s); return app.slice(i, app.indexOf(e, i)); };
const src = block("function hodSh(){", "\n/* Customer and vendor names");
const run = (me, depts, rights = [], hod = true, roles = []) => new Function("me", "depts", "rights", "hod", "roles", `
  const DGEN=1,has=r=>rights.includes(r),mastIsHod=()=>hod,hodDepts=()=>depts,isRole=(...a)=>a.includes(me.role);
  ${src}
  return [hodSh(),["pjd","saved","appr","po","grn","outj","adv","plog","kz","board"].filter(hodOffV)]`)(me, depts, rights, hod, roles);
const H = (n, d) => ({ name: n, role: "Department head", dept: d });
assert.deepEqual(run(H("DEEPU", "Tool Room"), ["Tool Room"]), ["tr", ["pjd"]], "Tool Room HOD");
assert.deepEqual(run(H("VISHWAS", "VMC"), ["VMC"]), ["vmc", ["pjd", "saved", "appr", "po", "grn", "outj", "adv"]], "VMC HOD: no Purchase orders, no Store / GRN, no Outside jobs, no Advances");
assert.deepEqual(run(H("SUNIL", ""), ["GRINDING"]), ["gr", ["pjd"]], "Grinding HOD found from the Employee master");
assert.deepEqual(run(H("NILESH", "Quality"), ["Quality"]), ["qc", ["pjd", "plog"]], "Quality HOD: no production log");
assert.deepEqual(run(H("MANISH", "Design"), ["Design", "PROJECTS"]), ["", []], "Projects HOD unchanged");
assert.deepEqual(run(H("SARVESH", "Design"), ["VMC"], ["ppl.create"]), ["", []], "planner unchanged");
assert.deepEqual(run({ name: "X", role: "Admin", dept: "VMC" }, ["VMC"]), ["", []], "Admin unchanged");
assert.deepEqual(run({ name: "X", role: "Staff", dept: "VMC" }, ["VMC"], [], false), ["", []], "VMC staff unchanged");
assert.ok(app.includes('open:()=>{if(can("adv"))show("adv");else toast('), "VMC HOD still approves advances on To approve");
assert.ok(app.includes('${hodSh()==="vmc"?"":/* not for the VMC HOD'), "VMC HOD: no Everything entered today list");
assert.ok(app.includes('const flat=hodSh()==="vmc";') && app.includes('return h&&!flat?`<div class="mg'), "VMC HOD: plain left menu, no folding headings");
// where it is used
assert.ok(app.includes('const can=v=>(SAL_OFF.includes(v)&&salSimple())||hodOffV(v)||'), "pages closed through can()");
assert.ok(app.includes('.filter(x=>!(hodSh()&&!["day","ov"].includes(x[0])))}') && app.includes('["day","📅","Today",!!hodSh()||'), "Home: Today + Overview");
assert.ok(app.includes('if(hodSh()&&can("req")){const L=reqs.filter(r=>inPlant(r)&&canCheckReq(r));const h=kpi("Requests to check"'), "requests tile on Overview");
// VMC HOD Overview (owner 2027-01-01 "RE ARRANGE THIS PAGE", only VMC HOD): tiles + work cards in one even grid, action first
assert.ok(app.includes('$("#homeOv").classList.toggle("vmcov",VO);') && app.includes('pw("Plan steps ready for you");pw("My plan steps due");pw("Department plan steps late");B.push(vk("req"));B.push(vk("att"));'), "VMC HOD Home one grid, action first");
assert.ok(/#homeOv\.vmcov #homeCards\{grid-template-columns:repeat\(4,minmax\(0,1fr\)\);grid-auto-rows:1fr\}/.test(app), "same-size boxes on PC");
assert.ok(app.includes('!salSimple()&&!hodSh())K.push(kpi("Production this week"') && app.includes('!canUndo()||!!hodSh();'), "no production / backup tiles");
assert.ok(app.includes('${day===t&&hodSh()?`<div id="hcHome">${hcHomeHTML()}</div>`:""}'), "morning cards on Today");
assert.ok(app.includes('(owner 2026-12-25)') && /function p2See\(\)\{[^\n]*if\(hodSh\(\)\)/.test(app), "From Talwade only with own jobs");
assert.ok(app.includes('mntIsHod())&&!hodSh();') && app.includes('hod=!all&&!hodSh()&&mntMyDepts().length>0'), "maintenance: own requests, Requests tab only");
assert.ok(app.includes('const toolSee=()=>!!me&&has("dbtool.view")&&hodSh()!=="gr";'), "no Tools & cutters for Grinding");
assert.ok(/function ptyOff\(\)[\s\S]{0,700}tool\\s\*room\|vmc\|grinding\|quality\|qc\|qa/.test(app) && /const jwHodOff=[^\n]*quality\|qc\|qa/.test(app), "QC: customer names, money and job work hidden");
assert.ok(app.includes('const pplChkOff=()=>hodOfAny(/^(vmc|grinding|projects?|tool\\s*room|quality|qc|qa)$/i);'), "QC: no Data check");
assert.ok(!/hodOffV=[^\n]*"kz"/.test(app) && !/hodOffV=[^\n]*"board"/.test(app), "Kaizen and Board stay");
// HOD board T1-T3
assert.ok(app.includes('if(!ent.length)return"";') && app.includes('return top+mh+pplHodDeptHTML(mh?2:1)'), "T1 empty machine box hidden");
assert.ok(app.includes('const MC=V.some(({p,s})=>s.out||macO(s,p));') && app.includes('${MC?"<th>Machine</th>":""}'), "T2 Machine column only when useful");
assert.ok(app.includes('data-hoddone="${id}"') && app.includes('if(ok)pplMark(pid,sid,"done")'), "T3 Done on every row, through pplMark (doneBy = HOD)");
// the morning cards are worked out once per data change and hour, after the first screen
const hc = block("function hcData(){", "\nfunction hcHomeHTML(");
assert.ok(hc.includes("if(hcData.g===g&&hcData.v)return hcData.v"), "hcData cached");
assert.ok(block("function hcHomeHTML(){", "\nconst hcCard=").includes("requestAnimationFrame(()=>setTimeout("), "after the first screen");
console.log("hodsimple ok");
// VMC HOD job boxes (owner 2027-01-01 "only remove completed jobs"): open jobs only (plan done/closed, invoiced left out), list under boxes = same jobs
{const app2=(await import("node:fs")).readFileSync(new URL("../app.html",import.meta.url),"utf8");
assert.ok(app2.includes('A=hodSh()==="vmc"?vmcJobs().A:jobs.filter('), "VMC HOD job boxes use vmcJobs");
assert.ok(app2.includes('return x!=="Completed"&&x!=="Cancelled"&&!B.has(k)&&!pplShut(P.get(k))'), "done = completed, invoiced or plan closed");
assert.ok(app2.includes('function hjlHtml(k){const t=today(),A=vmcJobs().A'), "list uses the same jobs");}
