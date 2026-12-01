// node test/bopsize.test.mjs : BOP pre-estimate and PO in size order, Size and Length columns on the PO, no Description column
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return src.slice(i, j); };
const line = a => { const i = src.indexOf(a); assert.ok(i >= 0, a); return src.slice(i, src.indexOf("\n", i)); };
const body = [line("const key="), line("const lineX="), cut("const bopSize=", "const buyGKey="), line("const rqCols="), line("const rqSpec="), cut("const BOP_COLS=", "function buySend(")].join("\n");
const F = new Function("items", "const KEYM=new Map();const itemByName=n=>items.find(i=>i.name===n);const poSetDesc=l=>{l.desc=[l.item,l.spec].filter(Boolean).join(' - ')};\n" + body + "\nreturn {szCmp,bopCmp,bopPO};")([{ name: "Ejector pin" }]);
// sizes in number order, not text order
const S = ["M10", "M8", "Ø6", "M12", "", "Ø6 x 250", "Ø6 x 200", "M8"];
assert.deepEqual(S.slice().sort(F.szCmp), ["Ø6", "Ø6 x 200", "Ø6 x 250", "M8", "M8", "M10", "M12", ""]);
// BOP PO: Size and Length columns, item name on its own, lines sorted by size then length
const B = (name, size, len, spec) => ({ b: { cat: "BOP", x: { name, l: { x: { Size: size, L: len }, spec } } } });
const R = [B("Guide pillar", "Ø25", "150"), B("Ejector pin", "Ø6", "250", "Misumi"), B("Ejector pin", "Ø6", "200"), B("Allen bolt", "M8", "40")];
const p = { lines: R.map((o, i) => ({ desc: "x", item: "", spec: "", qty: i + 1, cat: "BOP" })) };
F.bopPO(p, R);
assert.equal(p.bop, true);
assert.deepEqual(p.xcols, ["Size", "Length"]);
assert.deepEqual(p.lines.map(l => [l.x.Size, l.x.Length, l.qty]), [["Ø6", "200", 3], ["Ø6", "250", 2], ["M8", "40", 4], ["Ø25", "150", 1]]);
assert.equal(p.lines[0].item, "Ejector pin"); assert.equal(p.lines[0].pn, "");
assert.equal(p.lines[2].pn, "Allen bolt"); assert.equal(p.lines[2].item, "");
// desc keeps the full text for GRN, stock and reports
assert.equal(p.lines[1].desc, "Ejector pin - Ø6 · Length 250 · Misumi");
assert.equal(p.lines[2].desc, "Allen bolt - M8 · Length 40");
console.log("bopsize: ok");
