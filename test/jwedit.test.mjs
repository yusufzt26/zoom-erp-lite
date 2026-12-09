// node test/jwedit.test.mjs : job work inward View and Edit, with locks once material went back or was billed
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
for (const s of ['data-jwview="${esc(c.no)}"', 'data-jwedit="${esc(c.no)}"', 'data-jvx="edit"', '"Save changes":"Save inward"', 'function docJwIn(c)']) assert.ok(app.includes(s), "missing " + s);
const fns = app.slice(app.indexOf("const jwMoved="), app.indexOf("function docJwIn(c)")) + app.slice(app.indexOf("function jwSaveEdit(e)"), app.indexOf("function renderJwin(){"));
const key = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const ctx = {
  key, me: { name: "Store" }, invoices: [], fmt0: (n) => String(Math.round(+n || 0)), invVoid: () => false, grpBy: (n, a, f) => { const m = new Map(); a.forEach((x) => { const k = String(f(x)); m.set(k, [...(m.get(k) || []), x]); }); return m; }, has: () => true, isRole: () => false,
  jwOut: (c, i) => (c.outs || []).reduce((a, o) => a + (+o.qty[i] || 0) + (+((o.rej || [])[i]) || 0), 0), jwBill: (c, i) => +(c.lines[i] || {}).oldBilled || 0,
};
const mk = (o) => new Function("ctx", `with(ctx){${fns};return{jwMoved,jwUsed,jwCanEdit,jwSaveEdit}}`)(o);
const f = mk(ctx);
const base = () => ({ no: "J/1054/26-27", cust: "Renata", custDC: "2661069", custDCDate: "2026-08-01", date: "2026-08-01", plant: "P2",
  lines: [{ desc: "Core", qty: 9, unit: "NOS", rate: 1200 }, { desc: "Insert", qty: 2, unit: "NOS", rate: 600 }], outs: [{ n: 1, qty: [7, 0], rej: [0, 0] }] });
let c = base(); ctx.jwins = [c];
const ed = () => ({ ...JSON.parse(JSON.stringify(c)), _ed: c.no });
assert.ok(f.jwUsed(c));
assert.equal(f.jwMoved(c, 0), 7);
let e = ed(); e.lines[0].qty = 5;
assert.match(f.jwSaveEdit(e), /can't be less than 7/);
e = ed(); e.cust = "Other";
assert.match(f.jwSaveEdit(e), /customer can't change/);
e = ed(); e.lines[0].qty = 10; e.custDC = " 2661069-A "; e.lines[1].rate = 650; e.lines.push({ desc: "", qty: 1 }); e.plant = "P1"; e.no = "X";
assert.equal(f.jwSaveEdit(e), "");
assert.equal(c.lines[0].qty, 10); assert.equal(c.custDC, "2661069-A"); assert.equal(c.lines[1].rate, 650);
assert.equal(c.lines.length, 2, "empty new line dropped, used lines kept");
assert.equal(c.plant, "P2"); assert.equal(c.no, "J/1054/26-27"); assert.equal(c.outs.length, 1);
assert.equal(c.edits.length, 1); assert.ok(!("_ed" in c));
// nothing moved yet: customer and lines can change, a line can be dropped
c = { ...base(), outs: [] }; ctx.jwins = [c];
assert.ok(!f.jwUsed(c));
e = ed(); e.cust = "ERMO"; e.lines = [e.lines[1]];
assert.equal(f.jwSaveEdit(e), "");
assert.equal(c.cust, "ERMO"); assert.equal(c.lines.length, 1);
// rights: closed inwards only Admin/Director
c.closedAt = "2026-12-01";
assert.ok(!f.jwCanEdit(c));
assert.ok(mk({ ...ctx, isRole: () => true }).jwCanEdit(c));
console.log("jwedit ok");
