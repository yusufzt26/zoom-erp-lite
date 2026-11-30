// node test/rightsscroll.test.mjs : ticking a right must not move the screen (the rights table keeps its scroll and the ticked box keeps focus)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const i = app.indexOf("function renderRights(){"), body = app.slice(i, app.indexOf("function rightsDraw(){", i));
assert.ok(i > 0 && body.length > 0, "renderRights wraps rightsDraw");
assert.ok(body.includes("nb.scrollTop=pos[0]"), "keeps the rights table's own scroll");
assert.ok(body.includes("focus({preventScroll:true})"), "keeps focus on the ticked box");
assert.ok(body.includes("window.scrollTo(0,y)"), "keeps the page scroll");
assert.equal((app.match(/function renderRights\(\)/g) || []).length, 1);
console.log("rightsscroll ok");
