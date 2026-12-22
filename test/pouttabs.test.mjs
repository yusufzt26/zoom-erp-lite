// node test/pouttabs.test.mjs : HR > Payout shows one tab per plant and draws only the open plant's card
// (owner 2026-12-21: "make this page with 2 tabs for 2 plants, to reduce scrolling")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const i = src.indexOf("function renderPout("), body = src.slice(i, src.indexOf("\nfunction poutPut(", i));
assert.match(body, /class="htabs" id="poutTabs" role="tablist"/, "plant tab strip");
assert.match(body, /data-potab="\$\{pl\}"/, "a tab per plant");
assert.match(body, /\$\{poutCard\(poutTab,m\)\}/, "only the open plant's card is drawn");
assert.doesNotMatch(body, /PL\.map\(pl=>poutCard/, "cards of all plants are not drawn");
console.log("ok pouttabs");
// owner 2026-12-22 "add search option to this list": search box filters the Each person rows in place
assert.match(src, /data-poq="\$\{pl\}"/, "search box on the Each person list");
assert.match(body, /\[data-poq\]"\)\.forEach\(el=>el\.oninput=/, "typing filters the rows");
console.log("ok poutsearch");
