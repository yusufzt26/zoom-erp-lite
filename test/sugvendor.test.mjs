// node test/sugvendor.test.mjs : Maintenance and Job work requests take an optional suggested price (l.cost) and suggested vendor (r.sugSup),
// shown to Purchase on the Pre-estimate where they fill the rate and supplier (owner, 2026-12-02)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const fns = app.slice(app.indexOf("const isJwReq="), app.indexOf("const JP_DEF="));
const ptLike = (c) => (c === "Job work / service" ? "Job work" : "Others");
const { isMntReq, rqSugOn, rqSugSup } = new Function("ptLike", `${fns};return{isMntReq,rqSugOn,rqSugSup}`)(ptLike);
assert.ok(isMntReq({ cat: "Maintenance" }) && isMntReq({ cat: "Machine maintenance spares" }));
assert.ok(!isMntReq({ cat: "Consumables" }) && !isMntReq(null));
assert.ok(rqSugOn({ cat: "Maintenance" }) && rqSugOn({ cat: "Job work / service" }) && !rqSugOn({ cat: "BOP" }));
assert.equal(rqSugSup({ cat: "Maintenance", sugSup: " SAI HYDRAULICS " }), "SAI HYDRAULICS");
assert.equal(rqSugSup({ cat: "BOP", sugSup: "X" }), "", "ignored on other types");
for (const s of [
  'id="q-sugsup" list="suppliers"',
  "Suggested price ₹ / unit",
  "if(sv&&d.sup==null){const S=supOf(sv);o.sup=S?S.name:sv;o.sugS=true}if(sr&&d.rate==null){o.rate=sr;o.sugR=true}",
  "Requester suggests: ",
  "sup:rqSugSup(r),date:today()",
  "<b>Suggested vendor:</b>",
]) assert.ok(app.includes(s), "missing " + s);
console.log("suggested vendor ok");
