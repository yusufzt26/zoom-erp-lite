// node test/advguar.test.mjs : salary advance guarantor is always visible (HR column + HR entry, MY ZT box, guarantor's own MY ZT card)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
const ess = readFileSync(new URL("../netlify/ess.mjs", import.meta.url), "utf8");
const { guarFor } = await import("../netlify/ess.mjs");
// HR > Advances: own Guarantor column, red when above eligibility and none given; HR entry has a guarantor picker, a must above eligibility
assert.ok(app.includes("<th>🤝 Guarantor</th>") && app.includes("<td>${advGcell(a)}</td>") && app.includes("Needed, none given"));
assert.ok(app.includes('id="af-g"') && app.includes('if(afNeed()&&!g){toast("Above eligibility: pick the guarantor");return}') && app.includes("gEid:g.id,gName:g.name"));
assert.ok(app.includes("Advance up to ${inr0(advLimOf(e.id))}"), "salary list shows the eligibility");
// MY ZT: box always shown (not hidden), any amount may carry a guarantor, a must above eligibility
assert.ok(my.includes('<div id="av-gbox"><label for="av-g">') && !my.includes('id="av-gbox" hidden'));
assert.ok(my.includes('g:$("#av-g").value||""') && my.includes("guarCard()"));
assert.ok(ess.includes("return json({ need: o.need, cap: o.cap, msg: o.cap ? ADV_CAP_MSG : \"\", list: await guars() });") && ess.includes("if (over && !g) return json"));
// guarantor sees who, how much, status; never the reason
const g = guarFor({ no: 14, name: "Ramesh Patil", emp: "ZT-014", amt: 30000, months: 6, status: "Pending", reason: "private" });
assert.equal(g.name, "Ramesh Patil"); assert.equal(g.reason, undefined);
assert.equal(guarFor({ no: 1, status: "Rejected" }), null);
console.log("advguar ok");
