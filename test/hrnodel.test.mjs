// node test/hrnodel.test.mjs : only the Admin may delete HR records (screen and server); the background refresh leaves open HR forms and list boxes alone
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const api = readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8");
assert.ok(!app.includes('has("hr.delete")') && !app.includes('has("emp.delete")'), "HR delete buttons are not given by a right");
assert.ok(app.includes('const ed=has("emp.edit"),del=isRole("Admin");'), "Employee master Delete for the Admin only");
for (const k of ["if(dl&&isRole(\"Admin\")){const c=cash.find", "if(dl&&isRole(\"Admin\")){const e=emps.find", "if(h&&isRole(\"Admin\")){const[d,p]", "if(d.ntdel&&isRole(\"Admin\")){"]) assert.ok(app.includes(k), k);
assert.ok(/const HR_NODEL = new Set\(\[[^\]]*"emps"[^\]]*"cash"|const HR_NODEL = new Set\(\["cash", "emps"/.test(api), "server list of HR collections");
assert.ok(api.includes("const hrDelBlocked = (c) => !admin && !!c && !!c.deleted && HR_NODEL.has("), "server refuses HR deletes from non-admins");
assert.ok(api.includes("hrDelBlocked(c) || "), "blocked deletes are kept out of the fast save path");
const i = app.indexOf("function cloudRefresh(){"), body = app.slice(i, app.indexOf("function cloudStart(){", i));
for (const f of ["#empForm", "#essPanel", "#cashForm", "#advForm", "#kzOpen", "#pmForm"]) assert.ok(body.includes(`"${f}"`), `refresh waits while ${f} is open`);
assert.ok(body.includes("b.scrollTop=t;b.scrollLeft=l"), "list boxes keep their scroll after a refresh");
console.log("hrnodel ok");
