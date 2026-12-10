// Light grid lines in list tables (owner 2026-12-10, Sales register): faint 1px column + row lines, light and dark theme,
// not on printed documents, phone card lists or tables you type into.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const css = app.slice(0, app.indexOf("</style>"));
assert.ok(css.includes(':root{--grid:#e3e8eb}html[data-theme="dark"]{--grid:#323d46}'), "one faint grid colour per theme");
assert.ok(/:is\(table\.mt,table\.est,table\.da,table\.fin\):not\(\.lt,\.danm,\.att,\.pplgridt,\.pplcal,\.maclist,\.paper \*\)/.test(css), "column lines on read-only lists, not printed docs or custom grids");
assert.ok(css.includes("#poTot,tbody textarea))>:is(thead,tbody,tfoot)>tr>:is(th,td)+:is(th,td){border-left:1px solid var(--grid)}"), "document line grids left out");
assert.ok(/@media \(min-width:641px\)\{table\.lt:not\(\.paper \*\)/.test(css), "table.lt column lines on PC only (phone shows cards)");
assert.ok(css.includes('.listrow:not([style*="display"])>*+*::after,.listrow:not([style*="display"])>:not(:last-child)::before{content:"";position:absolute;left:-6px'), "box-style lists get column lines on PC");
assert.ok(!css.includes("tbody select,tbody textarea))>"), "lists with a drop-down or box per row are no longer left out");
