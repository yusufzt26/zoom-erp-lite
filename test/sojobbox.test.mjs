// node test/sojobbox.test.mjs : the Job No. box on a sales order / challan / invoice (id sd-job) must not share its id with the "Job card" button,
// or clicking the box opens the Production job card page (owner 2026-12-08)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(!app.includes('id="sd-job">'), "no button with the box's id");
assert.ok(!app.includes('id==="sd-job"'), "click handler does not act on the box");
assert.ok(app.includes('id="sd-jobcard">Job card</button>') && app.includes('if(id==="sd-jobcard"){jobFor('), "Job card button has its own id");
assert.equal((app.match(/fld\("job","Project No\. \(ZT\)"/g) || []).length, 3, "box labelled Project No. (ZT) on order, challan, invoice");
console.log("sojobbox ok");
