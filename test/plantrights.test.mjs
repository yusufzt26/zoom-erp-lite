// node test/plantrights.test.mjs : user rights can differ per plant (Users & rights > Rights for ... in <plant>); the plant picked at the top decides which rights apply
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i > 0 && j > i, "missing " + a); return app.slice(i, j) };
const core = cut("const baseRights=", "const ALIAS=");
const save = cut("const rSetBase=", "const rDone=");
const ALL_KEYS = ["po.view", "po.create", "po.edit", "po.delete", "req.view", "req.create", "users.view", "users.edit", "po.approve"];
const ROLE_RIGHTS = { Purchase: ["po.view", "po.create", "po.edit", "req.view", "req.create"], Admin: ALL_KEYS.slice() };
const PL = [{ id: "P1" }, { id: "P2" }];
const make = new Function("ALL_KEYS", "ROLE_RIGHTS", "plants", "seesBoth", "legToNew", "S",
  `let me=S.me,curPlant=S.cur;${core}${save}return{baseRights,pRightsOn,rightsIn,rightsOf,okPlants,rSave,set:(m,c)=>{me=m;curPlant=c}}`);
const R = make(ALL_KEYS, ROLE_RIGHTS, () => PL, (u) => u.plants !== "own", (a) => a, { me: null, cur: "" });

// no rights per plant: same rights everywhere (existing users are unchanged)
const u = { name: "Ravi", role: "Purchase", plant: "P1" };
assert.equal(R.pRightsOn(u), false);
assert.deepEqual(R.rightsOf(u, "P2"), ROLE_RIGHTS.Purchase);
// view only in plant 2
R.rSave(u, ["po.view", "req.view", "req.create"], "P2");
assert.ok(R.pRightsOn(u));
assert.deepEqual(u.prights.P1, ROLE_RIGHTS.Purchase);
assert.deepEqual(u.prights.P2, ["po.view", "req.view", "req.create"]);
assert.equal(u.rights, undefined, "base list = everything they have in any plant = job defaults, so no custom list");
assert.ok(R.rightsOf(u, "P1").includes("po.create"));
assert.ok(!R.rightsOf(u, "P2").includes("po.create"));
// for the signed-in person, the plant at the top decides
R.set(u, "P2"); assert.ok(!R.rightsOf(u).includes("po.create"));
R.set(u, "P1"); assert.ok(R.rightsOf(u).includes("po.create"));
// a plant with nothing ticked is closed to them
R.rSave(u, [], "P2"); assert.deepEqual(R.okPlants(u), ["P1"]);
// own plant only still wins
assert.deepEqual(R.okPlants({ ...u, plants: "own" }), ["P1"]);
// making the plants the same again goes back to one list
R.rSave(u, ROLE_RIGHTS.Purchase.slice(), "P2");
assert.equal(u.prights, undefined); assert.equal(R.pRightsOn(u), false);
// Admin always has every right in both plants
assert.equal(R.pRightsOn({ role: "Admin", prights: { P1: [], P2: [] } }), false);

// screens: plant picker beside the user, header without "All plants", PO approvers by the PO's plant
assert.ok(app.includes('<select id="r-plant"'));
assert.ok(app.includes("function plantHdrFix(){"));
assert.ok(app.includes('const a=poApprovers(p.plant||"P1");'));
assert.ok(app.includes("plantFix();views.forEach(v=>$(\"#tab-\"+v).hidden=!can(v));refreshWho();"));
console.log("plantrights ok");
