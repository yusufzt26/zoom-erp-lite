// HR > Payout sales target has its own Set target button + Enter and saves alone (owner 2027-01-01 "not able allot target")
import test from "node:test";import assert from "node:assert";import {readFileSync} from "node:fs";
const s=readFileSync(new URL("../app.html",import.meta.url),"utf8");
test("target box has its own button and Enter saves it",()=>{
  assert.match(s,/data-potgt="\$\{pl\}">Set target<\/button>/);
  assert.match(s,/\[id\^=po-tgt-\]"\)\.forEach\(el=>el\.onkeydown=e=>\{if\(e\.key==="Enter"\)/);
  assert.match(s,/function poutSaveTgt\(pl\)\{/);
});
test("the month on screen can get a target too",()=>{assert.match(s,/new Set\(\[cur,nx,tgm,m\]\)/)});
