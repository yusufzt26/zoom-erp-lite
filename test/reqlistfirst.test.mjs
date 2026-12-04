// node test/reqlistfirst.test.mjs : Purchase requests opens on the list; the request form shows only after "New request" (or opening a request), and closes with Close
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('<div class="panel stack" id="reqForm" hidden>'), "request form starts hidden");
const list = app.indexOf('<h2 class="sec">All requests</h2>');
const nb = app.indexOf('id="btn-req-new"');
assert.ok(list > 0 && nb > list && nb - list < 1200, "New request button sits on the All requests header");
assert.ok(app.includes('id="btn-req-close"'), "form has a Close button");
const rr = app.slice(app.indexOf("function renderReq(){"), app.indexOf("function renderReq(){") + 1500);
assert.ok(!rr.includes("cur=blankReq()"), "renderReq no longer opens a blank request by itself");
assert.ok(!rr.includes("cur=vis[0]"), "renderReq no longer opens the first request by itself");
assert.ok(app.includes('if(nw==="req"){if(has("req.create"))$("#btn-req-new").click();return}'), "Home quick action New request opens the form");
console.log("reqlistfirst ok");
