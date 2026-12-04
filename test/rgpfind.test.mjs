// node test/rgpfind.test.mjs : Store / GRN > Returnable challans search box, status filter and sent-date period
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => app.slice(app.indexOf(a), app.indexOf(b));
const txt = cut("function rgpTxt(", "function rgpFilter(");
const key = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const dmy = (iso) => { if (!iso) return ""; const [y, m, d] = iso.split("-"); return `${d}/${m}/${y}` };
const rcLbl = (c) => (c && c.old ? String(c.no) : "RC-" + (c ? c.no : ""));
const docJob = (c) => c.job || "";
const { rgpTxt } = new Function("key", "dmy", "rcLbl", "docJob", `${txt};return{rgpTxt}`)(key, dmy, rcLbl, docJob);
const words = (q) => String(q).split(/\s+/).map(key).filter(Boolean);
const hit = (c, q) => { const T = rgpTxt(c); return words(q).every((w) => T.includes(w)) };

const c = { no: 321, party: "JYOTI INDUSTRIES", purpose: "Hardening", job: "ZT2354/2355", date: "2026-12-04", expected: "2026-12-05", status: "Open", po: "2101",
  lines: [{ desc: "CAVITY PLATE", hsn: "8480", remark: "urgent", qty: 12 }], returns: [{ date: "2026-12-06", dc: "JI/88" }] };
const old = { no: "Z00237/26-27", old: true, party: "MANAR TOOLS PVT. LTD.", purpose: "BENDING", date: "2026-10-07", lines: [{ desc: "DIA 11X1400" }] };

for (const q of ["rc-321", "321", "jyoti", "jyoti hard", "HARDENING", "zt2354", "2355", "cavity", "plate jyoti", "04/12/2026", "04-12-2026", "2026-12-04", "05/12/2026", "06/12/2026", "JI/88", "po 2101", "8480", "urgent", "open"])
  assert.ok(hit(c, q), "should find: " + q);
for (const q of ["manar", "jyoti grinding", "03/12/2026", "rc-322", "closed"]) assert.ok(!hit(c, q), "should not find: " + q);
assert.ok(hit(old, "Z00237/26-27") && hit(old, "z00237") && hit(old, "dia 11x1400") && hit(old, "07/10/2026"));
// a date typed with slashes is one word: 04/12/2026 must not match a challan that only has 04, 12 and 2026 in different places
assert.ok(!hit({ no: 4, party: "X", date: "2026-11-12", expected: "2026-12-30", lines: [] }, "04/12/2026"));

// the list keeps the search row, status filter and sent-date period, and refreshes when they change
assert.match(app, /id="rgp-q"[^>]*placeholder="Search RC no\., party, process, job, item, date"/);
assert.match(app, /<select id="rgp-f"[^>]*>.*value="open".*value="late".*value="closed"/);
assert.match(app, /<select class="per" id="per-rgp"/);
assert.match(app, /PER_RENDER\.rgp=\(\)=>renderRgp\(\)/);
assert.match(cut("function renderRgp(", "function rgpTxt("), /rgpFilter\(\)/);
console.log("rgpfind ok");
