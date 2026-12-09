// node test/fbhistory.test.mjs : Feedback & notices History tab (owner 2026-12-09): every reply and status change kept, removed notices kept
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const ess = readFileSync(new URL("../netlify/ess.mjs", import.meta.url), "utf8");
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
assert.ok(app.includes('["ntc","Notices"],["hist","History"]'), "History is the next tab");
assert.ok(app.includes("if(!Array.isArray(f.log))f.log=fbTrail(f);f.log.push("), "a save adds to the log, the old reply moves into it");
assert.ok(app.includes("n.del={by:me.name,at:new Date().toISOString()}") && !app.includes("ntcs.splice("), "a removed notice is kept, not deleted");
assert.ok(app.includes("const N=ntcs.filter(n=>!n.del&&"), "removed notices leave the Notices tab");
assert.ok(ess.includes(".filter((n) => n && !n.del && (!n.plant"), "removed notices leave the employee app");
assert.ok(ess.includes("replies: (Array.isArray(f.log)") && my.includes("f.replies&&f.replies.length"), "the phone shows every reply");
// trail logic
const src = app.slice(app.indexOf("const fbTrail="), app.indexOf("const ntcSt="));
const fbTrail = eval(src.replace(/^const fbTrail=/, "(").replace(/;\s*$/, ")"));
assert.deepEqual(fbTrail({ reply: "ok", rBy: "A", rDate: "2026-12-01" }), [{ at: "2026-12-01", by: "A", reply: "ok", old: 1 }]);
assert.deepEqual(fbTrail({}), []);
console.log("fbhistory ok");
