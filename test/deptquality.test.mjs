// Department quality on dashboards (owner 2026-12-20): rework, rejection, CAPA and RCA of each department
import test from "node:test";import assert from "node:assert";import {readFileSync} from "node:fs";
const s=readFileSync(new URL("../app.html",import.meta.url),"utf8");
test("department quality on My dashboard and Company dashboard",()=>{
  assert.match(s,/function qdData\(MS\)\{const t=today\(\),ck=\[DGEN,curPlant/,"worked out once per save / period / plant");
  assert.match(s,/capa\.forEach\(c=>\{if\(!capaInPl\(c\)\)return;/,"CAPA counts use capaInPl");
  assert.match(s,/\{const Q=qdSec\(MS,u,go\);if\(Q\)S\(Q\.title,Q\.T,Q\.ch\)\}/,"My dashboard section for the person's department");
  assert.match(s,/ch\.push\(qdTable\(MS\)\);/,"Company dashboard table by department");
  assert.match(s,/qdData\(MS\)\.filter\(o=>pplDeptIs\(o\.dept,dep\)\)/,"same department under other spellings");
});
