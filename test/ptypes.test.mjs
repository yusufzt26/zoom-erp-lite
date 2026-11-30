// node test/ptypes.test.mjs : purchase types ("What are you purchasing?") come from Masters; a new type works like a built-in type (Others by default)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('<option value="ptypes">Purchase types</option>'), "Masters picker lists Purchase types");
for (const id of ['id="m-pts"', 'id="m-pt-form"', 'id="mpt-name"', 'id="mpt-like"']) assert.ok(app.includes(id), "missing " + id);
assert.ok(!app.includes("REQ_CATS"), "request types are no longer a fixed list");
const fns = app.slice(app.indexOf("const PT_BASE="), app.indexOf("const CATCOLS="));
const ctx = { M: {}, isAct: (x) => !!x && x.active !== "No" };
const { ptList, ptLike, ptPick } = new Function("ctx", `with(ctx){${fns};return{ptList,ptLike,ptPick}}`)(ctx);
// no master yet: the six built-in types ("Job work" is only a Works like choice, owner 2026-11-30)
assert.deepEqual(ptPick(""), ["Raw material", "Child parts", "BOP", "Consumables", "Tools & cutters", "Others"]);
ctx.M.ptypes = [{ name: "Raw material", like: "Raw material" }, { name: "Hardware" }, { name: "Inserts", like: "Child parts" }, { name: "Tools & cutters", like: "Tools & cutters", active: "No" }];
assert.equal(ptLike("Hardware"), "Others");
assert.equal(ptLike("Inserts"), "Child parts");
assert.equal(ptLike("BOP"), "BOP");
assert.equal(ptLike("Gone"), "Others");
assert.equal(ptLike(undefined), "Others");
// built-ins missing from the saved list are added back; inactive ones are hidden from new requests but kept on old ones
assert.equal(ptList().length, 8);
assert.ok(!ptPick("").includes("Tools & cutters"));
assert.ok(ptPick("Tools & cutters").includes("Tools & cutters"));
// extra columns, placeholders and the Pre-estimate tab follow "works like"
for (const s of ["const buyCat=r=>ptLike(r.cat);", "const catCols=r=>CATCOLS[ptLike(r&&r.cat)]||[];", "const nw=CATCOLS[ptLike(cat)]||[];", "CATPH[ptLike(r.cat)]", "const c=cur&&ptLike(cur.cat),"]) assert.ok(app.includes(s), "missing " + s);
console.log("ptypes ok");
