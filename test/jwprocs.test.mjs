// node test/jwprocs.test.mjs : outside job work processes master, Job work purchase type with Process + cost columns, Pre-estimate Job work tab
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('<option value="jwprocs">Outside job work processes</option>'), "Masters picker lists the processes");
for (const id of ['data-mp="jwprocs"', 'id="m-jps"', 'id="m-jp-form"', 'id="jwProcList"', 'id="btn-q-col"', 'id="q-jwtot"']) assert.ok(app.includes(id), "missing " + id);
assert.ok(app.includes('"Job work":["Process"]'), "Job work requests get a Process column");
assert.ok(app.includes('const BUY_TABS=["Raw material","Child parts","BOP","Consumables","Tools & cutters","Job work","Others"];'), "Pre-estimate has a Job work tab");
assert.ok(app.includes('list="jwProcList" autocomplete="off"></label>'), "returnable challan purpose picks from the processes");
const fns = app.slice(app.indexOf("const PT_BASE="), app.indexOf("function fillJpList()"));
const key = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const ctx = { M: {}, key, isAct: (x) => !!x && x.active !== "No", REQ_SHOW: /size|grade/i, rqCols: (r) => (r && Array.isArray(r.xcols) ? r.xcols : []) };
const f = new Function("ctx", `with(ctx){${fns};return{ptLike,isJwReq,jpList,jpOf,jpLine,rqCost,rqShow,catCols}}`)(ctx);
assert.equal(f.ptLike("Job work"), "Job work");
assert.ok(f.isJwReq({ cat: "Job work" }));
ctx.M.ptypes = [{ name: "Heat treatment", like: "Job work" }];
assert.ok(f.isJwReq({ cat: "Heat treatment" }), "a type that works like Job work gets the same columns");
// "Job work" is not a built-in row any more; a built-in row saved earlier is dropped, a type the person added keeps its name
const { ptList } = new Function("ctx", `with(ctx){${fns};return{ptList}}`)(ctx);
assert.ok(!ptList().some((t) => t.name === "Job work"));
ctx.M.ptypes = [{ name: "Job work", like: "Job work" }, { name: "Job work service", like: "Job work" }];
assert.deepEqual(ptList().filter((t) => t.like === "Job work").map((t) => t.name), ["Job work service"]);
ctx.M.ptypes = [{ name: "Job work", like: "Job work", own: true }];
assert.ok(ptList().some((t) => t.name === "Job work"));
ctx.M.ptypes = [{ name: "Heat treatment", like: "Job work" }];
assert.ok(!f.isJwReq({ cat: "Others" }));
// defaults until the master is edited, then the saved list
assert.ok(f.jpList().some((x) => x.name === "Hardening" && x.sac === "998898"));
ctx.M.jwprocs = [{ name: "Nitriding", unit: "KG", rate: 45, sup: "ABC HEAT" }];
assert.equal(f.jpList().length, 1);
assert.equal(f.jpOf("nitriding").rate, 45);
assert.equal(f.jpOf("Wire cut"), null);
assert.equal(f.jpLine({ x: { Process: " Nitriding " } }), "Nitriding");
assert.equal(f.rqCost({ cost: "" }), 0);
assert.equal(f.rqCost({ cost: 12.5 }), 12.5);
// columns added with "+ Column" always show, even when the name would be hidden from an imported BOM
assert.deepEqual(f.rqShow({ cat: "Others", xcols: ["Hardness", "Type"], ucols: ["Hardness"] }), ["Hardness"]);
assert.deepEqual(f.rqShow({ cat: "Job work", xcols: ["Process"] }), ["Process"]);
console.log("jwprocs ok");
