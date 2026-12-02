// node test/bio.test.mjs : eSSL / ZKTeco biometric push (ADMS) -> live attendance. The pure part always runs;
// the machine and API part runs on a real Postgres when ZPO_DB_URL is set (it wipes that database).
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { pinKey, keysOf, matcher, parseAttlog, parseUsers, parseInfo, optionsText, dayMap, addMon } from "../netlify/bio.mjs";
import "../public/hr-calc.js";
const HRC = globalThis.HRC;

// IDs: 0012 = 12, letters kept
assert.equal(pinKey("0012"), "12"); assert.equal(pinKey(" zt-012 "), "ZT012"); assert.equal(pinKey("0"), "0"); assert.equal(pinKey(""), "");
assert.deepEqual(keysOf({ code: "ZT-012" }), ["ZT012", "12"]); assert.deepEqual(keysOf({ code: "ZT-012", bio: "77, 0078" }), ["77", "78"]);
assert.equal(addMon("2026-12", 1), "2027-01"); assert.equal(addMon("2026-01", -1), "2025-12");
// matching a machine ID to an employee
const E = [
  { id: "1", code: "ZT001", name: "Ravi", plant: "P1" }, { id: "2", code: "ZT002", name: "Sita", plant: "P1", bio: "502" },
  { id: "3", code: "105", name: "Amit", plant: "P2" }, { id: "4", code: "J-105", name: "Old Joe", plant: "P1", status: "Left" }, { id: "5", code: "K-105", name: "Kiran", plant: "P1" },
  { id: "6", code: "ZT007", name: "Two A", plant: "P1" }, { id: "7", code: "ZX007", name: "Two B", plant: "P1" },
];
const M = matcher(E);
assert.equal(M("1", "P1").e.name, "Ravi", "number at the end of the code"); assert.equal(M("1", "P1").how, 2);
assert.equal(M("zt001", "").e.name, "Ravi"); assert.equal(M("zt001", "").how, 1, "the code itself");
assert.equal(M("502", "P1").e.name, "Sita", "Biometric ID on the Employee master"); assert.equal(M("2", "P1"), null, "an employee with a Biometric ID is matched only by it");
assert.equal(M("105", "P2").e.name, "Amit", "machine in plant 2 matches plant 2 only"); assert.equal(M("105", "P1").e.name, "Kiran", "the working one of two");
assert.equal(M("7", "P1").e, null); assert.deepEqual(M("7", "P1").two, ["ZT007", "ZX007"], "two fit: HR picks");
assert.equal(M("999", ""), null);
// what the machine sends
const body = "1\t2026-12-02 09:01:33\t0\t1\t0\t0\n0502\t2026-12-02 08:55:00\t0\t15\n\nbad line\n1\t2026-13-45 09:00:00\t0\t1\n7 2026-12-02 9:10:00 0 1\n";
const P = parseAttlog(body);
assert.equal(P.length, 3, "two tab lines and one space line; bad date and junk skipped");
assert.deepEqual(P[0], { pin: "1", pk: "1", at: "2026-12-02 09:01:33", st: "0", vf: "1" });
assert.equal(P[2].at, "2026-12-02 09:10:00");
assert.deepEqual(parseUsers("USER PIN=1\tName=RAVI K\tPri=0\tPasswd=\nFP PIN=1\tFID=0\tTMP=xx\nUSER PIN=502\tName=\tPri=14"), [{ pin: "1", name: "RAVI K" }, { pin: "502", name: "" }]);
assert.deepEqual(parseInfo("Ver 8.0.4.2-20190301,25,30,1450,192.168.1.201,10,7,12,11,111"), { fw: "Ver 8.0.4.2-20190301", users: 25, fps: 30, logs: 1450, ip: "192.168.1.201" });
assert.match(optionsText("ABC123", { stamp: "999" }), /^GET OPTION FROM: ABC123\nATTLOGStamp=999\n/); assert.match(optionsText("ABC123"), /Realtime=1/);
// a day's punches: first in, last out, a double tap within a minute is one punch
assert.deepEqual(dayMap(["2026-12-02 18:31:00", "2026-12-02 09:02:10", "2026-12-02 09:02:50", "2026-12-02 13:00:00", "2026-12-03 09:10:00"]),
  { "02": { in: "09:02", out: "18:31", p: ["09:02", "13:00", "18:31"] }, "03": { in: "09:10", out: "", p: ["09:10"] } });
// the machine fills only the days HR has not entered
const att = { id: "ZT001|2026-12", d: { "02": { st: "CL", src: "hand" }, "04": { st: "P", in: "09:00", out: "18:00", src: "import" } } };
const bio = { d: { "02": { in: "09:02", out: "18:31", p: ["09:02", "18:31"] }, "03": { in: "09:10", out: "", p: ["09:10"] } } };
const W = HRC.withBio(att, bio);
assert.equal(W.d["02"].st, "CL"); assert.deepEqual(W.d["02"].bio, ["09:02", "18:31"]); assert.equal(W.d["03"].in, "09:10"); assert.equal(W.d["03"].src, "bio"); assert.equal(W.d["04"].in, "09:00");
assert.equal(HRC.withBio(att, null), att); assert.equal(HRC.withBio(null, bio).d["03"].in, "09:10");
const R = HRC.month("2026-12", { emp: { code: "ZT001", shift: "09:00", shiftEnd: "18:00" }, rec: HRC.withBio(null, bio), set: {}, upto: "2026-12-03" });
assert.equal(R.days[1].st, "P"); assert.equal(R.days[2].st, "P"); assert.equal(R.days[2].lateMin, 10, "late from the machine's in time"); assert.equal(R.days[2].late, 1);

if (!process.env.ZPO_DB_URL) { console.log("bio ok (pure part; set ZPO_DB_URL for the machine part)"); process.exit(0); }
const pg = (await import("pg")).default;
const db = new pg.Pool({ connectionString: process.env.ZPO_DB_URL });
const sql = (t, p) => db.query(t, p).then((r) => r.rows);
const dir = new URL("../netlify/database/migrations/", import.meta.url);
await sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
for (const f of readdirSync(dir).sort()) await sql(readFileSync(new URL(f, dir), "utf8"));
const masters = { users: [{ name: "Yusuf", role: "Admin" }, { name: "Hema", role: "Staff", dept: "HR" }, { name: "Raj", role: "Purchase" }], depts: [], projects: [], plants: [{ id: "P1", name: "Plant 1" }, { id: "P2", name: "Plant 2" }] };
await sql("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES('masters','_',$1,nextval('rev_seq'),currval('rev_seq'),'Yusuf')", [JSON.stringify(masters)]);
for (const e of E) await sql("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES('emps',$1,$2,nextval('rev_seq'),currval('rev_seq'),'Hema')", [e.id, JSON.stringify(e)]);
const tok = {}; for (const n of ["Yusuf", "Hema", "Raj"]) { await sql("INSERT INTO logins(name,pass_hash) VALUES($1,'x')", [n]); tok[n] = "t-" + n; await sql("INSERT INTO sessions(token_hash,name,expires_at) VALUES($1,$2,NOW()+interval '1 day')", [createHash("sha256").update(tok[n]).digest("hex"), n]); }
const api = (await import("../netlify/functions/api.mjs")).default;
const iclock = (await import("../netlify/functions/iclock.mjs")).default;
const call = async (who, path, b) => { const r = await api(new Request("https://erp.example/api/" + path, { method: b ? "POST" : "GET", headers: { authorization: "Bearer " + tok[who], "content-type": "application/json" }, body: b ? JSON.stringify(b) : undefined })); return { status: r.status, j: await r.json() }; };
const dev = async (path, b, h = {}) => { const r = await iclock(new Request("https://erp.example/iclock/" + path, { method: b != null ? "POST" : "GET", headers: { "content-type": "text/plain", ...h }, body: b != null ? b : undefined })); return { status: r.status, t: await r.text() }; };
const ist = new Date(Date.now() + 330 * 60000).toISOString(), today = ist.slice(0, 10), mon = today.slice(0, 7);
const bioRec = async (id) => ((await sql("SELECT data FROM records WHERE coll='bio' AND id=$1 AND NOT deleted", [id]))[0] || {}).data;

// a machine nobody added calls in: it waits, nothing is kept
let r = await dev("cdata?SN=ESSL001&options=all&pushver=2.4.1");
assert.equal(r.status, 200); assert.match(r.t, /^GET OPTION FROM: ESSL001/); assert.match(r.t, /ATTLOGStamp=0/);
assert.equal((await dev("cdata?SN=bad sn!")).status, 400);
r = await dev("cdata?SN=ESSL001&table=ATTLOG&Stamp=10", `1\t${today} 09:01:00\t0\t1\n`); assert.equal(r.t, "OK");
assert.equal((await sql("SELECT COUNT(*)::int AS n FROM bio_punch"))[0].n, 0, "waiting machine: punches not kept");
// people without the attendance right cannot see machines; HR can
assert.equal((await call("Raj", "bio")).status, 403);
r = await call("Hema", "bio"); assert.equal(r.status, 200); assert.equal(r.j.devices.length, 1); assert.equal(r.j.devices[0].approved, false); assert.equal(r.j.host, "erp.example");
assert.equal(r.j.keys, null, "relay keys: Admin only");
// HR approves it for plant 1 from the 1st of this month: the machine is asked for all its punches again
r = await call("Hema", "bio", { action: "save", sn: "ESSL001", name: "Main gate", plant: "P1", from: mon + "-01" }); assert.equal(r.status, 200, JSON.stringify(r.j));
assert.equal(r.j.devices[0].approved, true); assert.equal(r.j.devices[0].plant, "P1");
r = await dev("getrequest?SN=ESSL001&INFO=Ver 8.0.4.2,25,30,1450,192.168.1.201"); assert.match(r.t, /^C:1:CHECK$/, "asks the machine to send everything again");
assert.equal((await dev("getrequest?SN=ESSL001")).t, "OK", "the command goes once");
assert.equal((await dev("devicecmd?SN=ESSL001", "ID=1&Return=0&CMD=CHECK")).t, "OK");
// punches come in live
const lines = [`1\t${today} 09:01:00\t0\t1`, `0502\t${today} 08:55:00\t0\t15`, `1\t${today} 09:01:40\t0\t1`, `1\t${today} 18:32:00\t1\t1`, `7\t${today} 09:00:00\t0\t1`, `444\t${today} 09:00:00\t0\t1`, `1\t2020-01-05 09:00:00\t0\t1`].join("\n");
r = await dev("cdata?SN=ESSL001&table=ATTLOG&Stamp=1460", lines); assert.equal(r.t, "OK: 7");
const b1 = await bioRec("ZT001|" + mon); assert.ok(b1, "Ravi's month made");
assert.deepEqual(b1.d[today.slice(8)], { in: "09:01", out: "18:32", p: ["09:01", "18:32"] }); assert.equal(b1.eid, "1"); assert.equal(b1.plant, "P1");
assert.equal((await bioRec("ZT002|" + mon)).d[today.slice(8)].in, "08:55");
assert.equal(await bioRec("ZT001|2020-01"), undefined, "punches before the start date are kept but not used");
assert.equal((await sql("SELECT stamp FROM bio_dev WHERE sn='ESSL001'"))[0].stamp, "1460");
// sent again (the machine retries): kept once, nothing changes
const rev0 = (await sql("SELECT max(rev)::int AS r FROM records"))[0].r;
r = await dev("cdata?SN=ESSL001&table=ATTLOG&Stamp=1460", lines); assert.equal(r.t, "OK: 7");
assert.equal((await sql("SELECT COUNT(*)::int AS n FROM bio_punch"))[0].n, 7); assert.equal((await sql("SELECT max(rev)::int AS r FROM records"))[0].r, rev0, "no new writes");
// names on the machine
await dev("cdata?SN=ESSL001&table=OPERLOG&OpStamp=55", "USER PIN=444\tName=NEW GUY\tPri=0\nUSER PIN=7\tName=TWO A\n");
// HR sees today's punches, and the IDs not matched to anyone (with the name on the machine)
r = await call("Hema", "bio");
assert.equal(r.j.devices[0].today, 6); assert.equal(r.j.devices[0].info.ip, "192.168.1.201");
assert.equal(r.j.recent.find((x) => x.pin === "1").who.name, "Ravi");
assert.deepEqual(r.j.unmatched.map((x) => [x.pin, x.onm, !!x.two]).sort(), [["444", "NEW GUY", false], ["7", "TWO A", true]]);
// the ERP sees them through sync: today shows present with the machine's in time
r = await call("Hema", "sync?since=0"); const bs = r.j.records.filter((x) => x.coll === "bio"); assert.equal(bs.length, 2);
// browsers cannot write machine records
r = await call("Hema", "sync", { changes: [{ coll: "bio", id: "ZT001|" + mon, data: { d: {} } }] }); assert.equal(r.j.results[0].error, "bad");
// HR sets the Biometric ID 444 on Kiran, then asks for a rebuild: the punches go to Kiran
const k = JSON.parse(JSON.stringify(E[4])); k.bio = "444"; await sql("UPDATE records SET data=$1, rev=nextval('rev_seq') WHERE coll='emps' AND id='5'", [JSON.stringify(k)]);
r = await call("Hema", "bio", { action: "apply" }); assert.equal(r.status, 200); assert.equal((await bioRec("K105|" + mon)).d[today.slice(8)].in, "09:00");
assert.ok(!r.j.unmatched.some((x) => x.pin === "444"));
// a plant-2 machine through the office PC relay: needs a key from the Admin, then starts at once
assert.equal((await call("Hema", "bio/key", { action: "new" })).status, 403);
r = await call("Yusuf", "bio/key", { action: "new", label: "HR PC" }); assert.equal(r.status, 200); const key = r.j.secret;
assert.equal((await dev("cdata?SN=ESSL002", null, { "x-sync-key": "wrong" })).status, 401);
assert.equal((await dev("ping", null, { "x-sync-key": key })).t, "Relay key works: HR PC"); assert.equal((await dev("ping")).status, 401);
r = await dev("cdata?SN=ESSL002&options=all", null, { "x-sync-key": key, "x-bio-ip": "192.168.1.50", "x-sync-pc": "HR-PC" }); assert.match(r.t, /GET OPTION FROM: ESSL002/);
r = await call("Yusuf", "bio"); let d2 = r.j.devices.find((d) => d.sn === "ESSL002"); assert.equal(d2.approved, true); assert.match(d2.via, /PC relay: HR PC/); assert.equal(d2.last_ip, "192.168.1.50"); assert.equal(r.j.keys.length, 1);
await call("Yusuf", "bio", { action: "save", sn: "ESSL002", name: "Plant 2 gate", plant: "P2", from: mon + "-01" });
await dev("cdata?SN=ESSL002&table=ATTLOG&Stamp=3", `105\t${today} 08:59:00\t0\t1\n`, { "x-sync-key": key });
assert.equal((await bioRec("105|" + mon)).eid, "3", "plant-2 machine: ID 105 is Amit of plant 2, not Kiran");
// block a machine: its punches leave attendance
r = await call("Hema", "bio", { action: "block", sn: "ESSL001" }); assert.equal(r.status, 200);
assert.equal(await bioRec("ZT001|" + mon), undefined); assert.equal((await dev("cdata?SN=ESSL001&table=ATTLOG", `1\t${today} 19:00:00\t0\t1`)).t, "OK");
// resend asks again
r = await call("Hema", "bio", { action: "save", sn: "ESSL001", name: "Main gate", plant: "P1", from: mon + "-01" }); assert.equal((await bioRec("ZT001|" + mon)).d[today.slice(8)].in, "09:01", "approved again: back");
assert.equal((await dev("getrequest?SN=ESSL001")).t, "C:2:CHECK");
await db.end();
console.log("bio ok");
