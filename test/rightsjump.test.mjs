// node test/rightsjump.test.mjs : Users & rights stays on the person picked after a cloud sync of Masters, and ticks never land on someone else
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(app.includes("const rUserFix=()=>{if(rUser&&!M.users.includes(rUser)){const n=rUser.name;rUser=M.users.find(u=>u.name===n)||null}return rUser};"), "finds the same person again by name after Masters is replaced");
assert.ok(app.includes("rUserFix();if(!rUser)rUser=M.users[0];if(!rUser)return;"), "redraw keeps the picked person");
assert.ok(!app.includes("if(!rUser||!M.users.includes(rUser))rUser=M.users[0]"), "old jump to the first user is gone");
assert.ok(app.includes("const rUserOk=()=>"), "check before any change");
assert.ok(app.includes('if(!k&&!row&&!grp)return;if(!rUserOk())return;'), "tick checks the person first");
assert.ok(app.includes('$("#btn-r-reset").onclick=()=>{if(!rUserOk())return;'), "reset checks the person first");
assert.ok(app.includes('if(!b||!rUserOk())return;'), "same-in-both-plants checks the person first");
// behaviour: same logic run on a copied Masters
const M = { users: [{ name: "Yusuf", role: "Admin" }, { name: "DEEPU", role: "Department head" }] };
let rUser = M.users[1];
const rUserFix = () => { if (rUser && !M.users.includes(rUser)) { const n = rUser.name; rUser = M.users.find((u) => u.name === n) || null } return rUser };
const d = JSON.parse(JSON.stringify(M)); Object.keys(M).forEach((x) => delete M[x]); Object.assign(M, d);
assert.equal(rUserFix().name, "DEEPU"); assert.ok(M.users.includes(rUser), "now points at the new object, so ticks are saved");
M.users = M.users.filter((u) => u.name !== "DEEPU"); assert.equal(rUserFix(), null, "removed person: no silent switch");
console.log("rightsjump ok");
