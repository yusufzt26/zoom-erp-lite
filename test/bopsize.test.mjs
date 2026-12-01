// node test/bopsize.test.mjs : BOP pre-estimate and PO in size order, Size and Length columns on the PO, no Description column
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return src.slice(i, j); };
const line = a => { const i = src.indexOf(a); assert.ok(i >= 0, a); return src.slice(i, src.indexOf("\n", i)); };
const body = [line("const key="), line("const lineX="), cut("const BOP_SZ=", "const buyGKey="), line("const rqCols="), line("const rqSpec="), cut("function bopPO(", "function buySend(")].join("\n");
const F = new Function("items", "const KEYM=new Map();const itemByName=n=>items.find(i=>i.name===n);const poSetDesc=l=>{l.desc=[l.item,l.spec].filter(Boolean).join(' - ')};\n" + body + "\nreturn {szCmp,bopCmp,bopPO,bopParts,bopText,bopNote};")([{ name: "Ejector pin" }]);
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
// real-life lines: size typed in the name or in the spec, mixed case, size in both places
const P = (name, x, spec) => ({ x: { name, l: { x: x || {}, spec: spec || "" }, r: { xcols: ["Size", "L"] } } });
const parts = b => { const p = F.bopParts(b); return [p.item, p.size, p.len, p.spec]; };
assert.deepEqual(parts(P("EJECTOR PIN Ø6 X 200")), ["EJECTOR PIN", "Ø6 x 200", "", ""]);
assert.deepEqual(parts(P("Allen bolt M8x40")), ["Allen bolt", "M8x40", "", ""]);
assert.deepEqual(parts(P("SHCS M10 x 50 (12.9)")), ["SHCS (12.9)", "M10 x 50", "", ""]);
assert.deepEqual(parts(P("Ejector pin", {}, "8x250 Misumi")), ["Ejector pin", "8x250", "", "Misumi"]);
assert.deepEqual(parts(P("Ejector pin 6x200", { Size: "6", L: "200" })), ["Ejector pin", "6", "200", ""]);
assert.deepEqual(parts(P("Guide pillar", { Size: "Ø25", L: "150" }, "HRC 58")), ["Guide pillar", "Ø25", "150", "HRC 58"]);
assert.deepEqual(parts(P("Spring 2")), ["Spring 2", "", "", ""]); // a bare number is not a size
assert.equal(F.bopText(P("EJECTOR PIN Ø6 X 200")), "EJECTOR PIN - Ø6 x 200");
assert.equal(F.bopNote(P("Guide pillar", { Size: "Ø25", L: "150", Make: "Misumi" }, "HRC 58")), "HRC 58");
// same item in different spellings and sizes: one group, sizes in order
const G = [P("EJECTOR PIN Ø8 X 200"), P("Ejector pin", { Size: "Ø6", L: "250" }), P("ejector pin 6x200"), P("Allen bolt M8x40")];
assert.deepEqual(G.slice().sort(F.bopCmp).map(b => F.bopText(b)), ["Allen bolt - M8x40", "ejector pin - 6x200", "Ejector pin - Ø6 x 250", "EJECTOR PIN - Ø8 x 200"]);
// same item and size from two projects: written differently, still side by side and in project order
const J = (name, x, job) => ({ x: { name, l: { x: x || {}, spec: "" }, r: { xcols: ["Size", "L"], job } } });
const H = [J("EJECTOR PIN Ø8 X 200", {}, "ZT2364"), J("Ejector pin", { Size: "Ø8", L: "200" }, "ZT2350"), J("Ejector pin", { Size: "Ø6", L: "250" }, "ZT2371")];
assert.deepEqual(H.slice().sort(F.bopCmp).map(b => b.x.r.job), ["ZT2371", "ZT2350", "ZT2364"]);
// ZT BOM sheet: description is where the part goes, the Size / Type column holds the part with its size
const Z = (desc, x) => ({ x: { name: desc, l: { x, spec: "" }, r: { xcols: ["Size", "L", "STD"] } } });
assert.deepEqual(F.bopParts(Z("LOCATING RING", { Size: "SHCS M6x25", STD: "Tvs" })), { item: "SHCS", size: "M6x25", len: "", spec: "", used: "LOCATING RING" });
assert.deepEqual(F.bopParts(Z("REST BUTTON", { Type: "CSK M5X12" })), { item: "CSK", size: "M5x12", len: "", spec: "", used: "REST BUTTON" });
assert.deepEqual(F.bopParts(Z("RETURN PIN", { Size: "Ø20X215(Ø26X8)" })), { item: "RETURN PIN", size: "Ø20x215(Ø26x8)", len: "", spec: "", used: "" });
assert.equal(F.bopNote(Z("LOCATING RING", { Size: "SHCS M6x25", STD: "Tvs" })), "Tvs");
console.log("bopsize: ok");
