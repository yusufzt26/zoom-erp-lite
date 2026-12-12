// node test/tablekeys.test.mjs : Enter / Down moves to the same column of the next row in every table with boxes (owner 2026-12-11 budget, 2026-12-12 planning masters + everywhere)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const a = app.indexOf("const tkOK="), b = app.indexOf('document.addEventListener("keydown",e=>{const t=e.target;if((e.key==="ArrowUp"||e.key==="ArrowDown")&&t&&t.tagName==="INPUT"&&t.type==="number"');
assert.ok(a > 0 && b > a, "shared table key handler sits before the number-arrow guard");
assert.ok(!/const col=budKCol\(t\)/.test(app), "budget no longer has its own listener");
const bk = app.match(/const budKCol=el=>[^\n]*/)[0];
// tiny DOM
let F = null, ALL = [];
class El {
  constructor(tag, attrs = {}) { Object.assign(this, { tagName: tag.toUpperCase(), children: [], parentElement: null, dataset: {}, type: "text", disabled: false, readOnly: false, hidden: false, colSpan: 1, isConnected: true, id: "" }, attrs) }
  add(...c) { c.forEach(x => { x.parentElement = this; this.children.push(x) }); return this }
  get firstElementChild() { return this.children[0] || null }
  get nextElementSibling() { const p = this.parentElement; if (!p) return null; return p.children[p.children.indexOf(this) + 1] || null }
  closest(sel) { const tags = sel.split(",").map(s => s.trim().toUpperCase()); let e = this; while (e) { if (tags.includes(e.tagName)) return e; e = e.parentElement } return null }
  querySelectorAll(sel) { const out = [], tag = sel.toUpperCase(); const walk = e => e.children.forEach(c => { if (c.tagName === tag) out.push(c); walk(c) }); walk(this); return out }
  getClientRects() { return this.hidden ? [] : [1] }
  focus() { F = this } select() {} scrollIntoView() {} blur() {}
}
const inp = (d = {}, o = {}) => new El("input", Object.assign({ dataset: d }, o));
const row = (...cells) => new El("tr").add(...cells.map(c => c instanceof El && c.tagName === "TD" ? c : new El("td").add(...[].concat(c || []))));
const H = [];
const document = { addEventListener: (t, f) => { if (t === "keydown") H.push(f) }, querySelectorAll: () => ALL, getElementById: () => null };
new Function("document", "gPos", app.slice(a, b) + "\n" + bk)(document, () => null);
const K = H[0];
const press = (t, key, shift, pre) => { let pd = !!pre; F = null; K({ target: t, key, shiftKey: !!shift, defaultPrevented: !!pre, preventDefault() { pd = true } }); return pd };

// planning masters style table: Operation | Department (pick box) | Hours | a date box
const m = [0, 1, 2, 3].map(i => ({ op: inp(), dep: inp({}, { readOnly: i === 2 }), hrs: inp({}, { type: "number", disabled: i === 1 }), dt: inp({}, { type: "date" }) }));
const tb = new El("tbody").add(...m.map(x => row(x.op, x.dep, x.hrs, x.dt)), row(new El("td", { colSpan: 4 })));
ALL = [tb];
assert.ok(press(m[0].op, "Enter")); assert.equal(F, m[1].op, "Enter -> same column next row");
press(m[1].op, "ArrowDown"); assert.equal(F, m[2].op, "Down -> next row");
press(m[2].op, "ArrowUp"); assert.equal(F, m[1].op, "Up -> row above");
press(m[2].op, "Enter", true); assert.equal(F, m[1].op, "Shift+Enter -> row above");
press(m[1].dep, "Enter"); assert.equal(F, m[3].dep, "read only box skipped");
press(m[0].hrs, "Enter"); assert.equal(F, m[2].hrs, "disabled box skipped");
press(m[0].dt, "Enter"); assert.equal(F, m[1].dt, "Enter works on a date box");
assert.equal(press(m[0].dt, "ArrowDown"), false); assert.equal(F, null, "date box keeps its arrows");
assert.equal(press(m[3].op, "Enter"), true, "last row: Enter stopped (no submit)"); assert.equal(F, null);
assert.equal(press(m[0].op, "ArrowLeft"), false, "other keys untouched");
press(m[0].op, "Enter", false, true); assert.equal(F, null, "a key already used (pick list, hours box, Quick fill) is left alone");
assert.equal(press(m[0].op, "ArrowDown", true), false, "Shift+Down left for selecting text");
const cb = inp({}, { type: "checkbox" }); tb.children[0].children[0].add(cb); assert.equal(press(cb, "Enter"), false, "tick boxes untouched");

// colspan: a heading row spanning all columns is passed over
const c1 = inp(), c2 = inp(), c3 = inp();
const tb2 = new El("tbody").add(row(inp(), c1), row(new El("td", { colSpan: 2 })), row(inp(), c2), row(new El("td"), new El("td").add(c3)));
press(c1, "Enter"); assert.equal(F, c2, "heading row passed over");
press(c2, "Enter"); assert.equal(F, c3);

// project budget: Budget ₹ of purchase headings and in-house lines are one column, hours its own
const B = [inp({ bud: "Raw material" }), inp({ bud: "BOP" }), inp({ bud: "Wooden box" }, { disabled: true }), inp({ bud: "Other" })];
const ih = [{ h: inp({ bx: "0", bxk: "h" }), amt: inp({ bx: "0", bxk: "amt" }), hrs: inp({ bx: "0", bxk: "hrs" }) }, { h: inp({ bx: "1", bxk: "h" }), amt: inp({ bx: "1", bxk: "amt" }), hrs: inp({ bx: "1", bxk: "hrs" }) }];
const tb3 = new El("tbody").add(...B.map(x => row([], x)), ...ih.map(x => row(x.h, x.hrs, x.amt)));
press(B[0], "Enter"); assert.equal(F, B[1], "budget Enter -> next heading");
press(B[1], "Enter"); assert.equal(F, B[3], "locked budget box skipped");
press(B[3], "ArrowDown"); assert.equal(F, ih[0].amt, "last heading -> first in-house amount");
press(ih[0].amt, "Enter"); assert.equal(F, ih[1].amt);
press(ih[1].amt, "Enter", true); assert.equal(F, ih[0].amt);
press(ih[0].hrs, "Enter"); assert.equal(F, ih[1].hrs, "hours move in their own column");
console.log("tablekeys ok");
