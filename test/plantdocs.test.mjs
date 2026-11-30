// node test/plantdocs.test.mjs : printed documents carry their plant's address, and job work inward / return challans are numbered per plant
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
// the doc functions live inside zpoMain, so wrapping window[name] never worked; they must be rebound directly
assert.ok(!app.includes("const f=window[n];"), "old window[] wrapper is back: it never reached the doc functions");
for (const n of ["docRequest","docEstimate","docPO","docQuote","sdDoc","docNote","docJobCard","docQC","docSlip","docChallan","docJwOut","docCustOutTl","docCustStatement"]) {
  assert.ok(app.includes(`${n}=withDocPlant(${n},`), `${n} must print its plant's address`);
  assert.ok(new RegExp(`\\nfunction ${n}\\(`).test(app), `${n} must stay a function declaration so it can be rebound`);
}
// no plant on the document: the printing user's plant, then the plant picked at the top
assert.ok(app.includes('const docPlantOf=o=>{const p=o&&o.plant;return p&&plantBy(p)?p:userPlant()||(curPlant&&plantBy(curPlant)?curPlant:"")||null};'));
// nested documents restore the outer plant
assert.ok(app.includes("const k=DOCPLANT;DOCPLANT=docPlantOf(pick(a));try{return f.apply(this,a)}finally{DOCPLANT=k}"));
// plant series for job work
assert.ok(app.includes('jwi:{w:4,tag:"",n:"Job work inward"},jwo:{w:4,tag:"JWO/",n:"Job work challan"}'));
assert.ok(app.includes('const nextJW=(pl,fy)=>serNext("jwi",pl||defPlant(),fy);'));
assert.ok(app.includes("c.no=nextJW(c.plant,fyOf(c.date||today()));jwins.unshift(c)"), "inward number is taken on save from its plant");
assert.equal((app.match(/no:nextJWO\(c,/g) || []).length, 2, "both send-back paths number the challan in the plant series");
assert.ok(app.includes('const jwoLbl=(c,o)=>o.no?String(o.no):"JWO-"'), "old challans keep JWO-401-1");
console.log("plantdocs ok");
