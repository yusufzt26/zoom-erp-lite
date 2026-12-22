// node test/shoppc.test.mjs : SHOP PC (owner 2026-12-17): one shared ERP login per department + plant (Users & rights job "Shop PC") for people
// with no ERP login. It opens only /floor: each person taps their name (no PIN, owner picked "B. Name only") and sees only their own machine jobs
// and plan steps with Start / Stop. VMC people only once the HOD marked them At work (or a punch-in reached the ERP). The login never gets ERP data.
// The API part runs on a real Postgres when ZPO_DB_URL is set (it wipes that database).
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { deptIs, whoIs, shopGate, isShopPc, SHOP_ROLE } from "../netlify/ess.mjs";
const rd = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const app = rd("../app.html"), floor = rd("../public/floor.html"), api = rd("../netlify/functions/api.mjs"), toml = rd("../netlify.toml");

// pure rules
assert.equal(SHOP_ROLE, "Shop PC"); assert.ok(isShopPc({ role: "Shop PC" })); assert.ok(!isShopPc({ role: "Staff" })); assert.ok(!isShopPc(null));
assert.ok(deptIs("VMC", "vmc")); assert.ok(deptIs("Tool Room", "TOOL ROOM ASSEMBLY")); assert.ok(deptIs("QC", "Quality")); assert.ok(!deptIs("VMC", "QC")); assert.ok(!deptIs("", "VMC"));
const E = [{ name: "Durgesh Yadav" }, { name: "Ranjan Kumar" }, { name: "Dinesh Patil" }, { name: "Dinesh More" }];
assert.ok(whoIs("Durgesh Yadav", E[0], E)); assert.ok(whoIs("durgesh", E[0], E), "first name alone, only one Durgesh");
assert.ok(!whoIs("Dinesh", E[2], E), "two Dineshes: first name alone is not enough"); assert.ok(whoIs("Dinesh Patil", E[2], E));
assert.ok(!whoIs("Ranjan", E[0], E)); assert.ok(!whoIs("", E[0], E)); assert.ok(!whoIs("Durgesh Singh", E[0], E), "different surname");
assert.equal(shopGate({ vis: [{ mac: "VMC 3", why: "hod" }], lock: [] }, { dept: "VMC" }, "VMC").ok, true);
let g = shopGate({ vis: [], lock: [{ mac: "VMC 3" }] }, { dept: "VMC" }, "VMC"); assert.equal(g.ok, false); assert.match(g.why, /HOD to mark you at work/);
g = shopGate({ vis: [], lock: [], next: { mac: "VMC 3", s: "20:00" } }, { dept: "VMC" }, "VMC"); assert.equal(g.ok, false); assert.match(g.why, /starts at 20:00/);
assert.equal(shopGate(null, { dept: "VMC" }, "VMC").ok, false, "VMC person with no machine this shift");
assert.equal(shopGate(null, { dept: "Tool room" }, "Tool room").ok, true, "other departments are open");

// ERP: the job in Users & rights, no rights, login goes to /floor
assert.ok(app.includes('const SHOP_PC="Shop PC";ROLE_RIGHTS[SHOP_PC]=[];'));
assert.ok(app.includes('>Shop PC</option></select><button class="btn primary" type="submit">Add</button>'), "Add user form");
assert.ok(app.includes('"Director","Admin",SHOP_PC];'), "Edit user jobs");
assert.ok(app.includes('if(j.floor){try{localStorage.setItem("zfl:token",j.token);localStorage.removeItem("zpo:token")}catch(e){}location.replace("/floor");return}'));
assert.ok(app.includes('s.stBy=(a.n||"")+(a.via?" (on "+a.via+")":"")'), "HOD sees the PC it was pressed on");
assert.ok(app.includes('data-pplm="done" data-pp="${esc(p.id)}" data-ps="${esc(s.id)}" title="Confirm the step is finished">✓ Done</button>'), "HOD confirms a stopped plan step");
// server: the login reaches only floor/*
assert.ok(api.includes('if (isShopPc(u)) { if (path.startsWith("floor/")) return await ESS().shop(u, path, m, req, url);'));
assert.ok(api.includes('return json({ error: "This is a shop PC login: open the shop floor page", floor: true }, 403); } }'));
// the page
assert.ok(toml.includes('from = "/floor"') && toml.includes('to = "/floor.html"'));
assert.ok(floor.includes('idle.h=setTimeout(()=>{if(ME){names();'), "back to names after 60 s");
assert.ok(floor.includes('setInterval(()=>{if(TOK&&!ME&&N&&!document.hidden)names(true)},120000)'), "names refresh every 2 min, never faster than 45 s");
assert.ok(!/setInterval\([^)]*api\(/.test(floor));

if (!process.env.ZPO_DB_URL) { console.log("shoppc ok (pure part; set ZPO_DB_URL for the API part)"); process.exit(0); }
const pg = (await import("pg")).default;
const db = new pg.Pool({ connectionString: process.env.ZPO_DB_URL });
const sql = (t, p) => db.query(t, p).then((r) => r.rows);
const dir = new URL("../netlify/database/migrations/", import.meta.url);
await sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
for (const f of readdirSync(dir).sort()) await sql(readFileSync(new URL(f, dir), "utf8"));
const put = (coll, id, data) => sql("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES($1,$2,$3,nextval('rev_seq'),currval('rev_seq'),'t') ON CONFLICT (coll,id) DO UPDATE SET data=EXCLUDED.data,deleted=FALSE", [coll, id, JSON.stringify(data)]);
const masters = { users: [{ name: "Yusuf", role: "Admin" }, { name: "VMC-PC", role: "Shop PC", dept: "VMC", plant: "P1" }, { name: "TOOL-PC", role: "Shop PC", dept: "Tool room", plant: "P1" }, { name: "NODEPT", role: "Shop PC" }],
  depts: [{ name: "VMC" }, { name: "Tool room" }], projects: [], plants: [{ id: "P1", name: "Plant 1" }, { id: "P2", name: "Plant 2" }] };
await put("masters", "_", masters);
const tok = {}; for (const n of ["Yusuf", "VMC-PC", "TOOL-PC", "NODEPT"]) { await sql("INSERT INTO logins(name,pass_hash) VALUES($1,'x')", [n]); tok[n] = "t-" + n; await sql("INSERT INTO sessions(token_hash,name,expires_at) VALUES($1,$2,NOW()+interval '1 day')", [(await import("node:crypto")).createHash("sha256").update(tok[n]).digest("hex"), n]); }
// people: two VMC operators (one marked at work), one VMC operator of Plant 2, one who left, two tool makers
const ist = new Date(Date.now() + 330 * 60000), D = ist.toISOString().slice(0, 10), H = ist.getUTCHours();
for (const [id, name, dept, plant, extra] of [["E1", "Ravi Patil", "VMC", "P1"], ["E2", "Sagar More", "VMC", "P1"], ["E3", "Amit Jain", "VMC", "P2"], ["E4", "Old Man", "VMC", "P1", { status: "Left" }], ["E5", "Durgesh Yadav", "Tool room", "P1"], ["E6", "Ranjan Kumar", "Tool room", "P1"]])
  await put("emps", id, { name, code: id, dept, plant, ...(extra || {}) });
// the machine plan copy: one whole-day shift so the test runs at any hour
await put("opj", "plan-P1", { id: "plan-P1", plant: "P1", sh: [["Day", "00:00", "23:59"]], d: { [D]: [
  { mac: "VMC 3", k: 0, n: "Ravi Patil", eid: "E1", v: 1, J: [{ p: "ZT1", pl: "CORE", op: "VMC finishing", h: 6, sid: "s1", al: 1 }] },
  { mac: "VMC 4", k: 0, n: "Sagar More", eid: "E2", v: 1, J: [{ p: "ZT1", pl: "CAVITY", op: "VMC roughing", h: 4, sid: "s2", al: 1 }] }] } });
await put("opj", `w|${D}|0|E1`, { eid: "E1", n: "Ravi Patil", date: D, k: 0, plant: "P1", at: new Date().toISOString(), by: "VMC HOD" });
await put("plans", "ZT1", { id: "ZT1", plant: "P1", steps: [
  { id: "s1", op: "VMC finishing", plate: "CORE", mac: "VMC 3", dept: "VMC", ps: D },
  { id: "s2", op: "VMC roughing", plate: "CAVITY", mac: "VMC 4", dept: "VMC", ps: D },
  { id: "t1", op: "Fitting", plate: "CORE", dept: "Tool room", who: "Durgesh", ps: D, hrs: "8" },
  { id: "t2", op: "Assembly", dept: "Tool room", who: "Ranjan Kumar", ps: "2099-01-01" },
  { id: "t3", op: "Polishing", dept: "Tool room", who: "Durgesh Yadav", ps: D, done: D }] });
await put("plans", "ZT9", { id: "ZT9", plant: "P1", shut: { by: "x", at: D }, steps: [{ id: "z1", op: "Fitting", dept: "Tool room", who: "Durgesh", ps: D }] });
const API = (await import("../netlify/functions/api.mjs")).default;
const call = async (who, p, body) => { const r = await API(new Request("http://x/api/" + p, { method: body ? "POST" : "GET", headers: { authorization: "Bearer " + tok[who], "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined })); return { s: r.status, j: await r.json() }; };

// the shop PC login gets no ERP data at all
let r = await call("VMC-PC", "sync?since=0"); assert.equal(r.s, 403); assert.equal(r.j.floor, true); assert.equal(r.j.records, undefined);
assert.equal((await call("VMC-PC", "sync", { changes: [{ coll: "pos", id: "1", data: {} }] })).s, 403, "and cannot write");
assert.equal((await call("VMC-PC", "esslogins")).s, 403);
assert.equal((await call("Yusuf", "floor/names")).s, 404, "a normal login has no floor page");
assert.equal((await call("NODEPT", "floor/names")).s, 400, "no department");
// names: own department + plant, working only; the VMC operator not marked at work is grey
r = await call("VMC-PC", "floor/names"); assert.equal(r.s, 200); assert.equal(r.j.dept, "VMC"); assert.equal(r.j.plant, "Plant 1");
assert.deepEqual(r.j.people.map((p) => p.name), ["Ravi Patil", "Sagar More"]);
const [ravi, sagar] = r.j.people; assert.equal(ravi.ok, true); assert.equal(ravi.mac, "VMC 3"); assert.equal(sagar.ok, false); assert.match(sagar.why, /HOD/);
// only their own jobs; the grey name cannot be opened or used
r = await call("VMC-PC", "floor/jobs?eid=E1"); assert.equal(r.s, 200); assert.deepEqual(r.j.mjob.vis[0].J.map((j) => j.sid), ["s1"]); assert.deepEqual(r.j.steps, []);
assert.equal((await call("VMC-PC", "floor/jobs?eid=E2")).s, 403); assert.equal((await call("VMC-PC", "floor/act", { eid: "E2", sid: "s2", act: "start" })).s, 403);
assert.equal((await call("VMC-PC", "floor/jobs?eid=E3")).s, 403, "other plant"); assert.equal((await call("VMC-PC", "floor/jobs?eid=E5")).s, 403, "other department");
assert.equal((await call("VMC-PC", "floor/act", { eid: "E1", sid: "s2", act: "start" })).s, 400, "someone else's job");
// Start then Stop (finished): saved apart from the plan with the PC's name, like MY ZT
assert.equal((await call("VMC-PC", "floor/act", { eid: "E1", sid: "s1", act: "start" })).s, 200);
let a = (await sql("SELECT data,updated_by FROM records WHERE coll='opj' AND id='a|s1'"))[0]; assert.equal(a.data.eid, "E1"); assert.equal(a.data.via, "VMC-PC"); assert.equal(a.data.mac, "VMC 3"); assert.ok(a.data.st); assert.match(a.updated_by, /VMC-PC for Ravi Patil/);
assert.equal((await call("VMC-PC", "floor/act", { eid: "E1", sid: "s1", act: "start" })).s, 400, "already started");
// Hold (owner 2026-12-22): reason needed, held job shows its reason, Start again resumes
assert.equal((await call("VMC-PC", "floor/act", { eid: "E1", sid: "s1", act: "hold", why: " " })).s, 400, "hold needs a reason");
assert.equal((await call("VMC-PC", "floor/act", { eid: "E1", sid: "s1", act: "hold", why: "Waiting for cutter" })).s, 200);
assert.equal((await call("VMC-PC", "floor/act", { eid: "E1", sid: "s1", act: "hold", why: "again" })).s, 400, "already on hold");
let hj = (await call("VMC-PC", "floor/jobs?eid=E1")).j.mjob.vis[0].J[0]; assert.equal(hj.st, "run"); assert.equal(hj.hold.why, "Waiting for cutter");
assert.equal((await call("VMC-PC", "floor/act", { eid: "E1", sid: "s1", act: "start" })).s, 200, "Start again after a hold");
hj = (await call("VMC-PC", "floor/jobs?eid=E1")).j.mjob.vis[0].J[0]; assert.equal(hj.hold, undefined);
a = (await sql("SELECT data FROM records WHERE coll='opj' AND id='a|s1'"))[0].data; assert.equal(a.ph, undefined); assert.ok(a.re && a.re.of);
assert.equal((await call("VMC-PC", "floor/act", { eid: "E1", sid: "s1", act: "hold", why: "Power cut" })).s, 200);
assert.equal((await call("VMC-PC", "floor/act", { eid: "E1", sid: "s1", act: "done", run: "5.5", set: "1" })).s, 200);
a = (await sql("SELECT data FROM records WHERE coll='opj' AND id='a|s1'"))[0].data; assert.equal(a.dn.act, "5.5"); assert.equal(a.dn.set, "1");
assert.equal((await call("VMC-PC", "floor/jobs?eid=E1")).j.mjob.vis[0].J[0].st, "said");
// the HOD marks Sagar at work: his name opens
await put("opj", `w|${D}|0|E2`, { eid: "E2", date: D, k: 0, plant: "P1", at: new Date().toISOString(), by: "VMC HOD" });
assert.equal((await call("VMC-PC", "floor/names")).j.people[1].ok, true);
// tool room: no machine, plan steps with their name (first name when unique), open, due by tomorrow, not in a closed plan
r = await call("TOOL-PC", "floor/names"); assert.deepEqual(r.j.people.map((p) => [p.name, p.ok]), [["Durgesh Yadav", true], ["Ranjan Kumar", true]]);
r = await call("TOOL-PC", "floor/jobs?eid=E5"); assert.deepEqual(r.j.steps.map((s) => s.sid), ["t1"]); assert.equal(r.j.steps[0].h, 8); assert.equal(r.j.mjob, null);
assert.deepEqual((await call("TOOL-PC", "floor/jobs?eid=E6")).j.steps, [], "Ranjan's step starts in 2099");
assert.equal((await call("TOOL-PC", "floor/act", { eid: "E5", sid: "t1", act: "start" })).s, 200);
a = (await sql("SELECT data FROM records WHERE coll='opj' AND id='a|t1'"))[0].data; assert.equal(a.p, "ZT1"); assert.equal(a.via, "TOOL-PC"); assert.equal(a.op, "Fitting");
assert.equal((await call("TOOL-PC", "floor/jobs?eid=E5")).j.steps[0].st, "run");
assert.equal((await call("TOOL-PC", "floor/act", { eid: "E6", sid: "t1", act: "done" })).s, 400, "Ranjan cannot stop Durgesh's step");
assert.equal((await call("TOOL-PC", "floor/act", { eid: "E5", sid: "t1", act: "done" })).s, 200);
assert.equal((await call("TOOL-PC", "floor/jobs?eid=E5")).j.steps[0].st, "said");
// logout works for the shop PC; the token is gone after
assert.equal((await call("TOOL-PC", "logout", {})).s, 200); assert.equal((await call("TOOL-PC", "floor/names")).s, 401);
await db.end();
console.log("shoppc ok");
