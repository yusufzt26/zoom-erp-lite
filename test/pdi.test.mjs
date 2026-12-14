// PDI report (owner 2026-12-14): compulsory QC step in every plan; Dispatched step and new sales challan wait until it is sent to the customer
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const one = a => { const i = app.indexOf(a); assert.ok(i > 0, "missing " + a); return app.slice(i, app.indexOf("\n", i)) };

// the masters list always gets the step back, just before Ready for dispatch
{ const L = one("const PPL_PDI="), M = one("const pplPostPdi=");
  const f = new Function(L + "\n" + M + "\nreturn{pplPostPdi,pplIsPdi,pplPdiOp}")();
  const base = [["Pre assembly", "Tool Room", "tre"], ["Ready for dispatch", "Tool Room", "tre"], ["Dispatched", "Stores", ""]];
  assert.deepEqual(f.pplPostPdi(base).map(a => a[0]), ["Pre assembly", "PDI report to customer", "Ready for dispatch", "Dispatched"]);
  const again = f.pplPostPdi(f.pplPostPdi(base)); assert.equal(again.filter(a => f.pplPdiOp(a[0])).length, 1, "added once");
  assert.ok(f.pplPdiOp("Pre-dispatch inspection") && f.pplIsPdi({ g: "post", op: "PDI report to customer" }) && !f.pplIsPdi({ g: "op", op: "PDI report to customer" })) }
assert.ok(app.includes("post:pplPostPdi(pplPostOcc(s))"), "saved masters get the step");
assert.ok(app.includes("function pplPut(p,o){try{pplPdiAdd(p)}"), "every saved plan gets the step");
assert.ok(app.includes('if(pplIsPdi(s)){toast("The PDI report step is compulsory in every plan");return}'), "not removable from a plan");
assert.ok(app.includes('k==="post"&&pplPdiOp(r.op)?`<td title="Compulsory'), "not removable from Masters");
// every Done tick path goes through the gate
for (const a of ['else if(act==="done"){if(!pplDoneGate(p,s))return;', 'if(pm.dataset.pwm==="done"){if(!pplDoneGate(p,s))return;', 'else if(a==="done"){if(!pplDoneGate(p,s)){d.remove();return}',
  '(pplIsPdi(s)||pplIsDsp(s))&&!pplDoneGate(p,s))return;', 'if(v&&!y.done&&pplIsDsp(y)&&!pdiOk(L))'])
  assert.ok(app.includes(a), "gate missing: " + a);
// gate: PDI step opens the window, Dispatched waits for the PDI
{ const src = one("function pplDoneGate(") + "\n" + one("const pdiStep=") + "\n" + one("const pdiOk=");
  const opened = [], stopped = [];
  const f = new Function("pplIsPdi", "pplIsDsp", "pplRec", "pdiWin", "pdiStop", "setTimeout", src + "\nreturn pplDoneGate")(
    s => s.op === "PDI report to customer", s => s.op === "Dispatched", () => null, n => opened.push(n), n => stopped.push(n), fn => fn());
  const pdi = { g: "post", op: "PDI report to customer" }, dsp = { g: "post", op: "Dispatched" }, p = { id: "ZT1", steps: [pdi, dsp] };
  assert.equal(f(p, pdi), false); assert.deepEqual(opened, ["ZT1"]);
  assert.equal(f(p, dsp), false); assert.deepEqual(stopped, ["ZT1"]);
  pdi.pdi = { sent: "2026-12-14" }; assert.equal(f(p, dsp), true, "sent = dispatch allowed");
  pdi.pdi = { ov: { by: "Admin", why: "customer said ok" } }; assert.equal(f(p, dsp), true, "override = allowed");
  assert.equal(f(p, { g: "post", op: "Ready for dispatch" }), true, "Ready for dispatch not stopped") }
// sales challan stops, invoice asks
assert.ok(app.includes('if(isNew&&!x.jw&&(t==="dc"||t==="inv")){const Z=pdiDocMiss(x);if(Z.length){if(t==="dc"){pdiStop(Z[0],"put on a sales challan");return}'));
// speed: rows worked out once per data change, newest 200 via ltT, page drawn only when shown
assert.ok(one("function pdiRows(").includes("PDI_C&&PDI_C.k===k"));
assert.ok(app.includes('function renderPdi(){const B=$("#qcPdi");if(!B||B.hidden)return;') && app.includes("ltT(cols,rows)"));
// heavy PDI / no upload (owner 2026-12-14): file and link optional; report No. is enough. QC mails it to Sales, Sales sends it to the customer
assert.ok(app.includes('id="pdi-link"') && app.includes('id="pdi-no"') && app.includes('id="pdi-qc"') && app.includes('if((qcAt||sent)&&!P.f&&!link&&!rno){toast("Type the PDI report No. first")'));
assert.ok(app.includes("const pdiSalesCan=()=>!!me&&(pjCustOk()||pplEd());") && app.includes('A(on,"PDI reports to send to the customer","qc",pdiSalesRows()'));
// QC never sees the customer (owner 2026-12-14): no customer column / search, "Sent to" only for pjCustOk users, alerts carry the project number only
assert.ok(app.includes('${pjCustOk()?`<label class="f mpw">Sent to (customer contact)<input id="pdi-to"') && app.includes('cOk?r.P.to:""') && app.includes('[["Project"]].concat(cOk?[["Customer"]]:[]'));
{ const { pdiAlerts } = await import("../netlify/telegram.mjs");
  const now = Date.parse("2026-12-14T12:00:00Z"), at = "2026-12-14T11:00:00Z", st = (pdi) => ({ g: "post", op: "PDI report to customer", who: "Nilesh", pdi });
  const users = [{ name: "RAHUL", role: "Sales" }, { name: "ANUPMA", dept: "Stores" }, { name: "BOSS", role: "Director" }];
  const before = { id: "ZT2431", steps: [st({})] }, mid = { id: "ZT2431", steps: [st({ no: "PDI/1", qcAt: "2026-12-14", qcBy: "NILESH", at })] };
  const A = pdiAlerts(before, mid, { users }, "<b>Project ZT2431</b>", d => d, now);
  assert.equal(A.length, 1); assert.equal(A[0].k, "pdi_sales"); assert.deepEqual(A[0].to, ["RAHUL"]);
  const done = { id: "ZT2431", steps: [st({ no: "PDI/1", qcAt: "2026-12-14", sent: "2026-12-14", sentBy: "RAHUL", to: "Mr X of CustomerCo", at })] };
  const B = pdiAlerts(mid, done, { users }, "<b>Project ZT2431</b>", d => d, now);
  assert.equal(B.length, 1); assert.equal(B[0].k, "pdi_sent"); assert.ok(B[0].to.includes("ANUPMA") && B[0].to.includes("Nilesh"));
  assert.ok(!/CustomerCo|Mr X/.test(B[0].text), "no customer contact in the store / QC alert");
  assert.deepEqual(pdiAlerts(done, done, { users }, "", d => d, now), [], "saved again = no alert") }
// owner 2026-12-14: QC alerted with the project number when final assembly starts, then daily until mailed to Sales, with days late
{ const { pdiAlerts, pdiDueDaily, pdiLate } = await import("../netlify/telegram.mjs");
  const now = Date.parse("2026-12-14T06:00:00Z"), users = [{ name: "NILESH", dept: "Quality" }, { name: "RAHUL", role: "Sales" }];
  const mk = (asm, pdi, pe) => ({ id: "ZT2431", plant: "P2", steps: [{ g: "post", op: "Core assembly", st: asm ? "2026-12-14" : "" }, { g: "post", op: "PDI report to customer", who: "Hemant", pe, pdi }, { g: "post", op: "Ready for dispatch", pe }, { g: "post", op: "Dispatched" }] });
  const A = pdiAlerts(mk(0, {}, "2026-12-11"), mk(1, {}, "2026-12-11"), { users }, "<b>Project ZT2431</b>", d => d, now);
  assert.equal(A.length, 1); assert.equal(A[0].k, "pdi_due"); assert.deepEqual(A[0].to, ["NILESH", "Hemant"]); assert.ok(/3 days late/.test(A[0].text), A[0].text);
  assert.deepEqual(pdiAlerts(mk(1, {}, "2026-12-11"), mk(1, {}, "2026-12-11"), { users }, "", d => d, now), [], "already started = no new alert");
  assert.equal(pdiLate("2026-12-14", "2026-12-14"), 0); assert.equal(pdiLate("2026-12-12", "2026-12-14"), 2);
  const D = pdiDueDaily([mk(1, {}, "2026-12-11"), Object.assign(mk(1, { qcAt: "2026-12-12" }, "2026-12-10"), { id: "ZT2432" }), Object.assign(mk(0, {}, "2026-12-10"), { id: "ZT2433" })], { users }, now);
  assert.equal(D.length, 1); assert.ok(/ZT2431 · P2 · 3 days late/.test(D[0].text) && !/ZT2432|ZT2433/.test(D[0].text), D[0].text); assert.ok(/: 1, 1 late/.test(D[0].text));
  assert.deepEqual(pdiDueDaily([mk(1, { qcAt: "2026-12-12" }, "2026-12-11")], { users }, now), []) }
// delay shown in the QC PDI list; PDI on time = 25% share of the QC role, only for the QC HOD (owner: "25% of Qc hod", "for ranking and efficiency")
assert.ok(app.includes('["Ready for dispatch"],["Delay"],["QC person"]') && app.includes("const pdiDlTxt="));
assert.ok(app.includes('EFF_R.find(R=>R[0]==="qc")[3].unshift(["pdi","📋 PDI report mailed to Sales by the Ready for dispatch day (QC HOD)",25]);'));
assert.ok(app.includes('if(effIsHod(u)&&pplDeptIs(u.dept,"QC"))plans.forEach(') && app.includes('const effShare=m=>m[0]==="wd"||m[0]==="pdi";'));
// owner 2026-12-14 "why existing running projects not seen for due on pdi": running plans get the PDI step a few seconds after the app opens
// (planner / Admin / Director), saved together; the list opens on every running project not sent
assert.ok(app.includes('function pplPdiFill(){if(!me||!plans.length||!(pplEd()||isRole("Admin","Director")))return 0;') && app.includes("pplLive().forEach(p=>{try{if(pplPdiAdd(p))") && app.includes("setTimeout(()=>{try{pplPdiFill()}catch(e){console.error(e)}},3000);"));
assert.ok(app.includes('let pdiF="open"') && app.includes('[["open","Running, not sent"'));
