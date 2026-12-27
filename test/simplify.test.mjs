// node test/simplify.test.mjs : the 2026-12-05 "simplify the ERP" items (Make PO, one Purchase orders page, To approve, Home quick buttons,
// month-end salary steps, Copy as new, one search box)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const help = readFileSync(new URL("../public/help.js", import.meta.url), "utf8");
const has = (s, m) => assert.ok(app.includes(s), m);
// 1. Pre-estimate is called Make PO on screen; Make PO now on an approved request
has('["buy","🧾","Make PO"]', "menu says Make PO");
has('<h2 class="sec">Make PO</h2>', "page heading says Make PO");
assert.ok(!/>Pre-estimate</.test(app), "no button or heading says Pre-estimate");
has('id="btn-q-ponow"', "Make PO now button on the request");
has("function poNow(r)", "Make PO now code");
has("if(miss){openBuy(r);", "lines without supplier or rate open Make PO instead");
has("buyPvReq=r;buyPreview(buyBuild(ready),ready)", "ready lines go straight to the PO preview");
// 2. one Purchase orders entry; tabs on the list and approvals
has('["saved","🛒","Purchase orders"]', "one Purchase orders menu entry");
assert.ok(!app.includes('["appr","✅","PO approvals"]') && !app.includes('["saved","📋","PO list"]'), "PO approvals and PO list are not separate menu entries");
has('const MNAV_ALT={saved:["appr","po"]}', "the entry stands for the list, approvals and form");
has('id="poStrip-saved"', "tabs on the PO list");
has('id="poStrip-appr"', "tabs on approvals");
has("poQFok(s)&&lfOk(", "PO list filters by the picked tab");
// 4. To approve
has('MNAV[0][1].push(["todo","✅","To approve"])', "To approve in the menu under Home");
has("function todoItems()", "one list of approvals");
for (const k of ['k:"req"', 'k:"po"', 'leave:"lv",short:"sl",gate:"gp",ot:"ot"', 'k:"ot"', 'k:"adv"', 'k:"pcr"', 'k:"mnt"', 'k:"kz"', 'k:"qc"']) has(k, "To approve includes " + k);
has("cnt.todo=todoItems().length", "red count on To approve");
// 6. Home quick buttons for HR, QC and Maintenance
has('["mnt","🛠️","Report breakdown","Machine stopped or a problem","mr"]', "Report breakdown quick button");
has('["att","🕘","Today\'s attendance"', "attendance quick button");
has(".slice(0,10);", "up to 10 quick buttons");
// 7. month-end steps
has('<div id="salSteps"></div>', "month-end steps box on Salary");
has("function renderSalSteps(R,by)", "steps code");
has("Do this next", "next step marked");
// 8. Copy as new
// owner 2026-12-25: no Copy as new anywhere (PO, tax invoice, sales order, purchase request)
for (const k of ["data-pocopy", "data-rcopy", "data-sdcopy", "function poCopy(", "function reqCopy(", "function sdCopy(", "Copy as new"]) assert.ok(!app.includes(k), "removed: " + k);
assert.ok(!help.includes('id: "copy-doc"'), "copy help answer removed");
// 9. search box
has('id="gsQ"', "search box in the header");
has("function gfFind(q)", "search code");
has('(e.ctrlKey||e.metaKey)&&(e.key==="k"||e.key==="K")', "Ctrl+K opens search");
assert.equal((app.match(/function gsPick\(/g) || []).length, 1, "Google Sheet gsPick is not overwritten");
// help answers follow the new names
for (const id of ['id: "to-approve"', 'id: "search-all"', 'id: "salary-month-end"']) assert.ok(help.includes(id), id);
assert.ok(!/Open Pre-estimate|Open PO approvals|Open PO list/.test(help), "help buttons use the new names");
// Home "What do you want to enter today?" box removed (owner 2026-12-07: not required)
assert.ok(!app.includes('id="homeEnt"') && !app.includes("function entOpen(") && !app.includes("renderEnt") && !app.includes("What do you want to enter"), "Home enter box removed");
assert.ok(help.includes('id: "enter-today"') && !help.includes("What do you want to enter today") && !help.includes("Pin more"), "help enter-today points to Home tiles");
console.log("simplify ok");
