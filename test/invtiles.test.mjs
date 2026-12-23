// node test/invtiles.test.mjs : Sales invoices tiles follow the plant, match the Sales register and Home (one source for To collect)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes("function billedIn(mo,ok=inPlant)") && app.includes('N.forEach(n=>{const k=ntCalc("cn",n);g-=k.grand;a-=k.ass})'), "billed = invoices less credit notes, like the register");
assert.ok(app.includes("function custDues(ok=inPlant)") && app.includes("if(tlOn())return custDuesTl(tlData().B.filter(b=>b.kind===\"cust\"&&ok(b)),o60)"), "To collect from Tally when it is on");
assert.ok(app.includes('ok=x=>inPlant(x)&&(!pl||(x.plant||"P1")===pl),B=billedIn(today().slice(0,7),ok),C=custDues(ok)'), "tiles follow header plant and page plant picker");
assert.ok(app.includes("const TL=tlOn(),{recv,old}=custDues();"), "Home uses the same To collect");
assert.ok(app.includes("{n:fmtL(custDues().recv),t:\"To collect\""), "RFQ board uses the same To collect");
assert.ok(!app.includes('t:"Billed this month",d:"Including GST"'), "old unlabelled tiles gone");
console.log("invtiles ok");
