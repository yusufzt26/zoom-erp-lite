// node test/settingsmenu.test.mjs : top bar personal controls live in one ⚙ Settings drop-down
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const menu = app.slice(app.indexOf('id="setMenu"'), app.indexOf("</header>") > 0 ? app.indexOf('<nav class="subnav"') : undefined);
assert.ok(app.includes('id="setBtn"') && app.includes(">Settings<small id=\"setPlant\">"), "Settings button with the plant shown");
for (const id of ["who", "plantSel", "helpBtn", "modeBtn", "btn-tg", "btn-mymail", "btn-cu-pw", "btn-cu-out", "cuName", "syncState"]) assert.ok(menu.includes(`id="${id}"`), id + " is inside Settings");
assert.ok(menu.includes("data-install"), "Install app is inside Settings");
assert.equal((app.match(/id="helpBtn"/g) || []).length, 1, "one Help button");
assert.ok(app.includes('id="syncOut"'), "not-saved warning stays visible next to Settings");
assert.ok(app.includes("if(setIsOpen()){setOpen(false);return true}"), "Back closes the Settings drop-down first");
assert.ok(app.includes("setIsOpen()||"), "an open Settings drop-down is a Back step");
assert.ok(app.includes('!e.target.closest("#setWrap,#backBtn,[data-ztback]")'), "clicking Back is not an outside click");
console.log("settingsmenu ok");
