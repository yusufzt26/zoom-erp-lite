// node test/help.test.mjs : Help answers (public/help.js), their search, the server helpers (netlify/help.mjs) and the wiring in the ERP and MY ZT
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import "../public/help.js";
import { cleanQ, cleanAns, qKey, helpApi } from "../netlify/help.mjs";

const H = globalThis.ZTHELP;
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");

// every answer is complete, ids are unique, and each "open" button names a real screen / tab
const ids = new Set();
const VIEWS = JSON.parse(app.match(/const views=(\[[^\]]+\])/)[1]);
for (const m of app.matchAll(/views\.push\("(\w+)"\)/g)) VIEWS.push(m[1]); // pages registered next to their own code
const MYTABS = ["home", "pay", "apply", "kz", "mnt", "att", "news", "more"];
for (const x of H.list) {
  assert.ok(x.id && !ids.has(x.id), "id " + x.id); ids.add(x.id);
  assert.ok(["erp", "my", "both"].includes(x.app), x.id);
  assert.ok(x.t && x.sec && Array.isArray(x.s) && x.s.length, x.id);
  if (x.go) {
    if (x.app === "my") { assert.ok(MYTABS.includes(x.go[0]), x.id + " tab"); if (x.go[0] === "apply" && x.go[1]) assert.ok(["leave", "short", "gate", "ot", "adv"].includes(x.go[1]), x.id); }
    else { assert.ok(VIEWS.includes(x.go[0]), x.id + " view " + x.go[0]); if (x.go[1]) { const m = /^#([\w-]+)$/.exec(x.go[1]); if (m) assert.ok(app.includes(`id="${m[1]}"`), x.id + " button " + x.go[1]); } }
  }
  if (x.img) assert.ok(existsSync(new URL(`../public/help-img/${x.id}.jpg`, import.meta.url)), "screenshot " + x.id);
}
assert.ok(H.forApp("erp").length >= 60, "ERP answers");
assert.ok(H.forApp("my").length >= 15, "MY ZT answers");

// search finds the right answer first, with typos, short forms and local words
const first = (q, a = "erp") => (H.search(q, H.forApp(a))[0] || {}).id;
assert.equal(first("PO approve"), "po-approve");
assert.equal(first("payment request"), "petty-cash");
assert.equal(first("petty cash"), "petty-cash");
assert.equal(first("make grn"), "grn-new");
assert.equal(first("machine stoped"), "mnt-report");
assert.equal(first("add new employee"), "emp-new");
assert.equal(first("e way bill"), "irn");
assert.equal(first("chutti", "my"), "my-leave");
assert.equal(first("forgot pin", "my"), "my-login");
assert.equal(first("overtime", "my"), "my-ot");
// answers for the Dec-2026 changes: Settings drop-down, Back, left menu, usual vendors, receive back, PM upload, old imports, shifts
assert.equal(first("settings"), "erp-settings");
assert.equal(first("dark mode"), "erp-dark");
assert.equal(first("go back"), "erp-back");
assert.equal(first("left menu headings"), "erp-leftmenu");
assert.equal(first("enter new line description"), "erp-lines-keys");
assert.equal(first("usual vendor"), "rates-vendors");
assert.equal(first("receive back no service po"), "rgp-service-po");
assert.equal(first("search returnable challan"), "rgp");
assert.equal(first("upload pm schedule"), "mnt-pm-upload");
assert.equal(first("import old challans"), "import-old-dc");
assert.equal(first("old po received qty"), "import-old-po");
assert.equal(first("may come for night"), "att-grid");
assert.equal(first("page missing", "my"), "my-pages");
assert.equal(first("back", "my"), "my-back");
assert.deepEqual(H.search("zzqx foo", H.forApp("erp")), []);
assert.deepEqual(H.search("", H.forApp("erp")), []);
// answers the Admin adds are found the same way, only in their app
const add = [{ id: "a1", app: "my", sec: "Added by Admin", t: "Canteen menu for the week", k: "food lunch", s: ["Look at the notice board"] }];
assert.equal(first.call(null, "canteen lunch", "my") , "my-feedback"); // without the added answer
assert.equal(H.search("canteen lunch", H.forApp("my", add))[0].id, "a1");
assert.ok(!H.forApp("erp", add).some((x) => x.id === "a1"));
// **bold** only; everything else is escaped
assert.equal(H.fmt("Click **Save** <script>"), "Click <b>Save</b> &lt;script&gt;");
console.log("help library ok");

// server: questions and answers are cleaned
assert.ok(cleanQ({ q: " ab " }, "x", "erp").error);
const c = cleanQ({ q: "  How to   make\ngate pass for TRUCK?  ", view: "lv<script>" }, "Ravi", "my");
assert.equal(c.q, "How to make gate pass for TRUCK?"); assert.equal(c.key, "how to make gate pass for truck"); assert.equal(c.app, "my"); assert.equal(c.view, "lvscript");
assert.equal(qKey("Gate-pass!!"), "gate pass");
assert.ok(cleanAns({ t: "Hi", s: ["x"] }).error);
assert.ok(cleanAns({ t: "Good title", s: [] }).error);
const a = cleanAns({ t: "Truck gate pass", s: "1. Open Gate\n2) Write the truck No.\n\n", app: "both", go: ["lv", "#btn-lv-new\"><img", "Open"], id: "bad id" }).a;
assert.deepEqual(a.s, ["Open Gate", "Write the truck No."]); assert.equal(a.app, "both"); assert.deepEqual(a.go, ["lv", "", "Open"]); assert.equal(a.id, ""); assert.ok(a.added);
assert.equal(cleanAns({ t: "Truck gate pass", s: ["x"], go: ["javascript:alert(1)"] }).a.go, undefined);

// server: the same open question asked again counts up; only the Admin reads the list or adds answers
const rows = new Map(); let calls = [];
const fq = async (sql, p = []) => {
  calls.push(sql);
  if (/INSERT INTO records/.test(sql)) { rows.set(p[0] + "|" + p[1], { id: p[1], coll: p[0], data: JSON.parse(p[2]) }); return [{}]; }
  if (/UPDATE records SET data=NULL/.test(sql)) { rows.delete(p[0] + "|" + p[1]); return [{}]; }
  if (/count\(\*\)/.test(sql)) return [{ n: [...rows.values()].filter((r) => r.coll === "helpq" && r.data.status === "open").length }];
  if (/data->>'key'=\$1/.test(sql)) return [...rows.values()].filter((r) => r.coll === "helpq" && r.data.key === p[0] && r.data.status === "open").slice(0, 1);
  if (/coll='helpq' AND id=\$1/.test(sql)) return [...rows.values()].filter((r) => r.coll === "helpq" && r.id === p[0]);
  if (/coll='helpq'/.test(sql)) return [...rows.values()].filter((r) => r.coll === "helpq");
  if (/coll='helpadd'/.test(sql)) return [...rows.values()].filter((r) => r.coll === "helpadd");
  return [];
};
const json = (b, status = 200) => ({ status, body: b });
const req = (b) => ({ json: async () => b });
const api = helpApi({ q: fq, HIST: (s) => s, json, body: (r) => r.json() });
assert.equal((await api.erp("Niksal", false, "POST", req({ action: "ask", q: "visitor truck gate pass", view: "lv" }))).body.ok, true);
await api.erp("Store Keeper", false, "POST", req({ action: "ask", q: "Visitor truck gate-pass" }));
await api.emp({ name: "Ravi", code: "E7" }, "POST", req({ q: "canteen menu" }));
let qs = [...rows.values()].filter((r) => r.coll === "helpq");
assert.equal(qs.length, 2);
const truck = qs.find((r) => r.data.key === "visitor truck gate pass").data;
assert.equal(truck.n, 2); assert.deepEqual(truck.by, ["Niksal", "Store Keeper"]);
assert.equal(qs.find((r) => r.data.app === "my").data.by[0], "MY ZT: Ravi (E7)");
assert.equal((await api.erp("Niksal", false, "GET")).body.qs, undefined, "others do not get the questions");
assert.equal((await api.erp("Admin", true, "GET")).body.qs.length, 2);
assert.equal((await api.erp("Niksal", false, "POST", req({ action: "answer", answer: { t: "Truck gate pass", s: ["x"] } }))).status, 403);
const qid = qs.find((r) => r.data.key === "visitor truck gate pass").id;
const r = await api.erp("Admin", true, "POST", req({ action: "answer", answer: { t: "Gate pass for a visitor truck", s: ["Open Leave & gate pass"], app: "erp" }, close: [qid] }));
assert.equal(r.body.ok, true);
assert.equal(rows.get("helpq|" + qid).data.status, "answered");
assert.equal((await api.erp("Niksal", false, "GET")).body.add.length, 1);
assert.equal((await api.emp({ name: "Ravi" }, "GET")).body.add.length, 0, "ERP-only answer is not sent to MY ZT");
console.log("help server ok");

// wiring: kept out of /api/sync, routes in place, Help button in both apps, help.js in the build stamp
const apiSrc = readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8");
const essSrc = readFileSync(new URL("../netlify/ess.mjs", import.meta.url), "utf8");
assert.ok(/NOSYNC = \[[^\]]*"helpq", "helpadd"/.test(apiSrc));
assert.ok(apiSrc.includes('path === "help"') && essSrc.includes('path === "ess/help"'));
assert.ok(app.includes('<script src="/help.js" defer></script>') && app.includes('id="helpBtn"') && app.includes("function hlpOpen("));
assert.ok(my.includes('<script src="/help.js"></script>') && my.includes('id="hHelp"') && my.includes("data-hpopen"));
assert.ok(readFileSync(new URL("../build.sh", import.meta.url), "utf8").includes("public/help.js"));
console.log("help wiring ok");
