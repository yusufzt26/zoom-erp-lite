// node test/jwpartial.test.mjs : send back only some parts of an inward (tick per line), and a sales challan against an inward
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
for (const s of ['data-jwtk="${i}"', 'id="jwo-as"', 'id="btn-dc-jw"', "function dcJwPick()", 'if(t==="dc"&&x.jw)jwDcSync(x,true);', 'if(t==="dc"&&x.jw){const er=jwDcCheck(x,isNew)', "jwPickWire(F,c,\"jwb-q\",\"jwb-r\")", "!x.old&&!x.inv&&!x.closed&&!x.sdc"]) assert.ok(app.includes(s), "missing " + s);
const fns = app.slice(app.indexOf("const jwDcQ="), app.indexOf("function renderJwForm(){"));
const ctx = { jwins: [], me: { name: "Store" }, saved: 0, saveJw() { ctx.saved++; }, jwLbl: (c) => c.no,
  jwOutPend: (c) => c.lines.map((l, i) => Math.max(0, l.qty - (c.outs || []).reduce((a, o) => a + (+o.qty[i] || 0) + (+((o.rej || [])[i]) || 0), 0))) };
const f = new Function("ctx", `with(ctx){${fns};return{jwDcQ,jwDcCheck,jwDcSync}}`)(ctx);
const c = { no: "Z/2101/26-27", lines: [{ desc: "Bottom", qty: 1 }, { desc: "Top 01", qty: 1 }, { desc: "Top 02", qty: 2 }], outs: [] };
ctx.jwins = [c];
// a sales challan for two of three lines: only those go back, the rest stays open
const dc = { no: "Z/DC/0001/26-27", jw: c.no, date: "2026-12-11", vehicle: "MH14", lines: [{ jwi: 1, qty: 1 }, { jwi: 2, qty: 2, rej: 1 }] };
assert.equal(f.jwDcCheck(dc, true), "");
f.jwDcSync(dc);
assert.deepEqual(c.outs[0].qty, [0, 1, 1]); assert.deepEqual(c.outs[0].rej, [0, 0, 1]); assert.equal(c.outs[0].sdc, dc.no);
assert.deepEqual(ctx.jwOutPend(c), [1, 0, 0], "Bottom still with us");
// more than still here is refused; editing the same challan counts its own qty
assert.match(f.jwDcCheck({ ...dc, lines: [{ jwi: 1, qty: 2 }] }, true), /Top 01: more than what is still with us/);
assert.equal(f.jwDcCheck({ ...dc, lines: [{ jwi: 1, qty: 1 }] }, false), "");
// edit changes the same record, delete takes it off
f.jwDcSync({ ...dc, lines: [{ jwi: 1, qty: 1 }] });
assert.equal(c.outs.length, 1); assert.deepEqual(c.outs[0].qty, [0, 1, 0]);
f.jwDcSync(dc, true);
assert.equal(c.outs.length, 0);
console.log("jwpartial ok");
