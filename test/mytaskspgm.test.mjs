// node test/mytaskspgm.test.mjs : programmers' My tasks (owner 2026-12-23 "Programmers are not able to see my task", "task reallotted to them by hod also should be displayed in my task")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
// login BINAYBALA = "Binay Bala" on the steps: the name without spaces counts
assert.ok(app.includes('const pplK0=s=>key(s).replace(/ /g,"");'));
assert.ok(app.includes("const pplMine=s=>!!me&&!!s.who&&pplMeIs(s.who);"));
assert.ok(app.includes("||pplK0(n)===pplK0(me.name));"));
// programs given on a VMC job (HOD board s.pgm, else Stage 1 programmer) show as "Program for ..." cards, closed by Program ready (s.prog)
assert.ok(app.includes("const g=pplPgmTask(p,s,T,PG);if(g&&(pplMeIs(g.who)"));
assert.ok(app.includes("function pplPgmTask(p,s,T,PG){") && app.includes("if(pplProgFor(p,s,PG))return null;"));
assert.ok(app.includes("data-pplpgr=") && app.includes("function pplPgmReady(pid,sid){"));
assert.ok(app.includes("s.prog={at:new Date().toISOString(),by:me.name,hrs:\"\"};pplLog(p,`Program ready: ${pplStepName(s)} (My tasks)`)"));
console.log("ok mytaskspgm");
