// node test/camprog.test.mjs : programming steps go to CAM people only (owner 2026-12-09 "programming activity should be allotted to people in
// CAM only"; "it is taking random name of some one" = "Vishwash" in the Programming team, not in the Employee master, always least busy).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes('const pplCamDept=d=>/\\bcam\\b/i.test(String(d||""))'), "CAM = department CAM / CAM In Charge");
assert.ok(app.includes('const PPL_CAM_S1=["prog"]') && app.includes('const pplProgStep=s=>!!s&&/program/i.test(String(s.op||""))'), "programming roles and steps");
assert.ok(app.includes("if(cam){team=team.filter(n=>pplCamOk(n,pl,EB));if(!team.length)team=pplCamPeople(pl)}"), "Stage 1 suggestion: CAM people only");
assert.ok(app.includes("if(pplProgStep(s)){L=(L||[]).filter(n=>pplCamOk(n,pl,EB));if(!L.length)L=pplCamPeople(pl)}"), "step people: CAM only for programming");
assert.ok(app.includes('function pplS1Names(k,pl){if(PPL_CAM_S1.includes(k)){const L=pplCamPeople(pl)') && app.includes('function pplWhoNames(s,pl){if(pplProgStep(s)){const L=pplCamPeople(pl)'), "pick lists show CAM people");
assert.ok(app.includes('if(v&&(f==="pgm"||f==="who"&&pplProgStep(s))&&!pplCamOk(v,p.plant)){toast('), "HOD board refuses a non-CAM programmer");
assert.ok(app.includes("L=P&&!pplCamOk(to,pl)?L0.filter(x=>!pplProgStep(x.s)):L0"), "Reassign person keeps programming with CAM");
assert.ok(app.includes("not in CAM, programming is for CAM people only"), "data check flags it");
assert.ok(app.includes('"Not in CAM: programming is for CAM people only"'), "Masters teams flag non-CAM names");
assert.ok(!/prog:\[[^\]]*Vishwash/.test(app), "default Programming team has no unknown name");
console.log("camprog ok");
