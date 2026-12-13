// node test/joblabour.test.mjs : labour typed by hand in Reports > Job costing (owner 2026-12-13: "can we add here labour cost manually, so that we get right amount of profit")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes("labL=(j?jobLabour(j):0)+(lg?lg.amt:0),labT=jcLabT(j),lab=labT!=null?labT:labL,cost=mat+lab;"), "typed labour, when there, is the job's labour in Total cost / Profit / Margin");
assert.ok(app.includes("lab,labL,labT,labG:lg||null,hasJ:!!j,cost,"), "row keeps both the typed and the job-card figure");
assert.ok(/function jcLabSave\(no,v,au\)\{if\(!jcFixOk\(\)\)return;/.test(app), "only the people who can use Correct (Admin/Director) can type labour");
assert.ok(app.includes("(j.labLog=j.labLog||[]).push({at:new Date().toISOString(),by:me.name,from:old,to:amt})"), "every change is logged on the project");
assert.ok(app.includes('data-jclab="${esc(r.no)}"') && app.includes("${jcLabCell(r)}"), "Labour box in the Job costing list");
assert.ok(app.includes("if(was){if(was.labT)j.labT=was.labT;else delete j.labT;if(was.labLog)j.labLog=was.labLog}"), "saving the project window never drops typed labour");
// run the save + costing logic on a tiny copy
const fn = (name) => { const i = app.indexOf("function " + name + "("); assert.ok(i >= 0, name); let d = 0, k = app.indexOf("{", i); for (; k < app.length; k++) { if (app[k] === "{") d++; else if (app[k] === "}" && !--d) break } return app.slice(i, k + 1) };
const ctx = new Function("jobs", "me", "toasts", `const key=s=>String(s||"").toUpperCase().replace(/\\s+/g,"");const jcFixOk=()=>true;const fmt0=n=>String(n);let saved=0;const saveJobs=()=>saved++;const toast=m=>toasts.push(m);const renderJobCost=()=>{};
${fn("jcLabT")}${fn("jcLabSave")} return {jcLabT,jcLabSave,get saved(){return saved}}`);
const L = new Function("plogs", "M", `const plogHrs=(k,x)=>k==="vmc"?(+x.prog||0)+(+x.sett||0)+(+x.d2||0):k==="cam"?(+x.hrs||0):0;const jcRates=()=>Object.assign({vmc:0,cam:0},M.labRate||{});const jcZt=${app.match(/const jcZt=(t=>\{[^\n]*?\});/)[1]};${fn("jcLogLab")} return jcLogLab()`);
const jobs = [{ no: "ZT2414" }], toasts = [], C = ctx(jobs, { name: "YUSUF" }, toasts);
assert.equal(C.jcLabT(jobs[0]), null);
C.jcLabSave("ZT2414", "45,000"); assert.equal(C.jcLabT(jobs[0]), 45000); assert.equal(jobs[0].labT.by, "YUSUF");
C.jcLabSave("ZT2414", "abc"); assert.equal(C.jcLabT(jobs[0]), 45000, "bad text ignored");
C.jcLabSave("ZT2414", "0"); assert.equal(C.jcLabT(jobs[0]), 0, "0 can be typed (no labour)");
C.jcLabSave("ZT2414", ""); assert.equal(C.jcLabT(jobs[0]), null, "blank goes back to job cards");
assert.equal(jobs[0].labLog.length, 3); assert.equal(C.saved, 3);
C.jcLabSave("ZT9999", "100"); assert.ok(/No project ZT9999/.test(toasts.at(-1)), "no project = told to make it first");
C.jcLabSave("ZT2414", "500", 500); assert.equal(C.jcLabT(jobs[0]), null, "auto figure left as it is = not typed");
C.jcLabSave("ZT2414", "600", 500); assert.equal(C.jcLabT(jobs[0]), 600, "auto figure corrected by hand");
// production log hours x rate (owner 2026-12-13 option A)
const G = L([{ kind: "vmc", rows: [{ job: "ZT2414 core plate roughing", prog: 5, sett: 1, d2: 0 }, { job: "no zt", prog: 9 }] }, { kind: "cam", rows: [{ mould: "ZT 2414", hrs: 10 }] }, { kind: "gd", rows: [{ str: 4 }] }], { labRate: { vmc: 600, cam: 200 } });
assert.equal(G.get("ZT2414").amt, 6 * 600 + 10 * 200); assert.deepEqual(G.get("ZT2414").h, { vmc: 6, cam: 10 }); assert.equal(G.size, 1);
assert.ok(app.includes('if(e.target.closest("#jc-rates")){jcRateWin();return}'), "₹/hour button in Job costing");
console.log("job labour ok");
