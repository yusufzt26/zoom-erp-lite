// node test/newparty.test.mjs : new suppliers (Purchase / Store) wait for Admin or Director, new customers (Sales) wait for Admin (owner 2026-12-28)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const a = app.indexOf("const NP_BOSS="), b = app.indexOf("const npToMe=");
assert.ok(a > 0 && b > a, "new party block");
const src = app.slice(a, app.indexOf("\n", b));
const mk = new Function("ctx", `let {me,suppliers,customers,toasts,saved}=ctx;const isRole=(...r)=>!!me&&r.includes(me.role);const key=s=>String(s||"").toUpperCase().replace(/\\s+/g,"");
  const supOf=n=>suppliers.find(x=>key(x.name)===key(n));const custByName=n=>customers.find(x=>key(x.name)===key(n));const toast=t=>toasts.push(t);
  const saveSups=()=>saved.push("sup"),saveCusts=()=>saved.push("cust"),renderSups=()=>{},renderMastCusts=()=>{},renderSales=()=>{},renderBadges=()=>{},renderTodo=()=>{},can=()=>false,partyOpts=()=>"";
  const $=()=>({hidden:true}),esc=s=>String(s),dmy=s=>s,curPlant="P2",document={addEventListener(){}};let zAskWhy=async()=>"duplicate";
  ${src}
  return {setMe:u=>{me=u},npNew,npGate,npWait,npRej,npChip,npToMe,npDecide,npBoss};`);
const ctx = { me: { name: "SHUBHAM", role: "Purchase" }, suppliers: [{ name: "OLD STEEL" }], customers: [{ name: "OLD CUST" }], toasts: [], saved: [] };
const N = mk(ctx);
// old parties (no apr) count as approved
assert.equal(N.npGate("sup", "OLD STEEL", "x"), true);
assert.equal(N.npGate("cust", "OLD CUST", "x"), true);
// Purchase adds a supplier: waits
const s = N.npNew("sup", { name: "NEW TOOLS" }); ctx.suppliers.push(s);
assert.equal(s.apr.st, "wait"); assert.equal(s.apr.by, "SHUBHAM"); assert.equal(s.apr.k, "sup"); assert.equal(s.apr.pl, "P2");
assert.ok(N.npChip(s).includes("Waiting for Admin or Director") && !N.npChip(s).includes("data-npok"), "chip, no approve button for Purchase");
assert.equal(N.npGate("sup", "NEW TOOLS", "Approve this PO"), false, "PO with it cannot be approved yet");
// Sales adds a customer: waits for Admin only
N.setMe({ name: "SOHEB", role: "Sales" });
const c = N.npNew("cust", { name: "NEW CUST" }); ctx.customers.push(c);
assert.ok(N.npWait(c)); assert.ok(N.npChip(c).includes("Waiting for Admin<"));
assert.equal(N.npGate("cust", "NEW CUST", "Save the Sales order"), false);
// a Director approves suppliers but not customers
N.setMe({ name: "DIR", role: "Director" });
assert.equal(N.npBoss("sup"), true); assert.equal(N.npBoss("cust"), false);
assert.deepEqual(N.npToMe().map(([k, x]) => k + ":" + x.name), ["sup:NEW TOOLS"]);
// an Admin adding a party: no approval needed
N.setMe({ name: "YUSUF", role: "Admin" });
assert.equal(N.npNew("sup", { name: "BY ADMIN" }).apr, undefined);
assert.deepEqual(N.npToMe().map(([k, x]) => k + ":" + x.name), ["sup:NEW TOOLS", "cust:NEW CUST"]);
assert.ok(N.npChip(s).includes('data-npok="sup"'), "Admin sees Approve / Reject");
// Admin approving the PO approves the supplier on the way
assert.equal(N.npGate("sup", "NEW TOOLS", "Approve this PO"), true); assert.equal(s.apr.st, "ok"); assert.equal(s.apr.okBy, "YUSUF");
// reject = inactive, kept, cannot be used
N.npDecide("cust", c, false, "duplicate of OLD CUST");
assert.ok(N.npRej(c)); assert.equal(c.active, "No"); assert.ok(ctx.customers.includes(c), "kept, not deleted");
assert.equal(N.npGate("cust", "NEW CUST", "x"), false);
assert.equal(N.npToMe().length, 0);
// wiring in the app
assert.ok(app.includes('if(!npGate("sup",po.sup,"Approve this PO"))return;'), "single PO approve");
assert.ok(app.includes('L=L0.filter(s=>npGate("sup",s.sup,"Approve the PO"))'), "bulk PO approve");
assert.ok(app.includes('if(["so","dc","inv"].includes(t)&&!npGate("cust",x.cust,`Save the ${SD[t].name}`))return;'), "SO / challan / invoice");
assert.ok(app.includes('suppliers.push(npNew("sup",{name:po.sup'), "supplier typed on a PO");
assert.ok(app.includes('if(!x){if(NP_T[kind])npNew(kind,r);A.push(r)}'), "+ New pop-up");
assert.ok((app.match(/customers\.push\(npNew\("cust"/g) || []).length >= 6, "every place a customer is added by hand");
assert.ok(app.includes('has("grn.create")||has("rgp.create"),save:()=>{saveSups()'), "Store may add suppliers");
assert.ok(app.includes('["#rg-party","sup"]'), "+ New supplier on returnable challan");
assert.ok(app.includes('["np","🏷️ New parties"]'), "To approve tab");
assert.ok(app.includes('<option value="wait">Waiting for approval</option>'), "filter");
console.log("newparty ok");
// phone / Telegram alert (owner 2026-12-28 "Yes" to an alert for the approvers)
const { alertsFor, ALERTS, wants } = await import("../netlify/telegram.mjs");
const { ALERT_VIEW } = await import("../netlify/push.mjs");
const md = { users: [{ name: "YUSUF", role: "Admin" }, { name: "SOHAIL", role: "Admin" }, { name: "DIRK", role: "Director" }, { name: "SHUBHAM", role: "Purchase" }, { name: "SOHEB", role: "Sales" }] };
const W = (k, by, x = {}) => ({ k, st: "wait", by, at: "2026-12-28T10:00:00Z", pl: "P2", ...x });
let al = alertsFor("suppliers", null, { name: "SHREE GANESH TOOLS", gstin: "27abcde1234f1z5", city: "Bhosari", apr: W("sup", "SHUBHAM") }, md, "SHUBHAM");
assert.equal(al.length, 1); assert.equal(al[0].k, "party_new"); assert.deepEqual(al[0].to.sort(), ["DIRK", "SOHAIL", "YUSUF"]);
assert.ok(al[0].text.includes("New supplier SHREE GANESH TOOLS") && al[0].text.includes("27ABCDE1234F1Z5") && al[0].text.includes("Added by SHUBHAM"));
al = alertsFor("customers", null, { name: "PRIME AUTO", apr: W("cust", "SOHEB") }, md, "SOHEB");
assert.deepEqual(al[0].to.sort(), ["SOHAIL", "YUSUF"], "customers: Admin only");
const wait = { name: "X", apr: W("sup", "SHUBHAM") };
assert.equal(alertsFor("suppliers", wait, { name: "X", city: "Pune", apr: W("sup", "SHUBHAM") }, md, "SHUBHAM").length, 0, "edit while waiting: no second alert");
assert.equal(alertsFor("suppliers", null, { name: "OLD" }, md, "YUSUF").length, 0, "no apr: no alert");
al = alertsFor("suppliers", wait, { name: "X", apr: W("sup", "SHUBHAM", { st: "ok", okBy: "YUSUF" }) }, md, "YUSUF");
assert.equal(al.length, 1); assert.equal(al[0].k, "my_party"); assert.deepEqual(al[0].to, ["SHUBHAM"]); assert.ok(al[0].text.includes("Approved by YUSUF"));
al = alertsFor("suppliers", wait, { name: "X", apr: W("sup", "SHUBHAM", { st: "no", okBy: "YUSUF", why: "duplicate" }) }, md, "YUSUF");
assert.ok(al[0].text.includes("Rejected by YUSUF: duplicate"));
assert.equal(wants(md.users[0], {}, "party_new"), true, "Admin gets it by default");
assert.ok(ALERTS.some((a) => a.k === "party_new") && ALERT_VIEW.party_new === "todo" && ALERT_VIEW.my_party);
const api = readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8");
assert.ok(api.includes('["suppliers", "customers", "reqs", "saved"') && api.includes("'plans','suppliers','customers')"), "api watches suppliers + customers");
console.log("newparty alerts ok");
