// node test/backnav.test.mjs : Back button on every page and window (ERP and MY ZT), phone/browser Back goes one step back, unsaved typing asks first
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
// ERP
assert.ok(app.includes('id="backBtn"'), "header Back button");
assert.ok(app.includes("if(!can(v))v=landing();navNote(v);") && app.includes("function show(v){hdrPad();"), "show() remembers the last page");
assert.ok(app.includes('function show(v){hdrPad();if(v==="rates"){costTab="last";v="rmast"}'), "old Rate list links open Rates & costing > Last price paid");
assert.ok(/renderMnav\(\);navSync\(\);window\.scrollTo\(0,0\)\}/.test(app), "show() keeps the history guard");
assert.ok(app.includes("set(k,v){dropIdx(k);NAV.dirty=false;"), "any save clears the not-saved flag");
assert.ok(!app.includes("ztMenu"), "phone menu no longer has its own history entry");
assert.equal((app.match(/addEventListener\("popstate"/g) || []).length, 1, "one popstate handler");
for (const f of ["navBack", "navSync", "navCloseEl", "navLeaveOk", "navMback"]) assert.ok(app.includes("function " + f + "("), f);
assert.ok(app.includes('data-ztback title="Back (closes Help)"'), "Help window has Back");
assert.ok(app.includes("if(!navLeaveOk())return;setMenu(false);"), "menu asks before leaving unsaved typing");
for (const k of ["gtab", "fintab", "gsttab", "mntab", "tltab", "lvt"]) assert.ok(app.includes('"' + k + '"'), "tab group " + k + " is a Back step");
assert.ok(app.includes('NAV_PICKS=["mast-pick"]'), "Masters list picker is a Back step");
assert.ok(app.includes("function navPanelBtn("), "boxes with their own Cancel close on Back");
assert.ok(app.includes('NAV_FORMS=["#reqForm",'), "purchase request form closes on Back");
// MY ZT
assert.ok(my.includes('id="hBack"'), "MY ZT header Back");
assert.ok(my.includes("if(t!==tab){if(!NAV.back){NAV.stack.push(tab)"), "MY ZT remembers the last screen");
assert.equal((my.match(/addEventListener\("popstate"/g) || []).length, 1);
assert.ok(my.includes("function navBack(") && my.includes("navLeaveOk()))show(b.dataset.t)"), "MY ZT tabs ask before losing typing");
console.log("backnav ok");
