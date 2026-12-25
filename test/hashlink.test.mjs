import test from "node:test";import assert from "node:assert";import {readFileSync} from "node:fs";
const A=readFileSync(new URL("../app.html",import.meta.url),"utf8");
/* owner 2026-12-25: blue ZT number on the HOD board did nothing; href="#" added a Back-history step and the Back guard closed the plan window at once */
test("href=# links never change the address (Back guard would close the window they open)",()=>{
  assert.match(A,/closest\('a\[href="#"\]'\);if\(a\)e\.preventDefault\(\)\},true\)/);
});
