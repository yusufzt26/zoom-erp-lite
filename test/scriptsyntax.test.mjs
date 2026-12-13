// Every inline <script> in the built pages must parse (batch deploy 2026-12-13: two PRs each added `let pplGF`, the whole ERP stopped loading).
import assert from "node:assert";import fs from "node:fs";import vm from "node:vm";
for(const f of ["public/index.html","public/my.html"]){const s=fs.readFileSync(new URL("../"+f,import.meta.url),"utf8");
  [...s.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*type="(?:module|application\/json|application\/ld\+json)")[^>]*>([\s\S]*?)<\/script>/g)].forEach((m,i)=>{
    assert.doesNotThrow(()=>new vm.Script(m[1],{filename:`${f}#script${i}`}),`${f} script ${i} has a syntax error`)})}
console.log("scripts parse ok");
