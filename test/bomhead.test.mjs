// node test/bomhead.test.mjs : BOM heading / sign-off rows are not plates (owner 2026-12-28, ZT2406 "Child Part Desciption" / "BOP Desciption" on the HOD board)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const key = s => String(s || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const a = app.indexOf("const PPL_HDC="), b = app.indexOf("/* plates / child parts of a saved plan");
assert.ok(a > 0 && b > a, "heading-row helper");
const pplHeadRow = new Function("key", app.slice(a, b) + "return pplHeadRow;")(key);
const pplHeadPls = new Function("key", "pplHeadRow", app.slice(b, app.indexOf("function pplPXParse(R){")) + "return pplHeadPls;")(key, pplHeadRow);
// live rows (ZT2406, ZT2408, ZT2413, ZT2399, ZT2457 on 2026-12-28)
for (const r of [["Child Part Desciption", "L", "QTY", "Material"], ["BOP Desciption", "SIZE", "QTY", "STD"], ["BOP Desciption", "Size", "QTY", ""], ["Child Part Desciption", "L", "QTY", ""], ["Prepared by", "", "", ""], ["Checked by :", "", "", ""], ["Part Description", "", "", ""]])
  assert.equal(pplHeadRow(...r), true, `heading: ${r.join(" | ")}`);
// real parts are never caught
for (const r of [["CAVITY PLATE", "560x400x95", "1", "1.2311"], ["BOTTOM PLATE", "495", "1", "1.2311"], ["Locating disc", "", "", ""], ["INSULATION DISC", "", "2", ""], ["Core insert", "", "", ""],
  ["SPACER", "L", "2", ""], ["Ejector pin", "SIZE", "10", ""], ["Sprue bush", "Ø16", "1", "STD"], ["Type plate", "", "", ""], ["Guide pillar", "255xØ47", "4", "EN353"], ["Prepared plate", "", "", ""]])
  assert.equal(pplHeadRow(...r), false, `real part: ${r.join(" | ")}`);
const p = { plates: ["CAVITY PLATE", "Child Part Desciption", "BOP Desciption", "Prepared by"], psz: { "CAVITY PLATE": "560", "Child Part Desciption": "L", "BOP Desciption": "SIZE" }, pqty: { "CAVITY PLATE": "1", "Child Part Desciption": "QTY", "BOP Desciption": "QTY" }, pmat: {} };
assert.deepEqual(pplHeadPls(p), ["Child Part Desciption", "BOP Desciption", "Prepared by"], "saved plan heading plates");
// every way in leaves them out
assert.ok(app.includes("if(pplHeadRow(d,z,I.q>=0?r[I.q]:\"\",I.m>=0?r[I.m]:\"\")){if(!skip.includes(d))skip.push(d);return}") && app.includes("return{L:[...out.values()],bad,skip}}"), "BOM upload skips heading rows");
assert.ok(app.includes("x.no&&x.op&&!(x.pl&&pplHeadRow(x.pl,x.z,x.q,x.m))"), "plan Excel skips heading rows");
assert.ok(app.includes("!/^(total|sub ?total)/i.test(x.pl)&&!pplHeadRow(x.pl,x.z,x.q,x.m)") && app.includes("if(x.no&&x.pl&&!pplHeadRow(x.pl,x.z,x.q,x.m))parts.push(x)"), "child part lists skip heading rows");
// Data check removes saved ones, asks first, undo snapshot
assert.ok(app.includes("${rghBox}${hdBox}") && app.includes("pplHeadDelAll(t.dataset.pplhead)") && app.includes('pplSnap(p,"Heading rows removed (Data check)")'), "Data check box + remove");
assert.ok(/async function pplHeadDelAll\(no\)\{if\(!pplEd\(\)\)return;[^]*?await zAsk\(/.test(app), "remove only for plan editors, asks first");
console.log("bomhead ok");
