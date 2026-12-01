// node test/bopsize.test.mjs : BOP pre-estimate and PO in size order, Size and Length columns on the PO, no Description column
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return src.slice(i, j); };
const line = a => { const i = src.indexOf(a); assert.ok(i >= 0, a); return src.slice(i, src.indexOf("\n", i)); };
const body = [line("const key="), line("const lineX="), cut("const bopSize=", "const buyGKey="), line("const rqCols="), line("const rqSpec="), cut("function bopPO(", "function buySend(")].join("\n");
const F = new Function("items", "const KEYM=new Map();const itemByName=n=>items.find(i=>i.name===n);const poSetDesc=l=>{l.desc=[l.item,l.spec].filter(Boolean).join(' - ')};\n" + body + "\nreturn {szCmp,bopCmp,bopPO};")([{ name: "Ejector pin" }]);
// sizes in number order, not text order
const S = ["M10", "M8", "Ø6", "M12", "", "Ø6 x 250", "Ø6 x 200", "M8"];
assert.deepEqual(S.slice().sort(F.szCmp), ["Ø6", "Ø6 x 200", "Ø6 x 250", "M8", "M8", "M10", "M12", ""]);
// BOP PO: one Item column (no Size / Length columns), lines by item, then size, then length
const B = (name, size, len) => ({ b: { cat: "BOP", x: { name, l: { x: { Size: size, L: len } } } } });
const R = [B("Guide pillar", "Ø25", "150"), B("Ejector pin", "Ø6", "250"), B("Ejector pin", "Ø6", "200"), B("Allen bolt", "M8", "40")];
const p = { xcols: [], lines: R.map((o, i) => ({ desc: o.b.x.name + " - " + o.b.x.l.x.Size + " x " + o.b.x.l.x.L, qty: i + 1, cat: "BOP" })) };
F.bopPO(p, R);
assert.equal(p.bop, true); assert.deepEqual(p.xcols, []);
assert.deepEqual(p.lines.map(l => [l.desc, l.qty]), [["Allen bolt - M8 x 40", 4], ["Ejector pin - Ø6 x 200", 3], ["Ejector pin - Ø6 x 250", 2], ["Guide pillar - Ø25 x 150", 1]]);
console.log("bopsize: ok");
