// node test/vmcorder.test.mjs : VMC HOD orders jobs in a shift in Machine load (owner 2027-01-01 "JOB NOT ABLE TO SHIFT UP AND DOWN, ON SAME DAY AND
// SAME SHIFT, BY DRAG AND DROP, AND ADD UP AND DOWN ARROW" ... "WITH NO REASON WINDOW" ... "CONTROL Z SHOULD DO UNDO" ... "ONLY FOR VMC HOD")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
// only the VMC HOD gets arrows, moves without the window, and Undo
assert.ok(app.includes("const pplVHo=()=>!!me&&pplVmcHodMe();"));
assert.ok(app.includes("const pplUdB=(j,d)=>pplVHo()&&"));
assert.equal((app.match(/\$\{pplDgB\(j,d\)\}\$\{pplUdB\(j,d\)\}/g) || []).length, 3, "▲▼ on Week detailed, Week compact and Day chips");
assert.ok(app.includes('if(pplVHo()&&m===J.fm&&!J.k.startsWith("§JW|")){'), "VMC HOD drop on the same machine: no Move window");
assert.ok(app.includes("function pmuMark(lbl,P){if(!pmuOn())return;"));
// the planner (and Admin) also get Undo / Ctrl+Z of their own saved moves (owner 2027-01-01 "FOR PLANNER, CONTROL Z NOT WORKING FOR UNDO")
assert.ok(app.includes("const pmuOn=()=>pplVHo()||pplEd();"));
assert.ok(app.includes("if(U.A&&pmuHand(cur)!==pmuHand(v)&&(!a||pmuHand(cur)!==pmuHand(a))){if(mv)skip++;return}"), "a step changed by someone else since is left");
assert.ok(/e\.preventDefault\(\);pmuUndo\(\)\}\);/.test(app), "Ctrl+Z undoes the last move");
// a new order holds every job of that shift (so the queue keeps the order) and saves through one function
assert.ok(app.includes("if(!s.fixd||s.fixd.d!==d){s.fixd={d,by:me.name,at};c=1}"));
assert.ok(app.includes("if(s.ord!==n*10){s.ord=n*10;c=1}"));
// the move of a job (HOD board / Move window) also keeps an undo picture for Plant 2
assert.ok(app.includes("else pmuMark(`${p.id} ${pplStepName(s)} moved"));
console.log("vmcorder ok");
