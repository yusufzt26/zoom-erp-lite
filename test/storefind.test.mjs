// node test/storefind.test.mjs : Issue material finds items by search + job (owner 2026-12-28 picked A + B: "finding the item is difficult")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const f = app.slice(app.indexOf("function renderSlipForm()"), app.indexOf("const blankSlipLine="));
// Issue / Transfer: no long <select> of every stock item any more, the search panel instead
assert.ok(f.includes("fnd=s.type===\"Issue\"||isTr") && f.includes("fnd?[]:") && f.includes("${fnd?slfPanel():\"\"}"), "search panel replaces the item drop-down on Issue/Transfer");
// search + job list helpers
for (const n of ["function slfData(pl)", "function slfFound(D,q,job)", "function slfJobList(D,job)", "function slfResHTML()", "function slfJobHTML()", "function slfAdd(k,qty)"]) assert.ok(app.includes(n), "missing " + n);
// speed: the item list is worked out once per save/sync (DGEN), each key press only redraws the result box
assert.ok(app.includes('const g=DGEN+"|"+today()+"|"+pl;if(slfData.g===g)return slfData.v;'), "slfData cached on DGEN");
assert.ok(app.includes('if(t.id==="slq"){slip._q=t.value;slfRedraw("res");return}'), "typing redraws only the results");
assert.ok(app.includes("slfMax=()=>matchMedia(\"(max-width:760px)\").matches?15:30"), "results capped");
// helper fields never saved with the slip
assert.ok(app.includes("delete s._q;delete s._tk;"), "_q/_tk removed before save");
// matching: any part of name/size, spaces and × ignored; ZT numbers read from any job text
const slfNorm = eval(app.match(/const slfNorm=(t=>[^;]+;?[^\n]*?\);)/)[1].replace(/;$/, ""));
assert.equal(slfNorm("Csk - M6×12 · Tvs"), "cskm6x12tvs");
const slfZT = eval(app.match(/const slfZT=(t=>\{[^\n]*?\]:\[\]\})/)[1]);
assert.deepEqual(slfZT("ZT2399, ZT-2392 & zt 2380"), ["ZT2399", "ZT2392", "ZT2380"]);
console.log("storefind ok");
