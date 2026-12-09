// node test/loginscompact.test.mjs : Users & rights > Logins & alerts is one compact people table (owner 2026-12-09 "need lot of scrolling")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => { const i = app.indexOf(a); assert.ok(i > 0, a); return app.slice(i, app.indexOf(b, i)); };
const lg = cut("function renderLogins(){", "async function loginAction(");
assert.ok(lg.includes('id="lgTable"') && lg.includes('id="lg-q"') && lg.includes('id="lg-f"'), "people table with find + filter");
assert.ok(!lg.includes('class="listrow"'), "no tall stacked login rows any more");
assert.ok(lg.includes("<th>Pop-ups</th>") && lg.includes("<th>Telegram</th>"), "pop-ups and Telegram shown as columns");
const push = cut("async function renderPush(){", "$(\"#pushPanel\").addEventListener"), tg = cut("async function renderTg(){", "$(\"#tgPanel\").addEventListener"), cl = cut("async function renderClaude(){", "$(\"#claudePanel\").addEventListener");
assert.ok(!push.includes("<th>Pop-ups</th>"), "pop-ups panel has no second people table");
assert.ok(!tg.includes("<th>Telegram</th>"), "Telegram panel has no second people table");
for (const [n, b] of [["push", push], ["tg", tg], ["claude", cl]]) assert.ok(b.includes(`lgFold("${n}"`), n + " details folded");
assert.ok(push.includes("renderLogins()") && tg.includes("renderLogins()"), "columns fill in once pop-up / Telegram data loads");
assert.ok(/\["\[data-loff\]"/.test(app), "Disable asks first (ZDEL)");
assert.ok(app.includes('e.target.closest("button");if(!bt)return;const i=bt.dataset.lpw'), "button click works when the inner span is clicked");
console.log("loginscompact ok");
