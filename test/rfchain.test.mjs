// node test/rfchain.test.mjs : roughing and finishing each come in 3 processes, Programming -> VMC -> Grinding, per plate (owner 2026-12-09).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('const PPL_OPS0=[["Roughing programming","Programmer","prog",""],["VMC roughing"'), "roughing program per plate, before VMC roughing");
assert.ok(app.includes('["Rough grinding","Grinding","","Surface grinder"') && app.includes('["Finishing programming","Programmer","prog",""],["Program cross checking","Programmer","pchk",""],\n  ["VMC finishing"'), "rough grinding, then finishing program, cross check (Master sheet), then VMC finishing");
assert.ok(app.includes('"Finishing programming":"Roughing programming","VMC finishing":"Rough grinding + Program cross checking"'), "finishing program made while the plate is on roughing; VMC finishing waits for rough grinding + the checked program");
assert.ok(!/\["Programming","Programmer","prog"\]/.test(app.split("const PPL_OPS0")[0].split("const PPL_PRE0")[1]), "no mould-level Programming step");
assert.ok(app.includes('const PPL_OPAFTER0="Colour coding data release"'), "plates start after the colour coding data release");
assert.ok(!app.includes('push("Roughing programming","VMC roughing","Rough grinding")'), "owner 2026-12-16: no plate is left without roughing by default (planner removes it with ×)");
assert.ok(app.includes("String(af).split(/\\s*\\+\\s*/)") && app.includes("L.set(x.id,r||pv.get(key(c)))"), "plate operation Starts after (same plate, A + B)");
assert.ok(app.includes('{f:"after",l:"Starts after (same plate)",t:"chips"'), "Masters column");
assert.ok(app.includes("function pplMRF(W)") && app.includes('id="pplm-rf"'), "one-click upgrade of saved masters");
console.log("rfchain ok");
