// node test/projects.test.mjs : Projects page (owner 2026-12-07): one list of ZT numbers joined to sales orders, Part A / Part B rights, new / repeat window, sheet import
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('views.push("pj")') && app.includes('<section id="view-pj"') && app.includes('<button id="tab-pj" data-view="pj">'), "Projects page is registered");
assert.ok(app.includes('["Sales","pja","Project list – Part A","vced"],["Sales","pjb","Project list – Part B","vce"]'), "Part A and Part B rights rows next to each other");
assert.ok(/function pjState\(v,A\)\{const cd=A\?v\.pa\.cdue:""/.test(app), "customer dispatch date only counts for Part A viewers");
assert.ok(!/sum=\[[^\]]*cdue/.test(app), "production summary leaves out customer dispatch date");
assert.ok(app.includes('const can=v=>v==="home"||(v==="pj"?pjSee():false)'), "page opens for Part A or Part B viewers");
assert.ok(app.includes('function pjSee(){'), "pjSee is hoisted (can() may run before the block)");
assert.ok(/function zNext\(\)\{[^]*?M\.projects[^]*?jobs[^]*?sorders[^]*?gsData/.test(app), "next ZT counts Masters > Projects, job cards, sales orders and the sheet");
assert.ok(app.includes('renum:j=>!!(j&&j.zNew)') && app.includes("jobs:()=>zNext()"), "two people making a project at once get different ZT numbers");
assert.ok(app.includes("function pjFillSO(j,s)"), "picking the sales order fills Part A");
assert.ok(app.includes('id="pn-rep"') && app.includes("Repeat an old project"), "repeat is a small link in the new project window");
assert.ok(app.includes("if(was){if(aRO){j.pa=was.pa;j.cust=was.cust;j.so=was.so}if(bRO){j.pb=was.pb;j.ops=was.ops;j.status=was.status}}"), "each part is saved only with its own right");
assert.ok(app.includes("function gsTabs(R){return (R||gsRecs())") && app.includes("function gsPick(T,all)"), "the Excel import reads tabs like the live sheet link");
assert.ok(app.includes("try{pjSheetAuto()}catch(e)"), "during the overlap new sheet moulds come in");
// Production users do not see prices in the list
assert.ok(/const cols=\[\["Project No\.","no"\],\["Customer · project"\],\.\.\.\(A\?\[\["Sales order"\],\["Value ₹","num"\]\]:\[\]\)/.test(app), "value and SO columns only with Part A");
console.log("projects ok");
