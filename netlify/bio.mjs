// eSSL / ZKTeco biometric machines: punches come in live over the machine's "Cloud server" (ADMS / iClock push) setting.
// The machine calls /iclock/cdata and /iclock/getrequest (netlify/functions/iclock.mjs). Machines that can only use plain HTTP
// go through the small office-PC relay in tools/bio-bridge, which adds a link key (sync_keys kind 'bio').
// Every punch is kept in bio_punch. Punches of machines HR has approved are turned into one read-only "bio" record per employee
// per month ({ d: { "05": { in, out, p: [all punch times] } } }), synced to the ERP like any record. HRC.withBio() lays them under
// the attendance record: a day HR entered by hand or imported always wins over the machine.
import { attId, todayIST, hrHas, hrHasIn } from "./ess.mjs";
import { randomBytes, createHash } from "node:crypto";

export const BIO_MAX = 2_000_000; // bytes in one push from a machine
export const DELAY = 120; // seconds between a machine's "anything for me?" calls (punches are still sent the moment they happen)
const HIST = (sql) => `WITH w AS (${sql} RETURNING coll,id,data,deleted,rev,created_rev,updated_by), h AS (INSERT INTO record_history(coll,id,data,deleted,rev,changed_by) SELECT coll,id,data,deleted,rev,updated_by FROM w) SELECT coll,id,rev,created_rev FROM w`;
const sha = (t) => createHash("sha256").update(t).digest("hex");
const text = (body, status = 200) => new Response(body, { status, headers: { "content-type": "text/plain", "cache-control": "no-store" } });
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const AT = "to_char(at,'YYYY-MM-DD HH24:MI:SS')";

// ---------- pure helpers (test/bio.test.mjs) ----------
// a machine ID or employee code made comparable: digits only -> no leading zeros (0012 = 12); else letters and digits in capitals
export const pinKey = (s) => { const k = String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, ""); return /^\d+$/.test(k) ? k.replace(/^0+/, "") || "0" : k; };
const tailNum = (code) => { const m = String(code || "").match(/(\d+)[^0-9]*$/); return m ? pinKey(m[1]) : ""; };
export const snOk = (s) => /^[A-Za-z0-9_-]{3,40}$/.test(String(s || ""));
export const addMon = (m, n) => { const [y, mo] = m.split("-").map(Number); const d = new Date(Date.UTC(y, mo - 1 + n, 1)); return d.toISOString().slice(0, 7); };
// the IDs an employee may punch with: the Biometric ID(s) on the Employee master, else the code and the number at the end of the code
export function keysOf(e) {
  const b = String((e && e.bio) || "").split(/[,;/]+/).map(pinKey).filter(Boolean);
  return b.length ? b : [...new Set([pinKey(e && e.code), tailNum(e && e.code)].filter(Boolean))];
}
// which employee a machine ID is. Order: Biometric ID on the Employee master; then the code itself (ZT0012 = ZT0012, 0012 = 12);
// then the number at the end of the code (ID 12 = ZT-012). An employee who has a Biometric ID is matched only by it.
// A machine in a plant matches only employees of that plant. Two employees fit -> working one; still two -> nobody (HR picks).
export function matcher(emps) {
  const by = [new Map(), new Map(), new Map()];
  const add = (t, k, e) => { if (!k) return; if (!by[t].has(k)) by[t].set(k, []); by[t].get(k).push(e); };
  for (const e of emps || []) {
    if (!e || !e.code) continue;
    const b = String(e.bio || "").split(/[,;/]+/).map(pinKey).filter(Boolean);
    if (b.length) { b.forEach((k) => add(0, k, e)); continue; }
    add(1, pinKey(e.code), e); add(2, tailNum(e.code), e);
  }
  return (pin, plant) => {
    const k = pinKey(pin); if (!k) return null;
    for (let t = 0; t < 3; t++) {
      let L = by[t].get(k) || []; if (plant) L = L.filter((e) => (e.plant || "P1") === plant);
      if (L.length > 1) { const w = L.filter((e) => (e.status || "Active") !== "Left"); if (w.length === 1) return { e: w[0], how: t }; return { e: null, how: t, two: L.map((e) => e.code) }; }
      if (L.length === 1) return { e: L[0], how: t };
    }
    return null;
  };
}
// ATTLOG lines: PIN <tab> 2026-12-02 09:01:33 <tab> status <tab> verify ...
export function parseAttlog(body) {
  const out = [];
  for (const line of String(body || "").split(/\r?\n/)) {
    const l = line.trim(); if (!l) continue;
    let f = l.split("\t"); if (f.length < 2) { const m = l.match(/^(\S+)\s+(\d{4}-\d{2}-\d{2} \d{1,2}:\d{2}(?::\d{2})?)\s*(\S*)\s*(\S*)/); if (!m) continue; f = [m[1], m[2], m[3], m[4]]; }
    const pin = String(f[0]).trim().slice(0, 30); const t = String(f[1] || "").trim().match(/^(\d{4}-\d{2}-\d{2}) (\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if (!pin || !t) continue;
    const at = `${t[1]} ${t[2].padStart(2, "0")}:${t[3]}:${t[4] || "00"}`;
    if (isNaN(new Date(at.replace(" ", "T") + "Z")) || +t[2] > 23) continue;
    out.push({ pin, pk: pinKey(pin), at, st: String(f[2] || "").trim().slice(0, 4), vf: String(f[3] || "").trim().slice(0, 4) });
  }
  return out;
}
// OPERLOG: "USER PIN=12<tab>Name=Ravi<tab>Pri=0 ..." lines carry the names enrolled on the machine
export function parseUsers(body) {
  const out = [];
  for (const line of String(body || "").split(/\r?\n/)) {
    const m = line.match(/^\s*USER\s+(.*)$/); if (!m) continue;
    const kv = {}; m[1].split("\t").forEach((p) => { const i = p.indexOf("="); if (i > 0) kv[p.slice(0, i).trim()] = p.slice(i + 1).trim(); });
    if (kv.PIN) out.push({ pin: kv.PIN.slice(0, 30), name: String(kv.Name || "").replace(/[\u0000-\u001f]/g, "").slice(0, 60) });
  }
  return out;
}
// INFO on getrequest: firmware, users, fingerprints, punches, IP, ...
export function parseInfo(s) {
  const f = String(s || "").split(","); if (f.length < 5) return null;
  return { fw: f[0].slice(0, 60), users: +f[1] || 0, fps: +f[2] || 0, logs: +f[3] || 0, ip: String(f[4] || "").slice(0, 45) };
}
export function optionsText(sn, dev) {
  return [`GET OPTION FROM: ${sn}`, `ATTLOGStamp=${(dev && dev.stamp) || "0"}`, `OPERLOGStamp=${(dev && dev.opstamp) || "0"}`, "ATTPHOTOStamp=None", "ErrorDelay=60", `Delay=${DELAY}`,
    "TransTimes=00:00;14:05", "TransInterval=1", "TransFlag=TransData AttLog\tOpLog\tEnrollUser\tChgUser", "Realtime=1", "Encrypt=None"].join("\n");
}
// punches of one employee in a month -> { "05": { in: "09:02", out: "18:31", p: ["09:02","13:00","13:31","18:31"] } }
// times within a minute of the one before are the same punch; out is the last punch, only when there are two or more
export function dayMap(times) {
  const by = {};
  [...times].sort().forEach((at) => { const d = at.slice(8, 10), hm = at.slice(11, 16); const x = by[d] || (by[d] = { p: [], last: -9 });
    const mn = +hm.slice(0, 2) * 60 + +hm.slice(3, 5); if (mn - x.last <= 1) return; x.last = mn; x.p.push(hm); });
  const out = {};
  Object.keys(by).sort().forEach((d) => { const p = by[d].p.slice(0, 16); out[d] = { in: p[0], out: p.length > 1 ? p[p.length - 1] : "", p }; });
  return out;
}

// ---------- the machine side: /iclock/* ----------
export async function bioDevice(pool, req) {
  const url = new URL(req.url), path = url.pathname.replace(/^\/iclock\/?/i, "").replace(/\.aspx$/i, "").replace(/\/$/, "").toLowerCase(), m = req.method;
  const sn = url.searchParams.get("SN") || url.searchParams.get("sn") || "";
  if (!snOk(sn) && path !== "ping") return text("Missing SN", 400);
  if (Number(req.headers.get("content-length") || 0) > BIO_MAX) return text("Too big", 413);
  const q = async (t, p = []) => (await pool.query(t, p)).rows;
  // through the office-PC relay: it signs every call with its link key
  let via = "direct", relay = null; const key = String(req.headers.get("x-sync-key") || "").trim();
  if (key && key.length <= 200) { const r = await q("UPDATE sync_keys SET last_used_at=NOW(), last_pc=$2 WHERE key_hash=$1 AND NOT revoked AND kind='bio' RETURNING id,label", [sha(key), String(req.headers.get("x-sync-pc") || "").slice(0, 80)]); relay = r[0] || null; if (!relay) return text("Link key not valid", 401); via = "PC relay: " + relay.label; }
  // the relay checking its setup code (makes no machine)
  if (path === "ping") return relay ? text("Relay key works: " + relay.label) : text("Relay key missing", 401);
  const ip = String((relay && req.headers.get("x-bio-ip")) || req.headers.get("x-nf-client-connection-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0] || "").trim().slice(0, 45);
  let dev = (await q("SELECT * FROM bio_dev WHERE sn=$1", [sn]))[0];
  if (!dev) {
    // a machine nobody added: it waits for HR (a machine behind our own relay is trusted and starts at once, from the 1st of this month)
    const waiting = (await q("SELECT COUNT(*)::int AS n FROM bio_dev WHERE NOT approved"))[0].n;
    if (!relay && waiting >= 20) return text("OK");
    dev = (await q("INSERT INTO bio_dev(sn,name,approved,apply_from,via,added_by) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT (sn) DO UPDATE SET sn=EXCLUDED.sn RETURNING *",
      [sn, "", !!relay, relay ? todayIST().slice(0, 8) + "01" : null, via, relay ? "PC relay" : ""]))[0];
  }
  await q("UPDATE bio_dev SET last_seen=NOW(), last_ip=$2, via=$3 WHERE sn=$1", [sn, ip, via]);
  if (dev.blocked) return text("OK");
  if (path === "cdata" && m === "GET") return text(optionsText(sn, dev));
  if (path === "getrequest") {
    const info = parseInfo(url.searchParams.get("INFO")); if (info) await q("UPDATE bio_dev SET info=$2 WHERE sn=$1", [sn, JSON.stringify(info)]);
    if (dev.cmd && dev.approved) { await q("UPDATE bio_dev SET cmd=NULL, cmd_note=$2 WHERE sn=$1", [sn, "Sent to the machine " + new Date().toISOString()]); return text(`C:${dev.cmd_id}:${dev.cmd}`); }
    return text("OK");
  }
  if (path === "devicecmd") { const b = await req.text(); const r = (b.match(/Return=(-?\d+)/) || [])[1]; await q("UPDATE bio_dev SET cmd_note=$2 WHERE sn=$1", [sn, r === "0" || r == null ? "Done by the machine " + new Date().toISOString() : "The machine answered error " + r]); return text("OK"); }
  if (path === "cdata" && m === "POST") {
    const table = String(url.searchParams.get("table") || "").toUpperCase(), stamp = String(url.searchParams.get("Stamp") || url.searchParams.get("OpStamp") || "").slice(0, 20);
    const b = await req.text();
    // waiting machine: nothing is kept. When HR approves it, the ERP asks it to send everything again.
    if (!dev.approved) return text("OK");
    if (table === "ATTLOG") {
      const P = parseAttlog(b);
      const c = await pool.connect();
      try {
        await c.query("BEGIN"); await c.query("SELECT pg_advisory_xact_lock(hashtext('bio'))");
        let n = 0;
        for (let i = 0; i < P.length; i += 1000) {
          const r = await c.query("INSERT INTO bio_punch(sn,pin,pk,at,st,vf) SELECT $1,x.pin,x.pk,x.at::timestamp,x.st,x.vf FROM jsonb_to_recordset($2::jsonb) AS x(pin text,pk text,at text,st text,vf text) ON CONFLICT DO NOTHING RETURNING pin,pk," + AT + " AS at", [sn, JSON.stringify(P.slice(i, i + 1000))]);
          n += r.rows.length; if (r.rows.length) await applyNew(c, r.rows.map((x) => ({ ...x, sn })));
        }
        if (stamp && /^\d+$/.test(stamp)) await c.query("UPDATE bio_dev SET stamp=$2 WHERE sn=$1", [sn, stamp]);
        await c.query("COMMIT");
      } catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; } finally { c.release(); }
      return text("OK: " + P.length);
    }
    if (table === "OPERLOG") {
      const U = parseUsers(b);
      if (U.length) await q("INSERT INTO bio_user(sn,pin,name) SELECT $1,x.pin,x.name FROM jsonb_to_recordset($2::jsonb) AS x(pin text,name text) ON CONFLICT (sn,pin) DO UPDATE SET name=CASE WHEN EXCLUDED.name<>'' THEN EXCLUDED.name ELSE bio_user.name END, at=NOW()", [sn, JSON.stringify(U.slice(0, 5000))]);
      if (stamp && /^\d+$/.test(stamp)) await q("UPDATE bio_dev SET opstamp=$2 WHERE sn=$1", [sn, stamp]);
      return text("OK: " + (b.split(/\r?\n/).filter((l) => l.trim()).length));
    }
    return text("OK");
  }
  return text("OK");
}

// ---------- punches -> "bio" records ----------
const empRows = async (c) => (await c.query("SELECT id, data->>'code' AS code, data->>'bio' AS bio, coalesce(data->>'plant','P1') AS plant, data->>'status' AS status, data->>'name' AS name FROM records WHERE coll='emps' AND NOT deleted")).rows.map((r) => ({ ...r, id: String(r.id) }));
const devMap = async (c) => { const D = new Map(); (await c.query("SELECT sn,plant,to_char(apply_from,'YYYY-MM-DD') AS f FROM bio_dev WHERE approved AND NOT blocked")).rows.forEach((d) => D.set(d.sn, { plant: d.plant || "", from: d.f || "" })); return D; };
// new punches: work out the employee-months they touch and rebuild those
async function applyNew(c, rows) {
  const D = await devMap(c); const E = await empRows(c); const match = matcher(E); const todo = new Map();
  for (const r of rows) { const d = D.get(r.sn); if (!d || (d.from && r.at.slice(0, 10) < d.from)) continue; const x = match(r.pin, d.plant); if (x && x.e) todo.set(x.e.id + "|" + r.at.slice(0, 7), { e: x.e, m: r.at.slice(0, 7) }); }
  for (const t of todo.values()) await rebuild(c, t.e, t.m, D, match);
  return todo.size;
}
// one employee, one month: every kept punch that is theirs, from approved machines, on or after each machine's start date
async function rebuild(c, e, m, D, match) {
  const sns = [...D.keys()];
  const rows = sns.length ? (await c.query("SELECT sn,pin," + AT + " AS at FROM bio_punch WHERE pk=ANY($1) AND at>=$2::timestamp AND at<$3::timestamp AND sn=ANY($4)", [keysOf(e), m + "-01", addMon(m, 1) + "-01", sns])).rows : [];
  const mine = rows.filter((r) => { const d = D.get(r.sn); if (d.from && r.at.slice(0, 10) < d.from) return false; const x = match(r.pin, d.plant); return x && x.e && x.e.id === e.id; });
  const id = attId(e.code, m), d = dayMap(mine.map((r) => r.at));
  const ex = (await c.query("SELECT data FROM records WHERE coll='bio' AND id=$1 AND NOT deleted", [id])).rows[0];
  if (!Object.keys(d).length) { if (ex) await c.query(HIST("UPDATE records SET data=NULL,deleted=TRUE,rev=nextval('rev_seq'),updated_at=NOW(),updated_by='Biometric' WHERE coll='bio' AND id=$1"), [id]); return false; }
  const data = { id, emp: e.code, eid: e.id, m, plant: e.plant || "P1", d };
  if (ex && JSON.stringify(ex.data) === JSON.stringify(data)) return false;
  await c.query(HIST(`INSERT INTO records(coll,id,data,deleted,rev,created_rev,updated_by) VALUES('bio',$1,$2,FALSE,nextval('rev_seq'),currval('rev_seq'),'Biometric')
    ON CONFLICT (coll,id) DO UPDATE SET data=EXCLUDED.data,deleted=FALSE,rev=EXCLUDED.rev,updated_at=NOW(),updated_by=EXCLUDED.updated_by`), [id, JSON.stringify(data)]);
  return true;
}
// rebuild everything from a date (after a machine is approved, a plant or start date changes, or an employee's Biometric ID is set)
export async function rebuildAll(pool, fromDate) {
  const c = await pool.connect();
  try {
    await c.query("BEGIN"); await c.query("SELECT pg_advisory_xact_lock(hashtext('bio'))");
    const D = await devMap(c), E = await empRows(c), match = matcher(E);
    const t = todayIST(), m0 = String(fromDate || addMon(t.slice(0, 7), -2)).slice(0, 7), months = [];
    for (let m = m0 > addMon(t.slice(0, 7), -12) ? m0 : addMon(t.slice(0, 7), -12); m <= t.slice(0, 7); m = addMon(m, 1)) months.push(m);
    const todo = new Map();
    if (D.size) (await c.query("SELECT DISTINCT sn,pin,to_char(at,'YYYY-MM') AS m FROM bio_punch WHERE at>=$1::timestamp AND sn=ANY($2)", [months[0] + "-01", [...D.keys()]])).rows.forEach((r) => {
      const x = match(r.pin, D.get(r.sn).plant); if (x && x.e) todo.set(x.e.id + "|" + r.m, { e: x.e, m: r.m }); });
    let n = 0; for (const x of todo.values()) if (await rebuild(c, x.e, x.m, D, match)) n++;
    // records nobody's punches make any more (a machine removed, an ID moved to someone else)
    const keep = new Set([...todo.values()].map((x) => attId(x.e.code, x.m)));
    const old = (await c.query("SELECT id FROM records WHERE coll='bio' AND NOT deleted AND data->>'m'=ANY($1)", [months])).rows.map((r) => r.id).filter((id) => !keep.has(id));
    if (old.length) await c.query(HIST("UPDATE records SET data=NULL,deleted=TRUE,rev=nextval('rev_seq'),updated_at=NOW(),updated_by='Biometric' WHERE coll='bio' AND id=ANY($1)"), [old]);
    await c.query("COMMIT");
    return { changed: n, removed: old.length };
  } catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; } finally { c.release(); }
}

// ---------- the ERP side: /api/bio (HR > Attendance > Biometric) ----------
export async function bioApi(pool, me, u, m, req, url, isAdmin) {
  const q = async (t, p = []) => (await pool.query(t, p)).rows;
  const view = isAdmin || hrHas(u, "att.view") || hrHas(u, "att.edit"), edit = isAdmin || hrHas(u, "att.edit");
  if (!view) return json({ error: "Only HR or the Admin can see the biometric machines" }, 403);
  const seeDev = (d) => isAdmin || !d.plant || hrHasIn(u, "att.view", d.plant) || hrHasIn(u, "att.edit", d.plant);
  const editDev = (d) => isAdmin || (!d.plant ? edit : hrHasIn(u, "att.edit", d.plant));
  const site = (process.env.URL || url.origin).replace(/\/$/, "");
  const state = async () => {
    const t = todayIST();
    const devs = (await q("SELECT sn,name,plant,approved,blocked,to_char(apply_from,'YYYY-MM-DD') AS apply_from,via,last_seen,last_ip,info,cmd,cmd_note,added_by,added_at FROM bio_dev ORDER BY approved DESC, name, sn")).filter(seeDev);
    const sns = devs.map((d) => d.sn);
    const cnt = new Map((await q("SELECT sn,COUNT(*)::int AS n,max(" + AT + ") AS last FROM bio_punch WHERE at>=$1::timestamp AND sn=ANY($2) GROUP BY sn", [t, sns])).map((r) => [r.sn, r]));
    const E = await empRows(pool), match = matcher(E), D = new Map(devs.map((d) => [d.sn, d]));
    const names = new Map((await q("SELECT sn,pin,name FROM bio_user WHERE sn=ANY($1)", [sns])).map((r) => [r.sn + "|" + r.pin, r.name]));
    const who = (r) => { const x = match(r.pin, (D.get(r.sn) || {}).plant || ""); return x && x.e ? { eid: x.e.id, code: x.e.code, name: x.e.name, how: x.how } : x && x.two ? { two: x.two } : null; };
    const recent = (await q("SELECT sn,pin," + AT + " AS at,recv FROM bio_punch WHERE sn=ANY($1) ORDER BY at DESC LIMIT 60", [sns])).map((r) => ({ ...r, dev: (D.get(r.sn) || {}).name || r.sn, onm: names.get(r.sn + "|" + r.pin) || "", who: who(r) }));
    const unmatched = (await q("SELECT sn,pin,COUNT(*)::int AS n,max(" + AT + ") AS last FROM bio_punch WHERE at>=now()-interval '40 days' AND sn=ANY($1) GROUP BY sn,pin ORDER BY max(at) DESC LIMIT 400", [sns]))
      .filter((r) => { const x = who(r); return !x || !x.eid; }).slice(0, 150).map((r) => ({ ...r, dev: (D.get(r.sn) || {}).name || r.sn, onm: names.get(r.sn + "|" + r.pin) || "", two: (who(r) || {}).two || null }));
    const keys = isAdmin ? (await q("SELECT id,label,created_by,created_at,last_used_at,last_pc,revoked FROM sync_keys WHERE kind='bio' ORDER BY id DESC LIMIT 20")).map((r) => ({ ...r, id: Number(r.id) })) : null;
    return { site, host: site.replace(/^https?:\/\//, ""), delay: DELAY, today: t, edit, admin: !!isAdmin,
      devices: devs.map((d) => ({ ...d, today: (cnt.get(d.sn) || {}).n || 0, lastPunch: (cnt.get(d.sn) || {}).last || "", canEdit: editDev(d) })), recent, unmatched, keys };
  };
  if (m === "GET") return json(await state());
  if (!edit) return json({ error: "Only HR (attendance edit right) or the Admin can change biometric machines" }, 403);
  let b = {}; try { b = await req.json(); } catch { b = {}; }
  const action = String(b.action || ""), sn = String(b.sn || "").trim();
  const cur = snOk(sn) ? (await q("SELECT *, to_char(apply_from,'YYYY-MM-DD') AS af FROM bio_dev WHERE sn=$1", [sn]))[0] : null;
  if (action === "apply") return json({ ok: true, rebuilt: await rebuildAll(pool, /^\d{4}-\d{2}/.test(String(b.from || "")) ? b.from : null), ...(await state()) });
  if (action === "save") {
    if (!snOk(sn)) return json({ error: "Type the machine's serial number (Menu > System info > Device info, or the sticker at the back). Letters and digits only." }, 400);
    const name = String(b.name || "").trim().slice(0, 60), plant = String(b.plant || "").trim().slice(0, 10), from = /^\d{4}-\d{2}-\d{2}$/.test(String(b.from || "")) ? b.from : todayIST().slice(0, 8) + "01";
    if (plant && !isAdmin && !hrHasIn(u, "att.edit", plant)) return json({ error: "You do not have the attendance edit right in that plant" }, 403);
    if (cur && !editDev(cur)) return json({ error: "That machine is in a plant where you cannot change attendance" }, 403);
    const was = cur && cur.approved;
    // first approval: ask the machine to send all its punches again (it skipped them while it was waiting)
    await q(`INSERT INTO bio_dev(sn,name,plant,approved,apply_from,added_by) VALUES($1,$2,$3,TRUE,$4,$5)
      ON CONFLICT (sn) DO UPDATE SET name=EXCLUDED.name, plant=EXCLUDED.plant, approved=TRUE, blocked=FALSE, apply_from=EXCLUDED.apply_from, added_by=CASE WHEN bio_dev.added_by='' THEN EXCLUDED.added_by ELSE bio_dev.added_by END`, [sn, name, plant, from, me]);
    if (!was) await q("UPDATE bio_dev SET stamp='0', opstamp='0', cmd='CHECK', cmd_id=cmd_id+1, cmd_note='Waiting to ask the machine for all its punches' WHERE sn=$1", [sn]);
    const r = await rebuildAll(pool, from);
    return json({ ok: true, rebuilt: r, ...(await state()) });
  }
  if (!cur) return json({ error: "No such machine" }, 404);
  if (!editDev(cur)) return json({ error: "That machine is in a plant where you cannot change attendance" }, 403);
  if (action === "resend") { await q("UPDATE bio_dev SET stamp='0', opstamp='0', cmd='CHECK', cmd_id=cmd_id+1, cmd_note='Waiting to ask the machine for all its punches' WHERE sn=$1", [sn]); return json({ ok: true, ...(await state()) }); }
  if (action === "block" || action === "remove") {
    if (action === "remove") await q("DELETE FROM bio_dev WHERE sn=$1", [sn]); else await q("UPDATE bio_dev SET blocked=TRUE, approved=FALSE WHERE sn=$1", [sn]);
    const r = await rebuildAll(pool, cur.af || null); return json({ ok: true, rebuilt: r, ...(await state()) });
  }
  return json({ error: "Unknown action" }, 400);
}
// /api/bio/apply (POST): rebuild after an employee's Biometric ID was set on the Employee master; /api/bio/key: relay link keys (Admin)
export async function bioKeyApi(pool, me, m, b) {
  const q = async (t, p = []) => (await pool.query(t, p)).rows;
  const list = async () => (await q("SELECT id,label,created_by,created_at,last_used_at,last_pc,revoked FROM sync_keys WHERE kind='bio' ORDER BY id DESC LIMIT 20")).map((r) => ({ ...r, id: Number(r.id) }));
  if (m === "GET") return json({ keys: await list() });
  if (b.action === "new") {
    const n = await q("SELECT COUNT(*)::int AS n FROM sync_keys WHERE NOT revoked AND kind='bio'"); if (n[0].n >= 5) return json({ error: "There are already 5 working relay keys. Stop one you do not use first." }, 400);
    const label = String(b.label || "").trim().slice(0, 80) || "Office PC";
    const secret = randomBytes(24).toString("base64url");
    await q("INSERT INTO sync_keys(key_hash,label,created_by,kind) VALUES($1,$2,$3,'bio')", [sha(secret), label, me]);
    return json({ ok: true, secret, keys: await list() });
  }
  if (b.action === "revoke") { await q("UPDATE sync_keys SET revoked=TRUE WHERE id=$1 AND kind='bio'", [Number(b.id) || 0]); return json({ ok: true, keys: await list() }); }
  return json({ error: "Unknown action" }, 400);
}
