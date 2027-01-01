// node test/planchildparts.test.mjs : child parts added to a plan from Excel (owner 2026-12-12 "once the planning is put we need addition of child
// parts planning, by uploading it from excel, like same way we are doing for other plates"; "2 types of child parts, non harden, harden")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const body = (name, next) => { const i = app.indexOf(name); assert.ok(i > 0, name); return app.slice(i, app.indexOf(next, i + name.length)); };
// type + routes: hardened gets hardening outside, both have before / process / after
const key = x => String(x || "").trim().toUpperCase();
const R = new Function("key", body("const PPL_CPT=", "\nconst PPL_CPST=").replace(/^const /gm, "var ") + ";return{PPL_CPR0,pplCpT}")(key);
assert.equal(R.pplCpT("hardened"), "Hardened"); assert.equal(R.pplCpT("Non harden"), "Non-hardened"); assert.equal(R.pplCpT("NH"), "Non-hardened");
const H = R.PPL_CPR0.filter(a => a[0] === "Hardened"), N = R.PPL_CPR0.filter(a => a[0] === "Non-hardened");
assert.ok(H.some(a => /^hardening/i.test(a[2]) && a[4] === "outside") && !N.some(a => /^hardening/i.test(a[2])), "hardened route has hardening offloaded");
assert.deepEqual(H.filter(a => a[1] !== "b").map(a => a[2]), ["Pre-machining", "Roughing programming", "VMC roughing", "Bench work", "Feature inspection", "Hardening", "Hardness checking", "Pre grinding", "Finishing programming", "VMC finishing", "Final grinding", "Final inspection", "Assembly"], "owner hardened process");
assert.deepEqual([...new Set(N.map(a => a[1]))], ["b", "p"], "before, then process");
assert.deepEqual(N.filter(a => a[1] === "p").map(a => a[2]), ["Programming", "VMC finishing", "Bench work", "Feature inspection", "CMM"], "owner non-hardened process");
// upload adds: snapshot for undo, plates and other steps kept, part replaced, done kept
const LD = body("function pplCPLoad(C){", "async function pplCPIn(");
assert.ok(LD.includes('pplSnap(p,"Child parts from Excel")') && LD.includes("const rest=(p.steps||[]).filter(s=>!old.includes(s))") && LD.includes("old.filter(o=>o.done&&") && LD.includes("pplPut(p)"), "adds without wiping, undo, done stays");
const CK = body("function pplCPCheck(rows,route){", "function pplCPLoad(");
["No plan yet", "Already a plate of this plan", "fill the Department", "Machine not in the machine master", "Date not understood"].forEach(m => assert.ok(CK.includes(m), m));
// links: own chain per part, material wait, suiting waits for child parts; plate loop skips child parts
const LK = body("function pplLinks(p,T){", "\n}\n");
assert.ok(LK.includes(".filter(pl=>!cpS.has(pl)).forEach(pl=>") && LK.includes("child part material receiv") && LK.includes("child parts? suiting"), "child part links");
// wiring + undo field + grid
assert.ok(app.includes('const PPL_VF=["s1","s1At","s2At","plates","cparts"'), "undo keeps child parts");
assert.ok(app.includes('id="ppl-cpbin"') && app.includes('id="ppl-cpin"') && app.includes('e.target.id==="ppl-cpbfile"') && app.includes('e.target.id==="ppl-cpfile"'), "Board + plan buttons");
assert.ok(app.includes('["cp","🔩 VMC child parts"') && app.includes('W.tab==="cp"?cpBar+(CPL.length?qSeg+pgv():cpEmpty)') && !app.includes("cpGrid"), "child parts planned in their own tab, same grid and Quick fill as plates");
assert.ok(app.includes('const B=[["b","VMC child parts material order","Purchase",""],["b","VMC child parts material receival","Purchase",""]]'), "both routes start with VMC child parts material order + receival (Purchase)");
assert.ok(app.includes("const pplInV=") && app.includes("&&pplInV(W,s))s.who") && app.includes("&&pplInV(pplW,s):s.plate"), "column person / machine / done all stay inside the tab shown");
assert.ok(app.includes('id="ppl-cpadd"') && app.includes('pplCLWin(p.id,[{},{},{},{},{}])') && app.includes('id="cl-row"'), "+ Add child parts: type lines straight in");
assert.ok(app.includes('XLSX.utils.book_append_sheet(wb,ws,"VMC child parts")') && !app.includes('"Routes",[14,6'), "one simple Excel sheet");
assert.ok(readFileSync(new URL("../public/help.js", import.meta.url), "utf8").includes('id: "ppl-child-parts"'), "help answer");
console.log("planchildparts ok");
// gang: parts machined in assembled condition together share the "In gang" steps on one gang row; members continue after it
const RD = body("function pplCPRead(wb,no){", "\nconst pplGangN=");
assert.ok(RD.includes("gg:LS.c(/^GANG/)") && RD.includes('x.ty="Gang"') && RD.includes("x.ag=1") && RD.includes("drop.add(x)"), "gang split in the file");
assert.ok(LK.includes("const CG=p.cgang||{}") && LK.includes("l=[GL[GL.length-1].id]"), "gang links");
assert.ok(app.includes('"plates","cparts","cgang","ctype"') && app.includes("🔗 Gang"), "gang kept in undo + shown");
assert.ok(R.PPL_CPR0.some(a => a[6] === 1), "default routes mark In gang steps");
console.log("planchildparts gang ok");
// outer clean cut (owner 2026-12-12 "clean cut machining before final assembly ... or after preassembly"): one post step after Pre assembly, on a VMC
const POST = body("const PPL_OCC=", "\n/* Stage 1 teams");
assert.ok(POST.includes('["Pre assembly","Tool Room","tre"],PPL_OCC,') && app.includes('"Outer clean cut":"Pre assembly"'), "after pre assembly");
assert.ok(app.includes("post:pplPostPdi(pplPostOcc(s))") && app.includes("noOcc:W.post.some(r=>pplOccOp(r.op))?0:1"), "saved masters get it, removal kept");
assert.ok(app.includes("post=T.post.filter(a=>!(pplOccOp(a[0])&&no(pb.finish)))"), "left out when scope says No");
assert.ok(LK.includes("/^(core|cavity) assembly/i") && app.includes('(pplOccOp(s.op)?"VMC":"")'), "core / cavity wait, VMC list");
console.log("planchildparts clean cut ok");
assert.ok(app.includes('mc:LS.c(/^MACHINING/)') && app.includes('"Machining (Single / Gang)"'), "Single / Gang pick per part");
console.log("planchildparts machining ok");
// child parts only project (owner 2026-12-22 "we take only child parts also as project some times"): Stage 2 button, no plates, links to the parts
{const TC = body("function pplTemplateCp(p,v){", "\n/* steps with no Stage 1");
assert.ok(TC.includes("T.pre.filter(a=>a[3])") && TC.includes("plates:[]") && TC.includes("pplPdiOp(a[0])||/^(ready for dispatch|dispatched|delivered)/i"), "only child-part pre steps, PDI + dispatch, no plates");
assert.ok(app.includes('id="ppl-tplcp"') && app.includes('if(id==="ppl-tplcp")') && app.includes("p.cpo=1") && app.includes('N=p.cpo?pplTemplateCp(p,W.v):pplTemplate(p,W.v)'), "button + template again keeps the kind");
assert.ok(LK.includes("if(p.cpo&&cpS.size)") && LK.includes("L.set(rf.id,lastCp.slice())"), "Ready for dispatch + PDI wait for every child part");
assert.ok(app.includes('"pmat","steps","cpo"]'), "undo keeps the mark");
assert.ok(readFileSync(new URL("../public/help.js", import.meta.url), "utf8").includes('id: "ppl-child-parts-only"'), "help answer");
console.log("planchildparts only ok");}
