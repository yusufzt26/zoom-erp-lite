// node test/leftmenu.test.mjs : left menu folds into section headings when it does not fit on one screen
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes("function mnavFit()"), "menu measures whether it fits");
assert.ok(app.includes('mn.classList.toggle("mcol",mn.scrollHeight>box.clientHeight'), "headings only when taller than the sidebar / phone menu");
assert.ok(app.includes('const MNAV_K="zt-mnav-open"'), "open section is remembered");
assert.ok(app.includes("if(cur!==renderMnav.cur){renderMnav.cur=cur;if(curG)mnavOpen(curG)}"), "section of the page shown opens by itself");
assert.ok(app.includes("sum+=n;") && app.includes("a+(bd?parseInt(bd.textContent,10)||0:0)"), "closed heading adds up its red counts");
assert.ok(app.includes(".mnav.mcol .mg:not(.on) .mgi{display:none}"), "closed sections hide their items");
assert.ok(app.includes("if(!navLeaveOk())return;setMenu(false);"), "items still ask before leaving unsaved typing");
console.log("leftmenu ok");
// 2026-12-10: PC sidebar 30% narrower (236px -> 165px); long labels wrap onto two lines, never cut off
assert.ok(app.includes(":root{--sbw:165px}"), "sidebar is 165px wide on PC");
assert.ok(/\.mnav button\{[^}]*overflow-wrap:break-word/.test(app), "menu labels wrap instead of being cut");
// 2026-12-10: PC button to hide / show the left menu, remembered in this browser
assert.ok(app.includes('id="sbTog"') && app.includes('const SBOFF_K="zt-sb-off"'), "hide / show button, remembered");
assert.ok(app.includes("body.has-sb.sb-off:not(.gated){padding-left:0}") && app.includes("body.has-sb.sb-off .mnav{display:none}"), "hidden menu gives the page the full width");
assert.ok(app.includes("body.has-sb header .inner,body.has-sb .wrap{max-width:none}"), "pages use the full screen width beside the menu");
