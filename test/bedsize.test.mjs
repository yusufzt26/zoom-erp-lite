// node test/bedsize.test.mjs : machine bed size vs plate size in ⚙ Auto machines (owner 2026-12-09 "for bigger grinding machine, less than
// 300 mm length job should not be planned auto, erp should recommend by comparing bed size and job size ... editable for planner to change").
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('const PPL_BIG0=["SG/01","SG/02","SG/03"]'), "default big grinders");
assert.ok(app.includes('bigMin:s.bigMin!=null&&s.bigMin!==""?+s.bigMin:300'), "300 mm default, Masters setting");
assert.ok(app.includes("const BG=pplBigSet(T),small=!!z&&T.bigMin>0&&z.L<T.bigMin;"), "small plate = shorter than the cut-off");
assert.ok(app.includes("const C2=small?C.filter(c=>!c.big):C,onlyBig=small&&!C2.length;if(!onlyBig)C=C2;"), "big machines left out for small plates unless only they fit");
assert.ok(app.includes("near=c=>!z||!c.a||!isFinite(amin)||c.a<=amin*2"), "beds close to the smallest that fits come first");
assert.ok(app.includes('data-mc="bigMin"') && app.includes('data-mc="big"'), "Masters > Calendar & rules boxes");
assert.ok(app.includes('["Big machines: only jobs from (mm length)",C.bigMin],["Big machines",C.big||""]'), "Excel out");
assert.ok(app.includes("jobs under ${T.bigMin} mm go on a smaller machine"), "Data check flags a hand-picked big machine");
console.log("bedsize ok");
