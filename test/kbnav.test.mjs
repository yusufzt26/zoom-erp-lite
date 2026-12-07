// node test/kbnav.test.mjs : every dropdown and suggestion list takes Arrow, Page Up/Down and Enter (owner 2026-12-07)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const src = app.match(/function kbNav\([\s\S]*?\n\/\* how many/)[0].replace(/\n\/\* how many$/, "");
const kbNav = new Function(src + ";return kbNav")();
assert.equal(kbNav("ArrowDown", -1, 5, 3), 0);
assert.equal(kbNav("ArrowDown", 4, 5, 3), 0, "wraps");
assert.equal(kbNav("ArrowUp", 0, 5, 3), 4, "wraps up");
assert.equal(kbNav("PageDown", -1, 20, 6), 5);
assert.equal(kbNav("PageDown", 5, 20, 6), 11);
assert.equal(kbNav("PageDown", 18, 20, 6), 19, "stops at last");
assert.equal(kbNav("PageUp", 3, 20, 6), 0, "stops at first");
assert.equal(kbNav("PageDown", 0, 5, 6, i => i !== 4), 3, "skips disabled at the end");
assert.equal(kbNav("ArrowDown", 0, 4, 3, i => i !== 1), 2, "skips disabled");
assert.equal(kbNav("End", 0, 4, 3), 3);
assert.equal(kbNav("Tab", 0, 4, 3), null);
assert.equal(kbNav("ArrowDown", 0, 0, 3), null);
// wired into each list: pick boxes, suggestion lists, action menus, home Enter box, top search
assert.ok(app.includes("if(KB_KEYS.includes(k)){e.preventDefault();e.stopPropagation();if(cbL.hidden"), "pick boxes");
assert.ok(app.includes("if(KB_KEYS.includes(e.key)){const t=kbNav(e.key,AC.i,n,"), "suggestion lists");
assert.ok(app.includes("kbNav(e.key,i,B.length,kbPer(amOpen"), "action menus");
assert.ok(app.includes("kbNav(e.key,entSel,"), "home enter box");
assert.ok(app.includes("kbNav(e.key,gfI,"), "top search");
console.log("keyboard dropdowns ok");
