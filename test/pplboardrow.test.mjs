// Planning board list: one line a row (owner 2026-12-13, rows wrapped to 2-3 lines)
import {test} from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const s=readFileSync(new URL("../app.html",import.meta.url),"utf8");
test("board table is one line a row",()=>{
  assert.match(s,/<table class="mt pplbt">/);
  assert.match(s,/table\.pplbt td\{white-space:nowrap/);
  assert.match(s,/table\.pplbt \.pplel\{max-width:\d+px;overflow:hidden;text-overflow:ellipsis/);
});
test("project and next step cut with full text on hover; +N as a chip",()=>{
  assert.match(s,/<div class="pplel" title="\$\{esc\(nm\)\}">/);
  assert.match(s,/class="pplel pplnx" title=/);
  assert.match(s,/<span class="pplplus">\+\$\{n\}<\/span>/);
  assert.doesNotMatch(s,/\(\+\$\{n\}\)/);
});
test("newest 200 (100 on a phone) then Show all",()=>{
  assert.match(s,/L\.slice\(0,limN\("pplb",200\)\)\.map\(row\)/);
  assert.match(s,/limMore\("pplb",L\.length,200,renderPpl\)/);
});
