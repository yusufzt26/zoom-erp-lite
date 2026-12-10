// Party ledger: As per ERP and Compare (Tally vs ERP) — matching rules and the page.
// node test/pledcmp.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const a = app.indexOf("function pledKey("), b = app.indexOf("/* PLEDMATCH-END */");
assert.ok(a > 0 && b > a, "matching code between markers");
const { pledKey, pledMatch } = new Function(app.slice(a, b) + "\nreturn {pledKey,pledMatch};")();

// numbers: year, slashes, spaces and leading zeros ignored
assert.equal(pledKey("Z1607/26-27"), "Z1607");
assert.equal(pledKey("Z 01607"), "Z1607");
assert.equal(pledKey("DN-05"), "DN5");
assert.equal(pledKey("0045"), "45");
assert.equal(pledKey("CN3/26-27"), pledKey("CN3"));

const T = [
  { d: "2026-04-12", no: "Z1601/26-27", vt: "Sales", dr: 118000 },
  { d: "2026-05-28", no: "R-14", vt: "Receipt", dr: -118000, nar: "NEFT" },
  { d: "2026-06-25", no: "R-22", vt: "Receipt", dr: -59000, nar: "UTR 4471" },
  { d: "2026-08-16", no: "Z1604/26-27", vt: "Sales", dr: 95580 },
  { d: "2026-09-30", no: "J-7", vt: "Journal", dr: -2360 },
  { d: "2026-10-02", no: "77", vt: "Purchase", dr: -5000 },
  { d: "2026-01-02", no: "Z1500/25-26", vt: "Sales", dr: 1000 }];
const E = [
  { d: "2026-04-12", no: "Z1601", vt: "Sales", dr: 118000, refs: ["Z1601"] },
  { d: "2026-06-25", no: "UTR 4471", vt: "Receipt", dr: -59000, refs: ["UTR 4471"] },
  { d: "2026-08-16", no: "Z1604", vt: "Sales", dr: 94400, refs: ["Z1604"] },
  { d: "2026-10-06", no: "DS/9", vt: "Purchase", dr: -5000, refs: ["DS/9", ""] },
  { d: "2026-12-03", no: "Z1607", vt: "Sales", dr: 70800, refs: ["Z1607"] },
  { d: "2026-03-15", no: "Z1500", vt: "Sales", dr: 1000, refs: [] }];
const M = pledMatch(T, E);
const st = no => (M.pairs.find(p => p.t.no === no) || {}).st;
assert.equal(st("Z1601/26-27"), "ok", "same number and amount");
assert.equal(st("R-22"), "ok", "UTR written in Tally narration");
assert.equal(st("Z1604/26-27"), "amt", "same number, amount differs");
assert.equal(M.pairs.find(p => p.t.no === "Z1604/26-27").diff, -1180);
assert.equal(M.pairs.find(p => p.t.no === "77").by, "amt", "same amount within 10 days");
assert.equal(st("Z1500/25-26"), "date", "number match far apart in date");
assert.deepEqual(M.onlyT.map(r => r.no).sort(), ["J-7", "R-14"]);
assert.deepEqual(M.onlyE.map(r => r.no), ["Z1607"]);
// a receipt never matches a sale of the same amount (side must agree)
const M2 = pledMatch([{ d: "2026-05-01", no: "R1", vt: "Receipt", dr: -500 }], [{ d: "2026-05-01", no: "R1", vt: "Sales", dr: 500, refs: [] }]);
assert.equal(M2.pairs.length, 0);
// more than 10 days apart and no number: not matched
assert.equal(pledMatch([{ d: "2026-05-01", no: "P1", dr: -500 }], [{ d: "2026-05-20", no: "X9", dr: -500, refs: [] }]).pairs.length, 0);

// the page
assert.ok(/data-pledmode="tally"[^>]*>As per Tally<\/button><button[^>]*data-pledmode="erp"[^>]*>As per ERP<\/button><button[^>]*data-pledmode="cmp"[^>]*>Compare</.test(app), "three choices on the page");
assert.ok(app.includes("function pledErpEntries(name)") && app.includes('g.status!=="With accounts"'), "ERP ledger takes booked GRNs only");
assert.ok(app.includes("function docPledCmp(") && app.includes('"LEDGER ACCOUNT (AS PER ERP)"'), "PDFs for ERP and Compare");
assert.ok(app.includes('id="pled-cshow"'), "differences filter");
console.log("pledcmp ok");
