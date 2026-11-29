// node test/clubpo.test.mjs : "Club same items" adds repeated PO lines into one line and keeps each request / project share
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return src.slice(i, j); };
const line = a => { const i = src.indexOf(a); assert.ok(i >= 0, a); return src.slice(i, src.indexOf("\n", i)); };
const body = [line("const key="), cut("const hdrJob=", "const jobMatch="), line("const poLineName="), line("const poReqNos="),
  cut("const clubKey=", "const clubNote="), line("const clubNote="), line("const q3="), line("function rqUsed("), line("  if(key(pl.unit"),
  cut("function reqBal(r){", "/* request finished")].join("\n");
const f = new Function("esc", "saved", "acceptedSoFar", "const KEYM=new Map();const fmt0=n=>String(Math.round((+n||0)*100)/100);const poRawOn=l=>!!l.rawOn,poGrade=l=>l.grade||'',poSetDesc=l=>{l.desc=[l.spec,'Pcs: '+l.pcs].join(' · ')},poKgUnit=l=>/^kg/i.test(l.unit||''),rqText=l=>l.item||'',reqPOs=r=>saved.filter(p=>p.reqNos.includes(r.no));\n" + body +
  "\nreturn {clubLines,clubSaves,unclubLine,clubNote,lnJob,lnJobs,docJobs,lnMulti,byLineJob,reqBal};");
const saved = [], acc = {};
const F = f(s => String(s ?? ""), saved, (no, j) => acc[no + ":" + j] || 0);
const L = (item, qty, rqNo, rq, job, remark) => ({ desc: item, item: "", spec: item, hsn: "84801000", tax: 18, dis: 0, qty, unit: "NOS", rate: 850, rqNo, rq, cat: "BOP", job, remark: remark || "" });
const po = { no: "P1", ref: "ZT2350, ZT2364", reqNos: ["121", "122"], lines: [L("Guide pillar Ø25 x 150", 4, "121", 0, "ZT2350"), L("Return pin", 4, "122", 2, "ZT2364"), L("Guide pillar Ø25 x 150", 6, "122", 0, "ZT2364", "Urgent"), L("Guide pillar Ø25 x 150", 2, "121", 1, "ZT2350")] };
assert.equal(F.clubSaves(po.lines), 2);
const C = F.clubLines(po.lines, po);
assert.equal(C.length, 2);
assert.equal(C[0].qty, 12); assert.equal(C[0].src.length, 3); assert.equal(C[0].remark, "Urgent");
assert.deepEqual(C[0].jobs, [{ job: "ZT2350", q: 6 }, { job: "ZT2364", q: 6 }]);
assert.equal(F.lnJob(C[0], po), "ZT2350 (6) + ZT2364 (6)");
assert.equal(F.lnMulti({ ...po, lines: C }), true);
assert.deepEqual(F.docJobs({ ...po, lines: C }), ["ZT2350", "ZT2364"]);
assert.deepEqual(F.byLineJob({ ...po, lines: C }, l => l.qty * l.rate), [{ job: "ZT2350", amt: 5100 }, { job: "ZT2364", amt: 5100 + 3400 }]);
assert.equal(F.clubNote(C[0], true), "4 for ZT2350 (PR 121) + 6 for ZT2364 (PR 122) + 2 for ZT2350 (PR 121)");
// a different rate is not clubbed
assert.equal(F.clubSaves([L("X", 1, "1", 0), Object.assign(L("X", 1, "1", 1), { rate: 900 })]), 0);
// same project only: the line keeps that project, no split
const one = F.clubLines([L("Bush", 4, "121", 0, "ZT2350"), L("Bush", 2, "123", 0, "ZT2350")], { ref: "ZT2350", reqNos: ["121", "123"] });
assert.equal(one.length, 1); assert.equal(one[0].job, "ZT2350"); assert.equal(F.lnJobs(one[0]), null);
// request balance: each request line counts its own share; received qty is shared out
const r121 = { no: "121", lines: [{ item: "Guide pillar", qty: 4 }, { item: "Guide pillar", qty: 2 }] }, r122 = { no: "122", lines: [{ item: "Guide pillar", qty: 6 }, {}, { item: "Return pin", qty: 4 }] };
saved.push({ ...po, lines: C });
let b = F.reqBal(r121);
assert.deepEqual(b.map(x => [x.onPO, x.toOrder]), [[4, 0], [2, 0]]);
acc["P1:0"] = 6; /* half of the clubbed line received */
b = F.reqBal(r122);
assert.equal(b[0].onPO, 6); assert.equal(b[0].recv, 3); assert.equal(b.find(x => x.i === 2).onPO, 4);
// qty cut on the PO after clubbing: every request gets its share of the cut
saved[0].lines[0].qty = 6; delete acc["P1:0"];
assert.deepEqual(F.reqBal(r121).map(x => x.onPO), [2, 1]);
assert.equal(F.lnJob(saved[0].lines[0], po), "ZT2350 (3) + ZT2364 (3)");
saved[0].lines[0].qty = 12;
// split back gives the original lines
const U = F.unclubLine(C[0], po);
assert.deepEqual(U.map(l => [l.qty, l.rqNo, l.rq, l.job, l.remark]), [[4, "121", 0, "ZT2350", ""], [6, "122", 0, "ZT2364", "Urgent"], [2, "121", 1, "ZT2350", ""]]);
assert.equal(U.some(l => l.src || l.jobs), false);
console.log("clubpo: ok");
