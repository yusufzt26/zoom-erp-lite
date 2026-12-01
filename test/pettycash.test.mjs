// node test/pettycash.test.mjs : petty cash requests (HR raises, Director/Admin approve, Accounts give cash and close into the cash book), advances paid by Accounts, MY ZT status steps
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const api = readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8");
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
const { acctIn } = await import("../netlify/ess.mjs");
// synced, numbered, only the Admin deletes
assert.ok(app.includes("pcr:{id:x=>String(x.no),newest:1,renum:1}") && app.includes("pcr:()=>pcrNext()"));
assert.ok(/const COLLS = new Set\(\[[^\]]*"pcr"/.test(api) && /const HR_NODEL = new Set\(\[[^\]]*"pcr"/.test(api));
// panels on HR > Cash book and on Accounts; forms not wiped by the background refresh
assert.ok(app.includes('id="pcrPanel"') && app.includes('id="pcrAcctPanel"') && app.includes('"#pcrForm","#pcrAcctForm"'));
// who does what
assert.ok(app.includes('const pcrBoss=()=>isRole("Admin","Director");'));
assert.ok(app.includes('const pcrAcc=x=>!!me&&(isRole("Admin")||hasIn("acct.create",x.plant)||hasIn("acct.edit",x.plant));'));
assert.ok(app.includes('nb.hidden=!has("hr.create")'), "HR raises with the cash book Create right");
// closing puts the cash into the cash book once, linked to the request
assert.ok(app.includes('head:"Petty cash from accounts"') && app.includes("pcr:x.no};") && app.includes('cash.push(c);saveCash();Object.assign(x,{status:"Closed"'));
// home cards and dashboard
assert.ok(app.includes('"Petty cash to approve","HR\'s petty cash requests waiting for you","hr",true') && app.includes('"Petty cash to give HR","Approved: give the cash and close","acct",true'));
// advances: HOD and HR, then Admin or Director, then Accounts pay and close
assert.ok(app.includes('if(!a.hrOk&&(ad||hasIn("adv.edit",a.plant)))r.push("HR")') && app.includes('if((!a.hod||a.hodOk)&&a.hrOk&&a.admOk)a.status="Approved"'));
assert.ok(app.includes('const advToPay=()=>advs.filter(a=>a.status==="Approved"&&advAcc(a)&&inPlant(a));'));
assert.ok(api.includes('acctIn(u, (ex.data && ex.data.plant) || "P1")'), "server lets Accounts mark an approved advance paid");
assert.ok(acctIn({ name: "K", role: "Accounts" }, "P1") && !acctIn({ name: "S", role: "Staff" }, "P1") && acctIn({ name: "X", role: "Staff", rights: ["v2", "acct.edit"] }, "P1"));
assert.ok(!acctIn({ name: "K", role: "Accounts", plant: "P1", plants: "own" }, "P2"), "Accounts of their own plant only");
// MY ZT: every request shows its steps
for (const f of ["lvTrail(a)", "advTrail(a,left)", "mrTrail(r)", "kzTrail(k)"]) assert.ok(my.includes(f), f);
assert.ok(my.includes("${steps(c)}"), "CAPA: the My RCA card (PR #211) shows its own 5-step bar");
console.log("pettycash ok");
