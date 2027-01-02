// node test/shoppc.test.mjs : SHOP PC (owner 2026-12-17): one shared ERP login per department + plant (Users & rights job "Shop PC") for people
// with no ERP login. It opens only /floor: each person taps their name (no PIN, owner picked "B. Name only") and sees only their own machine jobs
// and plan steps with Start / Stop. VMC people only once the HOD marked them At work (or a punch-in reached the ERP). The login never gets ERP data.
// The API part runs on a real Postgres when ZPO_DB_URL is set (it wipes that database).
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { deptIs, whoIs, shopGate, isShopPc, SHOP_ROLE, floorDash, floorWeek, floorFin, floorStepIn } from "../netlify/ess.mjs";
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

// graphs under the names (owner 2026-12-23, pictures 1, 3, 4; no Star of the week)
assert.equal(floorWeek("2026-12-23"), "2026-12-18", "week starts Friday"); assert.equal(floorWeek("2026-12-18"), "2026-12-18"); assert.equal(floorWeek("2026-12-24"), "2026-12-18");
assert.equal(floorFin({ done: "2026-12-20", doneBy: "Sheet import" }, null), "", "a sheet import is not a finish");
assert.equal(floorFin({ done: "2026-12-20" }, { dn: { at: "2026-12-19T15:00:00Z" } }), "2026-12-19", "the operator's Stop counts first (IST day)");
assert.equal(floorFin({ opDone: { at: "2026-12-21T20:00:00Z" } }, null), "2026-12-22", "after 18:30 UTC is the next IST day");
assert.ok(floorStepIn({ op: "VMC finishing", dept: "" }, "VMC")); assert.ok(floorStepIn({ op: "Side setting", dept: "Programming" }, "VMC"));
assert.ok(!floorStepIn({ op: "Finishing programming", mac: "VMC 3", dept: "CAM" }, "VMC")); assert.ok(floorStepIn({ op: "Fitting", dept: "Tool Room" }, "tool room"));
{
  const nowD = "2026-12-23", E1 = [{ id: "E1", name: "Ravi Patil", code: "E1" }, { id: "E2", name: "Sagar More", code: "E2" }];
  const st = (id, x) => ({ p: x.p || "ZT1", s: { id, ...x } });
  const steps = [st("a", { op: "VMC roughing", mac: "VMC 3", ps: nowD, pe: nowD, done: nowD, who: "Ravi Patil" }), st("b", { op: "VMC finishing", mac: "VMC 3", ps: nowD, pe: "2026-12-24" }),
    st("c", { op: "VMC roughing", mac: "VMC 4", ps: "2026-12-21", pe: "2026-12-22" }), st("d", { op: "VMC roughing", ps: "2026-11-01", pe: "2026-11-02" }),
    st("e", { op: "VMC finishing", ps: "2026-12-30", pe: "2026-12-31" }), st("f", { op: "Fitting", dept: "Tool Room", ps: nowD }),
    st("g", { op: "VMC roughing", ps: "2026-12-19", pe: "2026-12-18", done: "2026-12-19", who: "Sagar" }), st("h", { op: "VMC roughing", done: "2026-12-10" }),
    st("i", { op: "VMC roughing", ps: nowD, hold: 1 }), st("k", { op: "Ready for dispatch", dept: "Tool Room", p: "ZT2" })];
  const A = new Map([["b", { sid: "b", eid: "E1", st: { at: "x" } }], ["a", { sid: "a", eid: "E1", sh: "Night", dn: { at: "2026-12-23T05:00:00Z" } }]]);
  const rec = { sh: [["Day", "00:00", "23:59"]], d: { [nowD]: [{ mac: "VMC 3", k: 0, n: "Ravi Patil", eid: "E1", J: [{ p: "ZT1", pl: "CORE", op: "VMC finishing", sid: "b", h: 3 }] },
    { mac: "VMC 4", k: 0, n: "Sagar More", eid: "E2", J: [{ p: "ZT1", op: "VMC roughing", sid: "c", h: 2 }] }] } };
  const macs = [{ id: "M3", name: "VMC 3", type: "VMC" }, { id: "M4", name: "VMC 4", type: "VMC" }, { id: "M5", name: "VMC 5", type: "VMC" }, { id: "M6", name: "VMC 6", type: "VMC" }, { id: "G1", name: "Okamoto", type: "Grinder", dept: "Grinding" }, { id: "M7", name: "VMC 7", type: "VMC", status: "Scrapped" }];
  const mreqs = [{ mac: "M6", status: "Open", type: "Breakdown", prob: "Spindle noise", downFrom: "2026-12-23T09:20" }, { mac: "M5", status: "Open", type: "Service" }];
  const wk = { a: "2026-12-18", b: "2026-12-24", items: [{ no: "ZT1", day: "2026-12-22", act: "" }, { no: "ZT2", day: "2026-12-24", act: "2026-12-21" }, { no: "ZT3", day: "2026-12-24", rm: "rm" }] };
  const d = floorDash({ dep: "VMC", E: E1, steps, A, rec, macs, mreqs, wk, nowD, nowM: 600 });
  assert.deepEqual(d.today, { done: 1, run: 1, wait: 0, late: 1 }, "done today a, running b, late c (d too old, e later, g earlier, i on hold, f other dept)");
  assert.deepEqual(d.mac.map((m) => [m.m, m.st]), [["VMC 3", "r"], ["VMC 4", "w"], ["VMC 5", "f"], ["VMC 6", "x"]], "running / not started / free / under repair; scrapped + grinder left out");
  assert.equal(d.mac[0].n, "Ravi Patil"); assert.equal(d.mac[3].t, "Spindle noise"); assert.equal(d.mac[3].since, "09:20"); assert.equal(d.bench, null);
  assert.deepEqual(d.week.map((x) => [x.day, x.night]), [[0, 0], [1, 0], [0, 0], [0, 0], [0, 0], [0, 1], [0, 0]], "g day shift Sat, a night shift Wed; h before the week");
  assert.equal(d.night, true); assert.deepEqual(d.per.E1, { d: [0, 0, 0, 0, 0, 1, 0], on: 1, late: 0 }); assert.deepEqual(d.per.E2, { d: [0, 1, 0, 0, 0, 0, 0], on: 0, late: 1 }, "g: first name, finished after its planned end");
  assert.deepEqual(d.disp, { a: "2026-12-18", b: "2026-12-24", ready: 1, tot: 2, more: 0, L: [{ no: "ZT1", day: "2026-12-22", ok: false, late: true, left: 4 }, { no: "ZT2", day: "2026-12-24", ok: true, late: false, left: 0 }] }, "taken-off ZT3 not counted; VMC jobs left on ZT1 = b, c, d, e");
  const t = floorDash({ dep: "Tool Room", E: [{ id: "E5", name: "Durgesh Yadav" }], steps: steps.concat([st("m", { op: "Assembly", dept: "Tool Room", ps: "2026-12-20", pe: "2026-12-22", st: "2026-12-21", who: "Durgesh" })]), A: new Map(), rec: null, macs, mreqs, wk: null, nowD, nowM: 600 });
  assert.equal(t.mac, null, "no Tool Room machines"); assert.deepEqual(t.bench.L.map((b) => [b.p, b.done, b.tot, b.late, b.who.join()]), [["ZT1", 0, 2, true, "Durgesh"]], "ZT2 Ready for dispatch not due yet");
  assert.equal(t.disp, null); assert.deepEqual(t.today, { done: 0, run: 0, wait: 1, late: 1 });
}

// ERP: the job in Users & rights, no rights, login goes to /floor
assert.ok(app.includes('const SHOP_PC="Shop PC";ROLE_RIGHTS[SHOP_PC]=[];'));
assert.ok(app.includes('>Shop PC</option></select><button class="btn primary" type="submit">Add</button>'), "Add user form");
assert.ok(app.includes('"Director","Admin",SHOP_PC];'), "Edit user jobs");
assert.ok(app.includes('if(j.floor){try{localStorage.setItem("zfl:token",j.token);localStorage.removeItem("zpo:token")}catch(e){}location.replace("/floor");return}'));
assert.ok(app.includes('s.stBy=(a.n||"")+(a.via?" (on "+a.via+")":"")'), "HOD sees the PC it was pressed on");
assert.ok(app.includes('data-hoddone="${id}" title="Confirm the step is finished (saved with your name)">✓ Done</button>') && app.includes('if(ok)pplMark(pid,sid,"done")'), "HOD confirms a stopped plan step");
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
  { mac: "VMC 4", k: 0, n: "Sagar More", eid: "E2", v: 1, J: [{ p: "ZT1", pl: "CAVITY", op: "VMC roughing", h: 4, sid: "s2", al: 1 }, { p: "ZT1", pl: "CAVITY", op: "VMC finishing", h: 2, sid: "s2b" }] }] } });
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
// names: own department + plant, working only; on the shop PC a VMC operator opens at the shift start without the HOD's At work mark (owner 2026-12-24)
r = await call("VMC-PC", "floor/names"); assert.equal(r.s, 200); assert.equal(r.j.dept, "VMC"); assert.equal(r.j.plant, "Plant 1");
assert.deepEqual(r.j.people.map((p) => p.name), ["Ravi Patil", "Sagar More"]);
const [ravi, sagar] = r.j.people; assert.equal(ravi.ok, true); assert.equal(ravi.mac, "VMC 3"); assert.equal(sagar.ok, true, "not marked at work, still open"); assert.equal(sagar.mac, "VMC 4");
// only their own jobs; every job of the shift shows on the shop PC without Allot (s2b not allotted)
assert.deepEqual((await call("VMC-PC", "floor/jobs?eid=E2")).j.mjob.vis[0].J.map((j) => j.sid), ["s2", "s2b"]);
r = await call("VMC-PC", "floor/jobs?eid=E1"); assert.equal(r.s, 200); assert.deepEqual(r.j.mjob.vis[0].J.map((j) => j.sid), ["s1"]); assert.deepEqual(r.j.steps, []);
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
assert.equal((await call("VMC-PC", "floor/names")).j.people[1].ok, true);
// tool room: no machine, plan steps with their name (first name when unique), open, due by tomorrow, not in a closed plan
r = await call("TOOL-PC", "floor/names"); assert.deepEqual(r.j.people.map((p) => [p.name, p.ok]), [["Durgesh Yadav", true], ["Ranjan Kumar", true]]);
r = await call("TOOL-PC", "floor/jobs?eid=E5"); assert.deepEqual(r.j.steps.map((s) => s.sid), ["t1"]); assert.equal(r.j.steps[0].h, 8); assert.equal(r.j.mjob, null);
assert.deepEqual((await call("TOOL-PC", "floor/jobs?eid=E6")).j.steps, [], "Ranjan's step starts in 2099");
// 📌 Give today on the HOD board (s.gt, owner 2026-12-27 ZT2407): shows whatever the planned date, in the HOD's order (s.pri); the planned date is kept
await put("plans", "ZT7", { id: "ZT7", plant: "P1", steps: [{ id: "r1", op: "Bench work", plate: "TOP", dept: "Tool room", who: "Ranjan Kumar", ps: "2099-01-03", pri: 20, gt: { d: D, by: "DEEPU" } },
  { id: "r2", op: "Bench work", plate: "CORE", dept: "Tool room", who: "Ranjan Kumar", ps: "2099-01-08", pri: 10, gt: { d: D, by: "DEEPU" } }, { id: "r3", op: "Bench work", plate: "BOTTOM", dept: "Tool room", who: "Ranjan Kumar", ps: "2099-01-03", pri: 0 }] });
r = await call("TOOL-PC", "floor/jobs?eid=E6"); assert.deepEqual(r.j.steps.map((s) => s.sid), ["r2", "r1"], "given steps only, HOD's order"); assert.equal(r.j.steps[0].gt, "DEEPU"); assert.equal(r.j.steps[0].ps, "2099-01-08");
assert.equal((await call("TOOL-PC", "floor/act", { eid: "E6", sid: "r2", act: "start" })).s, 200, "a given step can be started");
await put("plans", "ZT7", { id: "ZT7", plant: "P1", steps: [] });
assert.equal((await call("TOOL-PC", "floor/act", { eid: "E5", sid: "t1", act: "start" })).s, 200);
a = (await sql("SELECT data FROM records WHERE coll='opj' AND id='a|t1'"))[0].data; assert.equal(a.p, "ZT1"); assert.equal(a.via, "TOOL-PC"); assert.equal(a.op, "Fitting");
assert.equal((await call("TOOL-PC", "floor/jobs?eid=E5")).j.steps[0].st, "run");
assert.equal((await call("TOOL-PC", "floor/act", { eid: "E6", sid: "t1", act: "done" })).s, 400, "Ranjan cannot stop Durgesh's step");
assert.equal((await call("TOOL-PC", "floor/act", { eid: "E5", sid: "t1", act: "done" })).s, 200);
assert.equal((await call("TOOL-PC", "floor/jobs?eid=E5")).j.steps[0].st, "said");
// graphs: the department's figures (no customer, no money), and the person's own week on their page
await put("macs", "M3", { id: "M3", name: "VMC 3", type: "VMC", plant: "P1" }); await put("macs", "M9", { id: "M9", name: "VMC 9", type: "VMC", plant: "P2" });
r = await call("VMC-PC", "floor/dash"); assert.equal(r.s, 200); assert.equal(r.j.per, undefined, "nobody's figures on the common screen");
assert.deepEqual(r.j.mac.map((m) => m.m), ["VMC 3", "VMC 4"], "Plant 2 machine left out; VMC 4 from the machine plan"); assert.equal(r.j.today.done, 1, "s1 stopped as finished today");
assert.equal(r.j.week.reduce((a, x) => a + x.day + x.night, 0), 1); assert.equal(r.j.bench, null);
r = await call("TOOL-PC", "floor/dash"); assert.equal(r.j.mac, null); assert.deepEqual(r.j.bench.L, [], "t1 stopped, t3 done, t2 in 2099, ZT9 closed"); assert.equal(r.j.today.done, 2, "t1 stopped today + t3 ticked Done today");
assert.equal((await call("Yusuf", "floor/dash")).s, 404, "a normal login has no floor page");
const me1 = (await call("VMC-PC", "floor/jobs?eid=E1")).j.me; assert.equal(me1.d.reduce((a, b) => a + b, 0), 1); assert.equal(me1.run, 5.5); assert.equal(me1.set, 1); assert.equal(me1.hrs, null, "no punch-in");
// one operator on 2 machines (owner 2026-12-23): a card per machine; a job he started earlier on VMC 5, since moved out of this shift by the queue,
// stays on the VMC 5 card and its Done keeps VMC 5 (it used to go under the first card and save that card's machine)
await put("opj", "plan-P1", { id: "plan-P1", plant: "P1", sh: [["Day", "00:00", "23:59"]], d: { [D]: [
  { mac: "VMC 4", k: 0, n: "Sagar More", eid: "E2", v: 1, J: [{ p: "ZT1", pl: "CAVITY", op: "VMC roughing", h: 4, sid: "s2", al: 1 }] },
  { mac: "VMC 5", k: 0, n: "Sagar More", eid: "E2", v: 1, J: [{ p: "ZT2", pl: "CORE", op: "VMC roughing", h: 3, sid: "s5", al: 1 }] }] } });
await put("plans", "ZT2", { id: "ZT2", plant: "P1", steps: [{ id: "s5", op: "VMC roughing", plate: "CORE", mac: "VMC 5", dept: "VMC", ps: D }, { id: "s6", op: "VMC finishing", plate: "CORE", mac: "VMC 5", dept: "VMC", ps: D, st: D }] });
await put("opj", "a|s6", { id: "a|s6", sid: "s6", p: "ZT2", pl: "CORE", op: "VMC finishing", h: 5, eid: "E2", n: "Sagar More", mac: "VMC 5", date: D, sh: "Day", st: { at: new Date().toISOString(), d: D, t: "08:00" } });
r = await call("VMC-PC", "floor/jobs?eid=E2"); assert.deepEqual(r.j.mjob.vis.map((v) => [v.mac, v.J.map((j) => j.sid)]), [["VMC 4", ["s2"]], ["VMC 5", ["s5", "s6"]]]);
assert.equal(r.j.mjob.vis[1].J[1].mac, "VMC 5"); assert.equal(r.j.mjob.vis[1].J[1].kept, 1);
assert.equal((await call("VMC-PC", "floor/act", { eid: "E2", sid: "s6", act: "done", run: "4" })).s, 200);
assert.equal((await sql("SELECT data FROM records WHERE coll='opj' AND id='a|s6'"))[0].data.mac, "VMC 5", "Done keeps the machine it was started on");
// a started job not done yet shows to the next operator of that machine (owner 2026-12-23 "YES"), even when its planned hours do not reach their shift:
// s7 started in the plan, s8 started on the shop PC (ERP not copied yet); not s9 (started 10 days ago), not s6 (said done), not s5 (not started)
const old10 = new Date(Date.parse(D + "T00:00:00Z") - 10 * 864e5).toISOString().slice(0, 10);
await put("opj", "plan-P1", { id: "plan-P1", plant: "P1", sh: [["Day", "00:00", "23:59"]], d: { [D]: [{ mac: "VMC 5", k: 0, n: "Ravi Patil", eid: "E1", v: 1, J: [] }] } });
await put("plans", "ZT3", { id: "ZT3", plant: "P1", steps: [{ id: "s7", op: "VMC finishing", plate: "CAVITY", mac: "VMC 5", hrs: "6", ps: D, st: D, stBy: "Sagar More (on VMC-PC)" },
  { id: "s8", op: "VMC roughing", plate: "INSERT", mac: "VMC 5", hrs: "2", ps: D }, { id: "s9", op: "VMC roughing", plate: "OLD", mac: "VMC 5", ps: old10, st: old10 },
  { id: "s10", op: "VMC roughing", plate: "OTHER", mac: "VMC 6", ps: D, st: D }] });
await put("opj", "a|s8", { id: "a|s8", sid: "s8", p: "ZT3", pl: "INSERT", op: "VMC roughing", h: 2, eid: "E2", n: "Sagar More", mac: "VMC 5", date: D, sh: "Day", st: { at: new Date().toISOString(), d: D, t: "09:00" }, via: "VMC-PC" });
r = await call("VMC-PC", "floor/jobs?eid=E1"); const cv = r.j.mjob.vis.find((v) => v.mac === "VMC 5");
assert.deepEqual(cv.J.map((j) => j.sid).sort(), ["s7", "s8"]); assert.ok(cv.J.every((j) => j.st === "run" && j.kept && j.by === "Sagar More"));
assert.equal((await call("VMC-PC", "floor/act", { eid: "E1", sid: "s7", act: "start" })).s, 400, "already started");
assert.equal((await call("VMC-PC", "floor/act", { eid: "E1", sid: "s7", act: "done", run: "6" })).s, 200);
a = (await sql("SELECT data FROM records WHERE coll='opj' AND id='a|s7'"))[0].data; assert.equal(a.mac, "VMC 5"); assert.equal(a.eid, "E1"); assert.ok(a.dn);
assert.deepEqual((await call("VMC-PC", "floor/jobs?eid=E1")).j.mjob.vis.find((v) => v.mac === "VMC 5").J.map((j) => j.sid), ["s8"], "said done leaves the card");
// auto next job (owner 2026-12-23): on a ticked machine, once the operator pressed Done on everything of the shift, the next job sent ahead opens by itself
// (no ERP open): s12 waits for s11, s13 is after it; one at a time. The HOD sending the Done back makes s11 run again; s12 already started keeps running.
await put("opj", "plan-P1", { id: "plan-P1", plant: "P1", sh: [["Day", "00:00", "23:59"]], d: { [D]: [{ mac: "VMC 7", k: 0, n: "Ravi Patil", eid: "E1", v: 1, au: 1,
  J: [{ p: "ZT4", pl: "CORE", op: "VMC roughing", h: 6, sid: "s11", al: 1 }], nx: [{ p: "ZT4", pl: "CORE", op: "VMC finishing", h: 4, sid: "s12", w: ["s11"] }, { p: "ZT4", pl: "CAVITY", op: "VMC roughing", h: 5, sid: "s13" }] }] } });
await put("plans", "ZT4", { id: "ZT4", plant: "P1", steps: [{ id: "s11", op: "VMC roughing", plate: "CORE", mac: "VMC 7", hrs: "6", ps: D },
  { id: "s12", op: "VMC finishing", plate: "CORE", mac: "VMC 7", hrs: "4", ps: D }, { id: "s13", op: "VMC roughing", plate: "CAVITY", mac: "VMC 7", hrs: "5", ps: D }] });
const v7 = async () => (await call("VMC-PC", "floor/jobs?eid=E1")).j.mjob.vis.find((v) => v.mac === "VMC 7");
let c7 = await v7(); assert.deepEqual(c7.J.map((j) => j.sid), ["s11"], "nothing opens while s11 is open"); assert.equal(c7.nx, undefined, "the next jobs are not sent to the screen");
assert.equal((await call("VMC-PC", "floor/act", { eid: "E1", sid: "s11", act: "start" })).s, 200);
assert.deepEqual((await v7()).J.map((j) => j.sid), ["s11"], "running = busy");
assert.equal((await call("VMC-PC", "floor/act", { eid: "E1", sid: "s11", act: "done", run: "4" })).s, 200);
c7 = await v7(); assert.deepEqual(c7.J.map((j) => [j.sid, j.st]), [["s11", "said"], ["s12", ""]], "Done opens the next job at once"); assert.equal(c7.J[1].nx, 1);
assert.equal((await call("VMC-PC", "floor/act", { eid: "E1", sid: "s12", act: "start" })).s, 200, "the opened job can be started");
assert.deepEqual((await v7()).J.map((j) => j.sid), ["s11", "s12"], "one at a time: s13 waits while s12 runs");
// the HOD sends s11's Done back (ERP: s.opBack = that Done, s.st kept): s11 runs again, s12 keeps running (carried, started on VMC 7)
const dn11 = (await sql("SELECT data FROM records WHERE coll='opj' AND id='a|s11'"))[0].data.dn.at;
await put("plans", "ZT4", { id: "ZT4", plant: "P1", steps: [{ id: "s11", op: "VMC roughing", plate: "CORE", mac: "VMC 7", hrs: "6", ps: D, st: D, opBack: dn11 },
  { id: "s12", op: "VMC finishing", plate: "CORE", mac: "VMC 7", hrs: "4", ps: D }, { id: "s13", op: "VMC roughing", plate: "CAVITY", mac: "VMC 7", hrs: "5", ps: D }] });
c7 = await v7(); assert.deepEqual(c7.J.map((j) => [j.sid, j.st]).sort(), [["s11", "run"], ["s12", "run"]]);
// the shop PC opens next jobs on every machine (owner 2026-12-24), still one at a time: s11 + s12 are running on VMC 7, so s13 waits
await put("opj", "plan-P1", { id: "plan-P1", plant: "P1", sh: [["Day", "00:00", "23:59"]], d: { [D]: [{ mac: "VMC 7", k: 0, n: "Ravi Patil", eid: "E1", v: 1, J: [], nx: [{ p: "ZT4", sid: "s13" }] }] } });
assert.ok(!(await v7()).J.some((j) => j.sid === "s13"), "busy machine: nothing more opens");
// 📌 a machine step given for today (planned 2099) shows on its machine's card after the running jobs; one not given does not
await put("plans", "ZT6", { id: "ZT6", plant: "P1", steps: [{ id: "g1", op: "VMC finishing", plate: "CORE", mac: "VMC 7", hrs: "3", ps: "2099-01-05", pri: 5, gt: { d: D, by: "VMC HOD" } },
  { id: "g2", op: "VMC roughing", plate: "CORE", mac: "VMC 7", hrs: "3", ps: "2099-01-04" }, { id: "g3", op: "VMC roughing", plate: "CORE", mac: "VMC 9", hrs: "3", ps: "2099-01-04", gt: { d: D, by: "VMC HOD" } }] });
c7 = await v7(); assert.deepEqual(c7.J.map((j) => j.sid).slice(-1), ["g1"]); assert.equal(c7.J.find((j) => j.sid === "g1").gt, "VMC HOD"); assert.ok(!c7.J.some((j) => j.sid === "g2" || j.sid === "g3"));
assert.ok(c7.J.findIndex((j) => j.sid === "g1") >= c7.J.filter((j) => j.st === "run").length, "after the running jobs");
// design review (2027-01-02): a plate step of a project whose review is not passed cannot be started on the shop PC; Admin / Director allow (ov) or a pass opens it
await put("jobs", "ZT5", { no: "ZT5", status: "Open", pb: { final: D, finAt: new Date().toISOString() } });
await put("plans", "ZT5", { id: "ZT5", plant: "P1", steps: [{ id: "d1", g: "op", op: "VMC roughing", plate: "CORE", mac: "VMC 3", hrs: "3", ps: D }, { id: "d2", g: "pre", op: "Fitting", dept: "Tool room", who: "Durgesh Yadav", ps: D }] });
await put("opj", "plan-P1", { id: "plan-P1", plant: "P1", sh: [["Day", "00:00", "23:59"]], d: { [D]: [{ mac: "VMC 3", k: 0, n: "Ravi Patil", eid: "E1", v: 1, J: [{ p: "ZT5", pl: "CORE", op: "VMC roughing", h: 3, sid: "d1", al: 1 }] }] } });
r = await call("VMC-PC", "floor/act", { eid: "E1", sid: "d1", act: "start", anyway: 1 }); assert.equal(r.s, 409, "plate work waits for the review, even with anyway"); assert.match(r.j.error, /design review/);
assert.equal((await call("VMC-PC", "floor/act", { eid: "E1", sid: "d1", act: "done", run: "2" })).s, 409, "nor Done without a start");
assert.equal((await call("TOOL-PC", "floor/act", { eid: "E5", sid: "d2", act: "start" })).s, 200, "a non-plate step goes on");
await put("drev", "ZT5", { id: "ZT5", ov: { by: "Director", at: new Date().toISOString(), why: "customer ok on call" } });
assert.equal((await call("VMC-PC", "floor/act", { eid: "E1", sid: "d1", act: "start" })).s, 200, "allowed by the Director");
// logout works for the shop PC; the token is gone after
assert.equal((await call("TOOL-PC", "logout", {})).s, 200); assert.equal((await call("TOOL-PC", "floor/names")).s, 401);
await db.end();
console.log("shoppc ok");
