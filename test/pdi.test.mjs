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
// heavy PDI (owner 2026-12-14): a Drive / OneDrive link instead of the 3 MB upload; sent needs a file or a link
assert.ok(app.includes('id="pdi-link"') && app.includes('if(sent&&!P.f&&!link&&!rno){toast("Type the PDI report No. (or attach the report / paste its link)")'));
