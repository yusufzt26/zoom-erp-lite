// node test/budjwhead.test.mjs : owner 2026-12-14: "this job work is part of vmc machining, read the job work type from po and match it to the heading of budget".
// Outside job work POs go to the budget heading set per process in Masters > Outside job work processes (default from the name: VMC -> the VMC in-house line),
// count in that in-house line's actual, and no longer raise "bought with no budget".
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => { const i = app.indexOf(a), k = app.indexOf(b, i); assert.ok(i >= 0 && k > i, a); return app.slice(i, k) };
const line = a => cut(a, "\n");
const code = [cut("function budSvcHead(l)", "/* every (project, heading)"), line("function budRows(j,C)"), cut("function budRows(j,C)", "function budSum(").split("\n")[1],
  line("const budXKey="), cut("function budXShop(j,x)", "const budXFixOk="), line("const budXNoAct="), cut("function budNowLvl(", "function budAFix(")].join("\n");
const key = s => String(s || "").trim().toUpperCase();
const BUD_IH = ["Design", "VMC", "Grinding", "Child parts suiting", "Assembly", "Overheads", "Profit"];
const BUD_SUG = [["Raw material", "Raw material"], ["Hardening", "Job work"], ["Surface grinding", "Job work"], ["Pre-machining (excluding grinding)", "Job work"]];
const S = { M: {}, C: { by: new Map() } };
const f = new Function("key", "M", "jpList", "BUD_IH", "BUD_SUG", "BUD_OTHER", "budHeads", "reqs", "poReqNos", "budCalc", "mRate",
  code + "\nreturn {jpHead0,jpHead,budSvcHead,budHeadOf,budIHLine,budRows,budXAct,budNowLvl};");
const jp = [{ name: "VMC Job work" }, { name: "Hardening" }, { name: "Wire cut" }, { name: "Gun drilling", head: "Tools & cutters" }, { name: "EDM", head: "" }];
const B = f(key, S.M, () => jp, BUD_IH, BUD_SUG, "Other", () => ["Raw material", "Hardening", "Surface grinding", "Pre-machining (excluding grinding)", "Tools & cutters", "Job work"],
  [], () => [], () => S.C, () => 0);
// heading per process: default from the name, the master's choice wins, "" = by purchase type
assert.equal(B.budSvcHead({ cat: "Job work", proc: "VMC Job work" }), "VMC");
assert.equal(B.budSvcHead({ cat: "Job work", proc: "Hardening" }), "Hardening");
assert.equal(B.budSvcHead({ cat: "Job work", proc: "Gun drilling" }), "Tools & cutters");
assert.equal(B.budHeadOf({}, { cat: "Job work", proc: "EDM", desc: "EDM of VMC core" }), "Job work", "'' = purchase type even if the text says VMC");
assert.equal(B.budHeadOf({}, { cat: "Job work", proc: "Wire cut" }), "Job work");
assert.equal(B.budSvcHead({ cat: "Job work", desc: "VMC Job work of mould base" }), "VMC", "no process: from the text");
assert.equal(B.budSvcHead({ cat: "Tools & cutters", desc: "VMC cutter" }), "", "only job work lines");
assert.equal(B.budSvcHead({ pm: { k: "m" } }), "Pre-machining (excluding grinding)");
// the J/2609 case: ZT2410 has a VMC in-house line of 45,300 and no purchase heading for it
const j = { no: "ZT2410", bud: { "Raw material": 110000 }, budX: [{ h: "VMC", amt: 45300, hrs: "" }, { h: "Overheads", amt: 7000 }], ops: [] };
assert.equal(B.budIHLine(j, "VMC"), j.budX[0]); assert.equal(B.budIHLine(j, "Hardening"), null); assert.equal(B.budIHLine(j, "Overheads"), null);
S.C.by.set("ZT2410", { VMC: { ap: 40000, pend: 5000, st: 0, dn: 0 }, "Raw material": { ap: 1000, pend: 0, st: 0, dn: 0 } });
const R = B.budRows(j, S.C);
assert.ok(!R.some(r => r.h === "VMC"), "VMC job work is not a purchase row without budget");
const a = B.budXAct(j, j.budX[0], S.C); assert.equal(a.amt, 40000); assert.equal(a.out, 40000); assert.equal(a.pend, 5000);
assert.equal(B.budXAct(j, j.budX[1], S.C).out, undefined, "overheads get nothing");
assert.deepEqual(B.budNowLvl(j, "VMC", S.C), { bu: 45300, now: 40000, pct: 88, lvl: 0 });
S.C.by.get("ZT2410").VMC.ap = 42000; assert.equal(B.budNowLvl(j, "VMC", S.C).lvl, 90);
// a project with no VMC line keeps it as a row with no budget (nothing is lost)
const j2 = { no: "ZT2405", bud: { "Raw material": 1 }, budX: [], ops: [] }; S.C.by.set("ZT2405", { VMC: { ap: 40000, pend: 0, st: 0, dn: 0 } });
assert.ok(B.budRows(j2, S.C).some(r => r.h === "VMC" && r.ap === 40000)); assert.equal(B.budNowLvl(j2, "VMC", S.C).lvl, 100);
// a line called "VMC hours" also takes it
const j3 = { no: "ZT2411", bud: { x: 1 }, budX: [{ h: "VMC hours", amt: 1000 }], ops: [] }; assert.equal(B.budIHLine(j3, "VMC"), j3.budX[0]);
// wiring
assert.ok(app.includes('return H.filter(h=>!budIHLine(j,h)).map(h=>{'), "budRows leaves out in-house headings");
assert.ok(app.includes("const xl=budIHLine(j,x.h),bu=xl?+xl.amt||0:+j.bud[x.h]||0"), "approval alert checks the in-house line");
assert.ok(app.includes("return A.length?budAFix(p,A)"), "old Job work alerts are checked again");
assert.ok(app.includes('data-jf="head"') && app.includes('+ New heading…'), "Masters pick + new heading");
console.log("budget job work heading ok");
