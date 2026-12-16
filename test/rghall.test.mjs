// node test/rghall.test.mjs : VMC roughing on every plate (owner 2026-12-16 "it is required plates, if not required planner will press cross mark and remove it").
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const grab = (name) => { const i = app.indexOf(name); assert.ok(i >= 0, name); return app.slice(i, app.indexOf("\n", i)); };
const key = (x) => String(x ?? "").trim().toLowerCase().replace(/\s+/g, " ");
// default "not needed" list has no roughing step for any plate
const plnoSrc = app.slice(app.indexOf("const PPL_PLNO0=") + "const PPL_PLNO0=".length, app.indexOf("/* machines used only for finishing")).trim().replace(/;$/, "");
const plno = eval("(" + plnoSrc + ")");
Object.values(plno).forEach((L) => assert.ok(!L.some((o) => /rough/i.test(o)), "no roughing in the default not-needed list"));
assert.ok(Object.values(plno).some((L) => L.includes("Side setting / Angular")), "Side setting list kept as it was");
// masters saved before the change: roughing dropped from plNo until saved again (rgAll)
const PPL_RGH = eval(grab("const PPL_RGH=").replace("const PPL_RGH=", "(").replace(/;$/, ")"));
const pplRghNo = eval(grab("const pplRghNo=").replace("const pplRghNo=", "(").replace(/;$/, ")"));
const old = { plNo: { "Top Plate": ["Roughing programming", "VMC roughing", "Rough grinding", "Side setting / Angular"], Spacer: ["VMC roughing", "Rough grinding", "Roughing programming"] } };
assert.deepEqual(pplRghNo(old), { "Top Plate": ["Side setting / Angular"] }, "old saved masters lose the roughing entries");
assert.deepEqual(pplRghNo(Object.assign({ rgAll: 1 }, old)), old.plNo, "masters saved after the change keep the planner's own list");
assert.ok(app.includes("return{tt,after,opTeam,plNo,rgAll:1,"), "saving masters marks them as after the change");
// live plans: Data check lists and adds; skips plates removed with ×, started, round parts and child parts
assert.ok(app.includes("function pplRghMiss(p,T)") && app.includes("/^Removed step VMC roughing · (.+)$/") && app.includes("function pplRghAdd(p,L,T)"), "missing-roughing check + add");
assert.ok(app.includes("${passBox}${fixBox}${vmcBox}${rghBox}") && app.includes('data-pplrgh=""') && app.includes("pplRghAll(t.dataset.pplrgh)"), "Data check box with Add buttons");
console.log("rghall ok");
