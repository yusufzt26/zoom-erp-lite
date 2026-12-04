// node test/cashopen.test.mjs : cash book entries can be Open or Closed (owner 2026-12-04)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cashOpen = eval(app.match(/const cashOpen=(c=>[^;]+);/)[1]);
assert.ok(cashOpen({ st: "Open" }) && !cashOpen({ st: "Closed" }) && !cashOpen({}), "old entries without a status count as closed");
assert.ok(app.includes('cashF={type:t,date:today(),plant:defPlant(),st:"Open"}'), "a new entry starts Open");
assert.ok(app.includes('id="cash-st"') && app.includes('<option value="Open">Open only</option>'), "Open / Closed filter");
assert.ok(app.includes('id="cf-st"'), "status on the entry form");
assert.ok(app.includes('if(cl&&has("hr.edit"))') && app.includes('st:"Closed",clBy:'), "close with hr.edit, records who and when");
assert.ok(app.includes('if(ro&&isRole("Admin"))'), "only the Admin reopens");
assert.ok(app.includes('const cashLocked=c=>!cashOpen(c)&&!isRole("Admin");') && app.includes("if(c&&!cashLocked(c))"), "closed entries locked for non-Admin");
assert.ok(app.includes('kpi("Open entries"') && app.includes('"Open entries","Not settled yet"'), "open count on the cash book and the HR dashboard");
console.log("cashopen ok");
