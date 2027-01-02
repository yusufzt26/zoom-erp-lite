// Employee self-service app (/my.html): sign-in with mobile number (or employee code) + PIN, and the employee's own "My" data.
// An employee session is kept apart from ERP logins (tables emp_logins / emp_sessions) and can reach only /api/ess/*:
// its own attendance, leave, salary build-up, applications and maintenance requests. It never sees /api/sync.
// Pure helpers are exported for test/ess.test.mjs; essApi() is called from netlify/functions/api.mjs with its database helpers.

import { newsItems, newsDiff } from "./essnews.mjs";
import { pushService } from "./pushsend.mjs";
import { subOk, deviceName } from "./push.mjs";
import { userHas, drStartOf, DR_FROM } from "./telegram.mjs";
import "../public/hr-calc.js"; // the same attendance rules as the ERP and the phone (sets globalThis.HRC)
const HRC = globalThis.HRC;

export const KINDS = ["leave", "short", "gate", "ot"];
export const LV_TYPES = ["CL", "SL", "EL", "LWP", "CO"];
// comp off (owner 2026-12-05): balance from the employee's final overtime marked comp off, less comp off taken or waiting (HRC.coBal)
export const CO_SQL = "SELECT data FROM records WHERE coll='leaves' AND NOT deleted AND data->>'eid'=$1 AND (data->>'kind'='ot' OR data->>'type'='CO')";
export function coFor(e, set, rows) { const b = HRC.coBal(rows, e, HRC.forEmp(set || {}, e)); return e && (HRC.anyCo(e) || b.earned || b.used || b.pend) ? b : null; }
// a comp-off application must fit in the balance left after comp off already waiting
export function coShort(b, days) { if (!b) return "Comp off is only for employees who get comp off for extra hours. Speak to HR."; const need = (+days || 0) * b.day; return need > b.left - b.pend ? `Not enough comp-off balance: ${HRC.dur(Math.max(0, b.left - b.pend)) || "none"} left, this needs ${HRC.dur(need)}` : ""; }
const ESS_DAYS = 90;
const MAX_TRIES = 5, LOCK_MIN = 15;

export const mob10 = (v) => String(v || "").replace(/\D/g, "").slice(-10);
export const ukey = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
export const attId = (code, m) => ukey(code).replace(/ /g, "") + "|" + m;
export const pinOk = (p) => /^\d{4,6}$/.test(String(p || ""));
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || "")) && !isNaN(new Date(d + "T00:00:00Z"));
const isTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t || ""));
const isUser = (md, n) => !!n && Array.isArray(md?.users) && md.users.some((u) => u && u.name === n);
const isHrDept = (d) => /^(hr|human resources?)$/i.test(String(d || "").trim());
const isSecDept = (d) => /^(security|gate|security guard|watchman)$/i.test(String(d || "").trim());

// rights the server needs for HR work, same rules as baseRights() in app.html: Admin all; hand-set v2 rights; else role defaults + HR / Security department
export function hrRights(u) {
  if (!u) return [];
  if (u.role === "Admin") return ["*"];
  if (Array.isArray(u.rights) && u.rights.includes("v2")) return u.rights.slice();
  const r = u.role === "Director" || u.role === "Approver" ? ["hr.view", "emp.view", "lv.view", "att.view", "sal.view", "gate.view", "adv.view", "kz.view", "fb.view"] : [];
  if (Array.isArray(u.rights)) return r;
  if (isHrDept(u.dept)) r.push("emp.view", "emp.create", "emp.edit", "lv.view", "lv.edit", "att.view", "att.create", "att.edit", "sal.view", "sal.edit", "gate.view", "gate.edit", "adv.view", "adv.edit", "kz.view", "kz.edit", "fb.view", "fb.edit");
  if (isSecDept(u.dept)) r.push("gate.view", "gate.edit");
  return r;
}
export const hrHas = (u, k) => { const r = hrRights(u); return r.includes("*") || r.includes(k); };
// plant-wise HR (same as seesBoth / okPlants / rightsIn in app.html): does this user work in that plant, with that right there?
export function userInPlant(u, pl) {
  if (!u) return false; if (u.role === "Admin" || u.role === "Director") return true; pl = pl || "P1";
  const both = (u.plants || (["Accounts", "Purchase"].includes(u.role) || isHrDept(u.dept) ? "both" : "own")) === "both" || !u.plant;
  if (!both && u.plant !== pl) return false;
  if (u.prights && typeof u.prights === "object" && Object.values(u.prights).some(Array.isArray)) return Array.isArray(u.prights[pl]) && u.prights[pl].length > 0;
  return true;
}
export function hrHasIn(u, k, pl) {
  if (!userInPlant(u, pl)) return false; if (u.role === "Admin") return true;
  if (u.prights && typeof u.prights === "object" && Array.isArray(u.prights[pl || "P1"])) return u.prights[pl || "P1"].includes(k);
  return hrHas(u, k);
}

// Accounts people (the person who pays): Accounts role by default, or acct.create / acct.edit / acct.book ticked, in that plant
export function acctIn(u, pl) {
  if (!u || !userInPlant(u, pl)) return false; if (u.role === "Admin") return true;
  const R = u.prights && typeof u.prights === "object" && Array.isArray(u.prights[pl || "P1"]) ? u.prights[pl || "P1"] : Array.isArray(u.rights) ? u.rights : u.role === "Accounts" ? ["acct.create"] : [];
  return R.some((k) => k === "acct.create" || k === "acct.edit" || k === "acct.book");
}
// the employee's HOD: "Reports to" on the Employee master if that person is a user, else the department head (Masters > Departments, or a user whose job is department head in that department)
// the HOD's own mobile number for MY ZT's "Call your HOD" button: the working employee whose name is the HOD's user name
export function hodTel(list, hod) {
  const k = ukey(hod); if (!k) return "";
  const x = (list || []).find((r) => r && ukey(r.name) === k && (r.status || "Active") !== "Left" && mob10(r.mobile).length === 10);
  return x ? mob10(x.mobile) : "";
}
export function hodFor(md, emp) {
  if (!emp) return "";
  if (isUser(md, emp.rep)) return emp.rep;
  const d = ukey(emp.dept); if (!d) return "";
  const dep = (md?.depts || []).find((x) => x && ukey(x.name) === d);
  if (dep && isUser(md, dep.hod)) return dep.hod;
  const u = (md?.users || []).find((x) => x && ["Department head", "Checker", "HOD"].includes(x.role) && ukey(x.dept) === d);
  return u ? u.name : "";
}
// a maintenance request as the employee app shows it (only what the raiser needs)
export const mrForEmp = (r) => ({ no: r.no, at: r.at, by: r.by || "", what: r.macName || r.area || "", prob: r.prob, type: r.type, status: r.status, who: r.who || "", action: r.action || "", img: r.img || "",
  doneAt: r.doneAt || "", hold: r.status === "On hold" && r.hold ? { by: r.hold.by, note: r.hold.note || "" } : null, hod: r.hod || "", hodOk: r.hodOk ? { by: r.hodOk.by, at: r.hodOk.at } : null, cl: !!r.cl, closed: r.closed ? { by: r.closed.by, at: r.closed.at, note: r.closed.note || "" } : null, log: Array.isArray(r.log) ? r.log.map((l) => ({ st: l.st, by: l.by, at: l.at })) : [] });
// the raiser (employee app) closes a request maintenance marked Done, or says it is not fixed (back to maintenance as Working)
export function mrCloseEmp(r, e, b, by, at) {
  if (!r || !e || String(r.eid || "") !== String(e.id)) return { error: "Not found", code: 404 };
  if (r.status !== "Done" || !r.cl || r.closed) return { error: r.closed || r.status === "Closed" ? "This request is already closed" : "Maintenance has not marked this done yet" };
  const note = String((b && b.note) || "").trim().slice(0, 500), x = { ...r, log: Array.isArray(r.log) ? r.log.slice() : [] };
  if (b && b.ok) { x.closed = { by, at, how: "raiser" }; x.log.push({ st: "Confirmed and closed", by, at }); }
  else { Object.assign(x, { status: "Working", doneBy: "", doneAt: "", downHrs: null, nf: { by, at, note } }); x.log.push({ st: "Not fixed: back to maintenance" + (note ? ": " + note : ""), by, at }); }
  return { mr: x };
}
// HR people (leave right lv.edit): they approve applications; Admins are told about every application
export const hrUsers = (md, pl) => (md?.users || []).filter((u) => u && u.role !== "Admin" && hrHasIn(u, "lv.edit", pl)).map((u) => u.name);
export const admins = (md) => (md?.users || []).filter((u) => u && u.role === "Admin").map((u) => u.name);

// salary in force for a month: hist [{ from: "YYYY-MM", type, rate }], latest from <= month
export function salFor(s, m) {
  if (!s) return null; const H = (Array.isArray(s.hist) ? s.hist : []).filter((h) => h && +h.rate > 0 && (!h.from || h.from <= m)).sort((a, b) => String(a.from || "").localeCompare(String(b.from || "")));
  const h = H[H.length - 1]; return h ? { type: h.type === "Daily" ? "Daily" : "Monthly", rate: +h.rate } : null;
}

// salary actually paid in an old month (imported by HR): only the amounts, not who entered it
const PAID_F = ["days", "gross", "pf", "esic", "pt", "adv", "other", "ded", "net", "ctcp", "pout", "bb", "bh", "bd", "eb", "eh", "ed", "lww", "ot", "add1", "add2", "can", "tds", "d1", "d2", "dim", "pres", "wo", "wos", "ho", "hos", "lop", "lb", "fctc"];
// payslip amounts HR imported for a month (payout, other additions, canteen, TDS, other deductions): numbers only
const ADJ_F = ["payout", "add1", "add2", "can", "tds", "d1", "d2"];
// reasons HR typed for canteen and the extra additions / deductions go with them, so the phone's slip shows the same heads
const ADJ_N = { can: "ncan", d1: "nd1", d2: "nd2", add1: "na1", add2: "na2" };
export function adjOf(s, m) { const p = s && s.adj && s.adj[m]; if (!p) return null; const o = {}; ADJ_F.forEach((f) => { if (+p[f] > 0) { o[f] = Math.round(+p[f]); const n = ADJ_N[f]; if (n && p[n]) o[n] = String(p[n]).slice(0, 40); } }); return Object.keys(o).length ? o : null; }
// payout (HR > Payout): once the Director has switched payslips over (settings "set-P1": live from a month) and approved the month,
// the employee gets only their own approved amount, score and attendance points; null while the sheet's payout is used
// MY ZT payout parts (own payout, expected payout, Payout tab, Friday reminder) show only to employees whose Payout page is on
// (Employee master > MY ZT pages). It is off for everyone by default (owner 2026-12-03: "keep changes only up to erp ... once we are
// ok with back tests we shall deploy updates to my zt"), so nothing shows until Admin, Director or HR turns it on for someone.
// MY ZT pages per employee: HRC.myPgOn(emp, key), keys in HRC.MYPG. A page that is off is hidden in MY ZT and refused here.
export const pgOn = (e, k) => HRC.myPgOn(e, k);
// MY MACHINE JOBS (owner 2026-12-13): the operator's planned jobs on their machine for the shift, until an hour after the shift ends.
// Other machines: from the shift start or punch-in (whichever is first). VMC machines (L.v, owner 2026-12-17 "only VMC machines"): only once the operator is inside the company (owner 2026-12-17: no live punch feed; "HOD should be able to control it, when they should see it"):
// the HOD marked them "At work" for that date + shift on the HOD board (opj record "w|<date>|<shift no.>|<employee id>", atw below; from 3 h before
// the shift), or a punch-in reached the ERP. The shift start alone opens nothing any more: until then the slot comes back in `lock` (no jobs, only a count). The list itself is made in the ERP by the planner / HOD browsers (coll "opj",
// record "plan-<plant>", see opjBuild in app.html); this picks the employee's slots. rec.sh = [[name,start,end]], rec.d = {date: [{mac,k,n,eid,J}]}.
const hmMin = (t) => { const a = String(t || "").split(":"); return (+a[0] || 0) * 60 + (+a[1] || 0); };
const dayN = (d) => Math.round(Date.parse(d + "T00:00:00Z") / 864e5);
// L.off = the HOD set Auto next job "Off" on that machine: the shop PC too shows only allotted jobs and opens no next job.
// shop = the department PC inside the company (owner 2026-12-24 "for shop pc, it should be auto alloted"): no At work gate (the PC is inside, so the
// shift start or a punch-in opens every machine like non-VMC ones) and every job of the shift shows without Allot. MY ZT keeps both (phone can be at home).
export function mjobPick(rec, e, nowD, nowM, inOf, atw, shop) {
  if (!rec || !rec.d || !Array.isArray(rec.sh) || !e) return null;
  const now = dayN(nowD) * 1440 + nowM, nk = ukey(e.name), vis = [], up = [], lock = [];
  Object.keys(rec.d).sort().forEach((d) => (rec.d[d] || []).forEach((L) => {
    if (!L || !(L.eid ? String(L.eid) === String(e.id) : nk && ukey(L.n) === nk)) return;
    const sh = rec.sh[L.k] || rec.sh[0]; if (!sh) return;
    const a = hmMin(sh[1]), b = hmMin(sh[2]), S = dayN(d) * 1440 + a, E = dayN(d) * 1440 + b + (b <= a ? 1440 : 0);
    const p = inOf ? String(inOf(d) || "") : "", pm = /^\d{1,2}[:.]\d{2}/.test(p) ? dayN(d) * 1440 + hmMin(p.replace(".", ":")) : null, punched = pm != null && pm >= S - 180 && pm <= E && pm <= now;
    // only what the HOD has allotted on the HOD board (owner 2026-12-14); urgent jobs always. na = jobs on the machine not allotted yet
    const J0 = L.J || [], x = { date: d, sh: sh[0], s: sh[1], e: sh[2], night: b <= a, mac: L.mac, J: J0.filter((j) => j && (j.u || j.al || (shop && !L.off))), na: shop && !L.off ? 0 : J0.filter((j) => j && !j.u && !j.al).length,
      // auto next job machine (HOD board tick): the machine's next jobs, opened by mjobFor once everything of the shift is done
      ...(L.au || (shop && L.nx) ? { au: 1, nx: (L.nx || []).filter((j) => j && j.sid) } : {}) };
    // VMC machines only (owner 2026-12-17 "for rest every machine they can see it live"): v from the ERP copy, else the machine name
    const gate = !shop && (L.v != null ? !!L.v : /vmc/i.test(String(L.mac || ""))), w = gate && typeof atw === "function" ? atw(d, L.k) : null, hod = !!(w && w.at) && now >= S - 180;
    if (!gate && now <= E + 60 && (now >= S || punched)) vis.push({ ...x, k: L.k, why: punched && pm < S ? "punch" : "shift", inT: punched ? p.slice(0, 5) : "" });
    else if (gate && now <= E + 60 && now >= S - 180 && (punched || hod)) vis.push({ ...x, k: L.k, why: punched ? "punch" : "hod", inT: punched ? p.slice(0, 5) : "", wAt: hod ? String(w.at) : "", wBy: hod ? String(w.by || "") : "" });
    else if (gate && now <= E && now >= S - 180) lock.push({ ...x, k: L.k, n: x.J.length, J: undefined, na: undefined });
    else if (S > now && S - now <= 18 * 60) up.push({ ...x, v: gate ? 1 : 0, J: undefined, na: undefined });
  }));
  return { vis, lock, next: vis.length || lock.length ? null : up.sort((x, y) => (x.date + x.s).localeCompare(y.date + y.s))[0] || null };
}
// Plant 1 job work job on a gun drill: sid "jw|<inward no.>|<line no.>" (opjBuild in app.html); its plan-step look-alike for mjobState / mjobHold
export const jwSid = (sid) => { const m = /^jw\|(.+)\|(\d+)$/.exec(String(sid || "")); return m ? { no: m[1], i: +m[2] } : null; };
export const jwStep = (jp) => ({ ...(jp.st ? { st: String(jp.st).slice(0, 10) } : {}), ...(jp.done ? { done: String(jp.done).slice(0, 10), act: jp.act || "" } : {}),
  // the HOD took back a Done that came from MY ZT (Job work plan ↺): that press no longer counts
  ...(!jp.done && jp.opDn ? { opBack: jp.opDn } : {}),
  // Hold (owner 2026-12-28 "give hold option as we have given in plant 2"): the job's own hold, like a plan step's s.ph / s.phl
  ...(jp.ph && typeof jp.ph === "object" ? { ph: jp.ph } : {}), ...(Array.isArray(jp.phl) ? { phl: jp.phl } : {}), jw: 1 });
// URGENT JOB on a machine (planner / VMC HOD ⚡ Urgent job in the ERP): sid "u|<urgent id>" on the ERP's copy, with the programmer (pg) and
// program ready (prog); Start / Hold / Stop work like a plan step's, kept in "a|u|<id>"; udn = the ERP has it done
export const urgSid = (sid) => /^u\|/.test(String(sid || ""));
export function urgOf(rec) { const M = new Map(); Object.values((rec && rec.d) || {}).forEach((L) => (L || []).forEach((x) => ((x && x.J) || []).forEach((j) => { if (j && j.u && urgSid(j.sid)) M.set(String(j.sid), j); }))); return M; }
export const urgStep = (j) => (j && j.udn ? { done: "1" } : {});
// a job's state for the phone: done by the HOD, said done by the operator, started, or not started
// SHOP PC helpers (see shop() in essApi). The job "Shop PC" in Users & rights; department match like the ERP's pplDeptIs
export const SHOP_ROLE = "Shop PC";
export const isShopPc = (u) => !!u && u.role === SHOP_ROLE;
const dk = (s) => ukey(s).toLowerCase();
export function deptIs(a, b) { const x = dk(a), y = dk(b); return !!x && !!y && (x === y || x.startsWith(y) || y.startsWith(x) || (/tool/.test(x) && /tool/.test(y)) || (/qc|quality/.test(x) && /qc|quality/.test(y)) || (/stor/.test(x) && /stor/.test(y)) || (/prog|cam/.test(x) && /prog|cam/.test(y))); }
// a plan step's person (typed, often only the first name) is this employee: full name, or the first word when only one person of the department has it
export function whoIs(who, e, E) { const w = ukey(who), n = ukey(e && e.name); if (!w || !n) return false; if (w === n) return true;
  if (w.includes(" ")) return false; const f = (x) => ukey(x).split(" ")[0]; return f(n) === w && (E || []).filter((x) => f(x.name) === w).length === 1; }
// can this person be picked on the shop PC now: a gated (VMC) machine slot opens only with the HOD's At work mark or a punch-in (mjobPick);
// a VMC person with no machine this shift has nothing to open; other departments are open
export function shopGate(R, e, dep) {
  if (R && R.vis && R.vis.length) return { ok: true, why: "", mac: R.vis.map((v) => v.mac).join(", "), at: R.vis.map((v) => v.why === "punch" ? "punched in " + v.inT : v.why === "hod" ? "at work" : "").filter(Boolean)[0] || "" };
  if (R && R.lock && R.lock.length) return { ok: false, why: "Waiting for your HOD to mark you at work", mac: R.lock.map((v) => v.mac).join(", ") };
  if (/vmc/i.test(String(dep || "")) || /vmc/i.test(String((e && e.dept) || ""))) return { ok: false, why: R && R.next ? `Your shift on ${R.next.mac} starts at ${R.next.s}` : "No machine for you in this shift", mac: R && R.next ? R.next.mac : "" };
  return { ok: true, why: "", mac: "" };
}
/* SHOP PC GRAPHS (owner 2026-12-23 "what graphs can be added for employees in this blank area", picked pictures 1, 3, 4; no Star of the week).
   Under the names, for the whole department: Today's jobs (done / running / waiting / late), Machines now (running, not started, free, under repair)
   or, for a department with no machines (Tool Room…), Moulds on the bench, Jobs done this week (Fri–Thu, day vs night shift) and the Week's dispatch
   with this department's open jobs per project. After a name is tapped: that person's own jobs done this week, on-time and hours today.
   Pure: the server reads the records once (cached 60 s per plant + department) and this works the figures out. No customer names, no money.
   "Done" = the operator pressed Stop (finished) or the step was ticked Done; plan-sheet imports do not count. Late counts only the last 14 days. */
const istDay = (iso) => { const t = Date.parse(iso || ""); return isNaN(t) ? "" : new Date(t + 330 * 60000).toISOString().slice(0, 10); };
const addD = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const floorWeek = (d) => addD(d, -((new Date(d + "T00:00:00Z").getUTCDay() + 2) % 7)); // Friday, like Week's dispatch
const vmcStep = (s) => /vmc|side setting|angular/i.test(String(s.op || "")) || (/vmc/i.test(String(s.mac || "")) && !/program/i.test(String(s.op || "")));
export function floorStepIn(s, dep) { return !!s && (vmcStep(s) ? deptIs("VMC", dep) : deptIs(s.dept, dep)); }
// when a step was finished: the operator's Stop first, then the ERP's Done tick (a plan-sheet import is not a finish)
export function floorFin(s, a) {
  if (dnOk(s, a) && a.dn.at) return istDay(a.dn.at);
  if (s && s.opDone && s.opDone.at) return istDay(s.opDone.at);
  if (s && s.done && s.doneBy !== "Sheet import" && /^\d{4}-\d{2}-\d{2}/.test(String(s.done))) return String(s.done).slice(0, 10);
  return "";
}
const FLOOR_C = new Map();
// Plant 1 gun drills board (owner 2026-12-30 "jobs displayed here should be visible to operators, on shop floor PC and MY ZT app, running jobs and
// next jobs planned"): the Machines board columns the ERP puts on the Plant 1 copy (rec.b, jwpBoardOpj in app.html): [{m,no,n,J:[{r,c,j,q,in,w,h,s,e,o}]}]
export function gdBoard(rec) {
  if (!rec || rec.plant !== "P1" || !Array.isArray(rec.b) || !rec.b.length) return null;
  return { at: rec.at || "", L: rec.b.slice(0, 20).map((x) => ({ m: String(x.m || ""), no: +x.no || 0, n: +x.n || 0, J: (Array.isArray(x.J) ? x.J : []).slice(0, 12) })) };
}
export function floorDash({ dep, E, steps, A, rec, macs, mreqs, wk, nowD, nowM }) {
  const ws = floorWeek(nowD), late0 = addD(nowD, -14), now = dayN(nowD) * 1440 + nowM, Ag = (sid) => A.get(String(sid)) || null;
  const EK = new Map(E.map((e) => [ukey(e.name), e])), byWho = (w) => E.find((e) => whoIs(w, e, E)) || null;
  // the department's machines (Maintenance machine master), and the machine plan slots on them or with its people
  const mk = (x) => ukey(x).replace(/ /g, ""), M = [], MK = new Map();
  (macs || []).forEach((m) => { if (!m || m.status === "Scrapped" || !(deptIs(m.dept, dep) || (deptIs("VMC", dep) && /vmc/i.test(String(m.type || m.name || ""))))) return;
    const o = { id: String(m.id || ""), n: String(m.code || m.name || ""), s: [] }; M.push(o); [m.name, m.code, m.name && m.code ? `${m.name} (${m.code})` : ""].forEach((x) => { if (x) MK.set(mk(x), o); }); });
  const slot = (L) => { const p = String(L.mac || "").match(/\(([^)]+)\)\s*$/); return MK.get(mk(L.mac)) || (p && MK.get(mk(p[1]))) || null; };
  const todaySid = new Set(), slotSid = new Set();
  Object.keys((rec && rec.d) || {}).forEach((d) => ((rec.d[d]) || []).forEach((L) => {
    if (!L) return; let m = slot(L); const mine = (L.eid && E.some((e) => String(e.id) === String(L.eid))) || EK.has(ukey(L.n));
    if (!m && !mine) return; if (!m) { m = { id: "", n: String(L.mac || ""), s: [] }; M.push(m); MK.set(mk(L.mac), m); }
    const sh = (rec.sh || [])[L.k] || (rec.sh || [])[0]; if (!sh) return; const a = hmMin(sh[1]), b = hmMin(sh[2]), S = dayN(d) * 1440 + a, Z = dayN(d) * 1440 + b + (b <= a ? 1440 : 0);
    m.s.push({ S, Z, t: sh[1], n: String(L.n || ""), J: (L.J || []).filter(Boolean) });
    (L.J || []).forEach((j) => { if (j && j.sid) { slotSid.add(String(j.sid)); if (d === nowD) todaySid.add(String(j.sid)); } });
  }));
  const D = steps.filter((x) => x && x.s && x.s.id && (floorStepIn(x.s, dep) || slotSid.has(String(x.s.id))));
  const SM = new Map(D.map((x) => [String(x.s.id), x]));
  // 1. today's jobs
  const T = { done: 0, run: 0, wait: 0, late: 0 };
  D.forEach(({ s }) => { if (s.hold) return; const a = Ag(s.id), f = floorFin(s, a);
    if (f) { if (f === nowD) T.done++; return; } if (s.done) return;
    if (s.pe && s.pe < nowD) { if (s.pe >= late0) T.late++; return; }
    if (s.st || (a && a.st)) T.run++; else if ((s.ps && s.ps <= nowD) || todaySid.has(String(s.id))) T.wait++; });
  // 2. machines now (or the moulds on the bench for a department with no machines)
  let mac = null, bench = null;
  if (M.length) {
    const down = new Map(); (mreqs || []).forEach((r) => { if (r && r.mac && ["Open", "Working"].includes(r.status) && (r.type === "Breakdown" || r.downFrom)) down.set(String(r.mac), r); });
    mac = M.slice(0, 16).map((m) => {
      const r = m.id && down.get(m.id); if (r) return { m: m.n, st: "x", t: String(r.prob || r.type || "Breakdown").slice(0, 60), since: String(r.downFrom || "").slice(11, 16) || istDay(r.at).slice(5).split("-").reverse().join("/") };
      const cur = m.s.filter((x) => x.S <= now && now <= x.Z), J = cur.flatMap((x) => x.J.map((j) => ({ ...j, n: x.n })));
      const run = J.find((j) => { const x = SM.get(String(j.sid)), a = Ag(j.sid); return (a && a.st || x && x.s.st) && !(x && floorFin(x.s, a)) && !(x && x.s.done); });
      if (run) { const x = SM.get(String(run.sid)), hd = x ? mjobHold(x.s, Ag(run.sid)) : null;
        return { m: m.n, st: hd ? "h" : "r", t: [run.p, run.pl].filter(Boolean).join(" · "), op: run.op || "", n: run.n, why: hd ? hd.why : "" }; }
      const open = J.filter((j) => { const x = SM.get(String(j.sid)); return j.u || !(x && (x.s.done || floorFin(x.s, Ag(j.sid)))); });
      if (open.length) return { m: m.n, st: "w", t: `${open.length} job${open.length > 1 ? "s" : ""} not started`, n: cur[0].n };
      const nx = m.s.filter((x) => x.S > now && x.S - now <= 18 * 60 && x.J.length).sort((x, y) => x.S - y.S)[0];
      return { m: m.n, st: "f", t: nx ? `Next job at ${nx.t}` : "No job planned", n: cur[0] ? cur[0].n : "" };
    });
  } else {
    const P = new Map(); D.forEach(({ p, s }) => { (P.get(p) || P.set(p, []).get(p)).push(s); });
    bench = [...P.entries()].map(([p, L]) => {
      const fin = (s) => !!(floorFin(s, Ag(s.id)) || s.done), open = L.filter((s) => !fin(s) && !s.hold);
      const now1 = open.filter((s) => s.st || (Ag(s.id) && Ag(s.id).st) || (s.ps && s.ps <= addD(nowD, 1)) || (s.pe && s.pe < nowD && s.pe >= late0));
      if (!now1.length) return null;
      const who = [...new Set(now1.filter((s) => s.st || (Ag(s.id) && Ag(s.id).st)).map((s) => String(s.who || "").trim().split(/\s+/)[0]).filter(Boolean))].slice(0, 3);
      const due = open.map((s) => s.pe).filter(Boolean).sort()[0] || "", st = now1.find((s) => s.st || (Ag(s.id) && Ag(s.id).st));
      return { p, done: L.length - open.length, tot: L.length, op: String((st || now1[0]).op || ""), who, due, late: !!(due && due < nowD) };
    }).filter(Boolean).sort((a, b) => (b.late - a.late) || String(a.due || "9").localeCompare(String(b.due || "9")) || a.p.localeCompare(b.p));
    bench = { n: bench.length, L: bench.slice(0, 5) };
  }
  // 3. finished this week, by day and shift, and per person (for their own page)
  const days = [0, 1, 2, 3, 4, 5, 6].map((i) => ({ d: addD(ws, i), day: 0, night: 0 })), per = {};
  D.forEach(({ s }) => { const a = Ag(s.id), f = floorFin(s, a); if (!f || f < ws || f > nowD) return; const i = dayN(f) - dayN(ws), night = !!(a && /night/i.test(String(a.sh || "")));
    days[i][night ? "night" : "day"]++;
    const e = (a && a.eid && E.find((x) => String(x.id) === String(a.eid))) || (s.opDone && EK.get(ukey(s.opDone.by))) || byWho(s.who); if (!e) return;
    const o = per[e.id] || (per[e.id] = { d: [0, 0, 0, 0, 0, 0, 0], on: 0, late: 0 }); o.d[i]++; if (s.pe) { if (f <= s.pe) o.on++; else o.late++; } });
  // 4. this week's dispatch list, with this department's open jobs on each project
  let disp = null;
  if (wk && wk.items && wk.items.length) {
    const left = new Map(); D.forEach(({ p, s }) => { if (!s.done && !s.hold && !floorFin(s, Ag(s.id))) left.set(p, (left.get(p) || 0) + 1); });
    const R = wk.items.filter((it) => it.rm !== "rm" && it.rm !== "ex").map((it) => ({ no: it.no, day: it.day || "", ok: !!it.act, late: !it.act && !!it.day && it.day < nowD, left: left.get(String(it.no).toUpperCase()) || 0 }))
      .sort((a, b) => (a.ok - b.ok) || (b.late - a.late) || String(a.day).localeCompare(String(b.day)));
    disp = { a: wk.a, b: wk.b, ready: R.filter((r) => r.ok).length, tot: R.length, L: R.slice(0, 5), more: Math.max(0, R.length - 5) };
  }
  return { day: nowD, ws, today: T, mac, bench, week: days.map((x) => ({ d: x.d, day: x.day, night: x.night })), night: days.some((x) => x.night), disp, per };
}
// Hold (owner 2026-12-22 "in between, add HOLD, reason for hold is required, for every user"): a started job held with a reason.
// The operator's hold is a.ph {at, d, why} on the opj record (a.re {at, of} = started again); the ERP's is the step's s.ph {at, why, by}.
// The newest hold still open counts: an ERP hold ends when the operator starts again after it; an operator hold ends when the ERP ended it (s.phl at).
export function mjobHold(s, a) {
  if (s && s.done) return null; const L = (s && s.phl) || [], c = [];
  if (a && a.ph && !L.some((h) => h && h.at === a.ph.at)) c.push({ at: String(a.ph.at || ""), why: String(a.ph.why || ""), by: String(a.n || "") });
  if (s && s.ph && !(a && a.re && String(a.re.at) > String(s.ph.at || ""))) c.push({ at: String(s.ph.at || ""), why: String(s.ph.why || ""), by: String(s.ph.by || "") });
  return c.sort((x, y) => y.at.localeCompare(x.at))[0] || null;
}
export const holdWhy = (v) => { const w = String(v || "").replace(/\s+/g, " ").trim().slice(0, 200); return w.length >= 3 ? w : ""; };
// an operator's Done the HOD sent back (s.opBack = that Done's time) does not count: the job is running again
const dnOk = (s, a) => !!(a && a.dn) && !(s && s.opBack && s.opBack === a.dn.at);
// the first earlier step of the same plate that is still open in the plan, "" when none (owner 2026-12-27: ZT2444 Assembly was started on the
// Tool Room shop PC while every earlier step of the plate was open). Plate steps follow the plan's order; Bench work starts after gun drilling
// OR VMC finishing, whichever is done first (owner 2026-12-22). Only a warning: the person can still start after saying yes.
export function stepWait(S, s) {
  if (!s || s.g !== "op" || !ukey(s.plate) || !Array.isArray(S)) return "";
  const pl = ukey(s.plate), P = S.filter((x) => x && x.g === "op" && ukey(x.plate) === pl), i = P.findIndex((x) => String(x.id) === String(s.id)); if (i < 1) return "";
  const dn = (x) => !!x.done && x.done !== "false", B0 = P.slice(0, i), orOne = (x) => /gun\s*drill|vmc\s*finish/i.test(String(x.op || ""));
  let B = B0.filter((x) => !dn(x));
  // with one of the two done, the other and its programming (Finishing programming feeds VMC finishing) are not waited for (ZT2407 bench, 2026-12-27)
  if (/^\s*bench\s*work/i.test(String(s.op || "")) && B0.some((x) => orOne(x) && dn(x))) B = B.filter((x) => !orOne(x) && !/finish\w*\s*program/i.test(String(x.op || "")));
  return B.length ? String(B[0].op || "an earlier step") : "";
}
// 💬 message from the HOD board on a plan step (s.msg = {t,by,at}, owner 2027-01-02 "need communication option with drilling operator and toolmaker"):
// goes on the job card on the shop PC and in MY ZT with this step's 👁 Seen / reply (opj a.mr), only while that answers the same message (mr.of = msg.at)
export function msgOf(s, a) {
  const m = s && s.msg; if (!m || typeof m !== "object" || !String(m.t || "").trim()) return {};
  const r = a && a.mr && a.mr.of === m.at ? a.mr : null;
  return { msg: { t: String(m.t), by: String(m.by || ""), at: String(m.at || "") }, ...(r ? { mr: r } : {}) };
}
export const msgTxt = (v) => String(v || "").replace(/\s+/g, " ").trim().slice(0, 200);
export function mjobState(s, a) { if (s && s.done) return "done"; if ((s && s.opDone) || dnOk(s, a)) return "said"; if ((s && s.st) || (a && a.st)) return "run"; return ""; }

export const PG_OFF = "This is turned off for you in MY ZT. Speak to HR.";
const APP_PG = { leave: "leave", short: "leave", gate: "gate", ot: "ot" };
export const appPg = (kind) => APP_PG[kind] || "leave";
export function poutOf(set, rec, eid, m) {
  if (!set || !set.live || (set.from && m < set.from) || !rec || !rec.ok || !rec.ok.per) return null;
  const q = rec.ok.per[eid] || { a: 0 }; const n = (v) => (v == null || v === "" || !isFinite(+v) ? null : +v);
  return { a: Math.max(0, Math.round(+q.a || 0)), s: n(q.s), p: n(q.p), by: ["prod", "vmc", "cam"].includes(q.by) ? q.by : "" };
}
// the running month's expected payout of one employee (pout "est-<plant>-<month>", kept by the ERP while the Director has it open):
// only when the Director turned "Show each employee their expected payout" on, only the caller's own row, only the month it is for
// the plant's sales reached that month's sales target (pout "est-<plant>-<month>"): the month, or "" (no figures go to MY ZT or the ERP)
// the Friday that starts the dispatch week of t (Fri->Thu), moved by k days
export function wkdA(t, k = 0) { const d = new Date(t + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 2) % 7 + k); return d.toISOString().slice(0, 10); }
export function saleHit(est, m) { return est && est.m === m && +est.tgt > 0 && +est.sold >= +est.tgt ? m : ""; }
export function pestOf(set, est, eid, m) {
  if (!set || !set.est || !est || est.m !== m || !est.per || !est.per[eid]) return null;
  const q = est.per[eid], n = (v) => (v == null || v === "" || !isFinite(+v) ? null : Math.max(0, Math.round(+v)));
  const h = (est.hist && est.hist[eid]) || {}, days = Object.keys(h).filter((d) => /^\d{2}$/.test(d)).sort().map((d) => [m + "-" + d, n(h[d]) || 0]);
  return { now: n(q.now), pace: n(q.pace), tgt: n(q.tgt), s: q.s == null ? null : Math.round(+q.s || 0), by: ["prod", "vmc", "cam"].includes(q.by) ? q.by : "", day: String(est.day || ""), sale: n(est.tgt), be: n(est.be), sold: n(est.sold), at: String(est.at || ""), days: days.slice(-31) };
}
export function paidOf(s, m) { const p = s && s.paid && s.paid[m]; if (!p) return null; const o = {}; PAID_F.forEach((f) => { if (p[f] != null && p[f] !== "") o[f] = +p[f] || 0; }); return o; }

// an application typed by the employee, checked and made into the record kept in collection "leaves"
/* a real reason: at least 4 letters, not just "." or "ok" */
export const reasonOk = (s) => (String(s || "").match(/[\p{L}]/gu) || []).length >= 4;
export function cleanApp(b, emp, today) {
  const kind = KINDS.includes(b?.kind) ? b.kind : ""; if (!kind) return { error: "Pick leave, short leave, gate pass or overtime" };
  const reason = String(b.reason || "").trim().replace(/\s+/g, " ").slice(0, 500); if (!reasonOk(reason)) return { error: "Write the reason (at least a few words)" };
  const from = String(b.from || ""); if (!isDate(from)) return { error: "Pick the date" };
  const back = new Date(today + "T00:00:00Z"); back.setUTCDate(back.getUTCDate() - 7);
  if (from < back.toISOString().slice(0, 10)) return { error: "The date is more than a week ago. Ask HR to enter it." };
  const o = { kind, from, to: from, reason };
  if (kind === "leave") {
    const to = String(b.to || from); if (!isDate(to) || to < from) return { error: "The 'to' date is before the 'from' date" };
    const span = (new Date(to + "T00:00:00Z") - new Date(from + "T00:00:00Z")) / 864e5; if (span > 60) return { error: "Leave of more than 60 days: please speak to HR" };
    // the phone sends a plain leave application (type "L"); HR can still enter CL / SL / EL / LWP from the ERP
    const type = b.type == null || b.type === "" || b.type === "L" ? "L" : b.type; if (type !== "L" && !LV_TYPES.includes(type)) return { error: "Pick the type of leave" };
    Object.assign(o, { to, type, half: from === to && b.half ? (b.half === "second" ? "second" : "first") : "" });
  } else if (kind === "ot") {
    // overtime: from and to times on that date; it may run past midnight (to earlier than from = next morning)
    const tFrom = String(b.tFrom || ""), tTo = String(b.tTo || "");
    if (!isTime(tFrom) || !isTime(tTo) || tTo === tFrom) return { error: "Give the time overtime starts and ends" };
    const a = +tFrom.slice(0, 2) * 60 + +tFrom.slice(3); let z = +tTo.slice(0, 2) * 60 + +tTo.slice(3); if (z < a) z += 1440;
    if (z - a < 15) return { error: "Overtime of less than 15 minutes is not applied for" };
    if (z - a > 16 * 60) return { error: "More than 16 hours of overtime: please speak to HR" };
    const ahead = new Date(today + "T00:00:00Z"); ahead.setUTCDate(ahead.getUTCDate() + 31);
    if (from > ahead.toISOString().slice(0, 10)) return { error: "Apply for overtime up to a month ahead" };
    Object.assign(o, { tFrom, tTo, mins: z - a });
  } else {
    const tFrom = String(b.tFrom || ""), tTo = String(b.tTo || "");
    if (!isTime(tFrom) || !isTime(tTo) || tTo <= tFrom) return { error: "Give the time out and the time back" };
    const mins = (+tTo.slice(0, 2) * 60 + +tTo.slice(3)) - (+tFrom.slice(0, 2) * 60 + +tFrom.slice(3));
    if (kind === "short" && mins > 180) return { error: "A short leave is up to 3 hours. Apply for half-day leave instead." };
    Object.assign(o, { tFrom, tTo, mins });
    if (kind === "gate") o.gpType = b.gpType === "Official" ? "Official" : "Personal";
  }
  o.eid = String(emp.id); o.emp = String(emp.code || ""); o.name = String(emp.name || ""); o.dept = String(emp.dept || ""); o.plant = String(emp.plant || "P1");
  return { app: o };
}
// ---------- part 2: salary advance, kaizen, anonymous feedback ----------
export const KZ_CATS = ["Safety", "Quality", "Productivity", "Cost saving", "5S / workplace", "Machine / tool", "Other"];
export const FB_CATS = ["Suggestion", "Complaint", "Safety", "Behaviour / harassment", "Canteen / facilities", "Other"];
const text = (v, n) => String(v || "").trim().replace(/[ \t]+/g, " ").slice(0, n);
export function cleanAdv(b, emp) {
  const amt = Math.round(+b?.amt || 0); if (!(amt >= 100)) return { error: "Type the amount you need" }; if (amt > 500000) return { error: "That amount is too large: please speak to HR" };
  const months = Math.round(+b.months || 0); if (!(months >= 1 && months <= 12)) return { error: "Pick in how many months it is to be recovered (1 to 12)" };
  const reason = text(b.reason, 500); if (!reasonOk(reason)) return { error: "Write the reason (at least a few words)" };
  return { adv: { amt, months, reason, eid: String(emp.id), emp: String(emp.code || ""), name: String(emp.name || ""), dept: String(emp.dept || ""), plant: String(emp.plant || "P1") } };
}
// advance above the eligibility HR set on the salary (sal.advLim, never sent to MY ZT): the employee must name a guarantor,
// another working employee of the same plant. The amount asked plus what is still to recover from earlier advances is checked.
export function advOver(sal, paidAdvs, amt, today) {
  const lim = Math.round(+(sal && sal.advLim) || 0); if (!(lim > 0)) return false;
  const owed = HRC.advDue((paidAdvs || []).filter((a) => a && a.status === "Paid"), HRC.addMon(String(today).slice(0, 7), -1)).left;
  return Math.round(+amt || 0) + owed > lim;
}
// owner 2026-12-17: amount asked + still to recover from earlier advances, against the monthly salary in force (a day wage counts as
// hrset.otDiv days, 26 by default). Owner 2026-12-22: above 90% the employee is not eligible and cannot ask in MY ZT at all
// ("tell them to discuss with HR"); HR can still enter such an advance in the ERP. Up to 90%: a guarantor only above HR's own lower
// eligibility (sal.advLim). MY ZT gets only yes / no and a message, never an amount. No salary set: only sal.advLim counts.
export const ADV_G_PCT = 90, ADV_CAP_MSG = "Not eligible for this amount. Please discuss with HR.";
export function advCheck(sal, paidAdvs, amt, today, set) {
  const need0 = advOver(sal, paidAdvs, amt, today), r = salFor(sal, String(today).slice(0, 7)); if (!r) return { need: need0, cap: false };
  const mon = r.type === "Daily" ? r.rate * (+(set && set.otDiv) > 0 ? +set.otDiv : 26) : r.rate;
  const tot = Math.round(+amt || 0) + HRC.advDue((paidAdvs || []).filter((a) => a && a.status === "Paid"), HRC.addMon(String(today).slice(0, 7), -1)).left;
  const cap = tot > Math.floor(mon * ADV_G_PCT / 100); return { need: !cap && need0, cap };
}
export const guarList = (emps, e) => (emps || []).filter((g) => g && String(g.id) !== String(e.id) && (g.status || "Active") !== "Left" && (g.plant || "P1") === (e.plant || "P1"))
  .map((g) => ({ id: String(g.id), name: String(g.name || ""), code: String(g.code || ""), dept: String(g.dept || "") })).sort((a, b) => a.name.localeCompare(b.name));
// an advance this employee stands guarantee for, as their own MY ZT shows it: who, how much and how far it is paid back, never the reason
export const guarFor = (a) => a && !["Cancelled", "Rejected"].includes(a.status) ? { no: a.no, name: String(a.name || ""), emp: String(a.emp || ""), dept: String(a.dept || ""), amt: +a.amt || 0, months: +a.months || 0, status: a.status, at: a.at || "", from: a.from || "", skip: a.skip || [], paidOn: a.paidOn || "" } : null;
// a photo from the phone: a JPEG or PNG data URL, already made small by the app (about 100 KB)
export const imgOk = (v) => typeof v === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length <= 600000;
import { randomBytes as cryptoRandom } from "node:crypto";
// maintenance request photos (collection mrimg): a random key, so a request that is renumbered keeps its photo
export const MRIMG_RE = /^m[A-Za-z0-9_-]{10,20}$/;
export const mrImgId = () => "m" + cryptoRandom(9).toString("base64url");
// anonymous feedback photos (collection fbimg, owner 2026-12-19: "if somebody wants to send pictures"): up to FB_IMGS photos, a random key each,
// kept with only the plant (no employee, no time); the app re-draws each photo, so nothing from the camera (place, phone) goes with it
export const FB_IMGS = 3;
export const FBIMG_RE = /^f[A-Za-z0-9_-]{10,20}$/;
export const fbImgId = () => "f" + cryptoRandom(9).toString("base64url");
export function cleanKz(b, emp) {
  const title = text(b?.title, 120); if ((title.match(/\p{L}/gu) || []).length < 4) return { error: "Give the kaizen a short title" };
  const before = text(b.before, 1500), after = text(b.after, 1500), benefit = text(b.benefit, 800);
  if (!reasonOk(before)) return { error: "Write the problem, or how it was before" };
  if (!reasonOk(after)) return { error: "Write what you changed, and how it is now" };
  if (!imgOk(b.imgB) || !imgOk(b.imgA)) return { error: "Add a photo from before and a photo from after" };
  const cat = KZ_CATS.includes(b.cat) ? b.cat : "Other";
  return { kz: { title, before, after, benefit, cat, mac: text(b.mac, 60), eid: String(emp.id), emp: String(emp.code || ""), name: String(emp.name || ""), dept: String(emp.dept || ""), plant: String(emp.plant || "P1") }, imgB: b.imgB, imgA: b.imgA };
}
// anonymous feedback: no employee id, name, code or time of day is kept; only the date, plant, kind and the words
export function cleanFb(b, emp, today) {
  const t = text(b?.text, 2000); if ((t.match(/\p{L}/gu) || []).length < 10) return { error: "Write your feedback (a sentence or more)" };
  const imgs = b.imgs == null ? [] : b.imgs; if (!Array.isArray(imgs) || imgs.length > FB_IMGS || !imgs.every(imgOk)) return { error: `A photo could not be sent. Send up to ${FB_IMGS} photos, or send without photos.` };
  return { fb: { date: today, plant: String(emp.plant || "P1"), cat: FB_CATS.includes(b.cat) ? b.cat : "Other", text: t, status: "New" }, imgs };
}
const KL = { leave: "Leave", short: "Short leave", gate: "Gate pass", ot: "Overtime" };
const dm = (d) => { const [y, m, dd] = String(d).split("-"); return `${dd}/${m}`; };
export const appWhat = (a) => a.kind === "leave" ? `${a.type === "L" ? "Leave" : a.type === "CO" ? "Comp off" : a.type} ${dm(a.from)}${a.to !== a.from ? " to " + dm(a.to) : a.half ? " (half day)" : ""}${a.days != null ? ` · ${a.days} day${a.days === 1 ? "" : "s"}` : ""}` : `${dm(a.from)} ${a.tFrom} to ${a.tTo}${a.gpType ? " · " + a.gpType : ""}`;
export const appTitle = (a) => `${KL[a.kind] || "Application"} LV-${a.no}`;

// CAPA (QC): what an employee sees of a CAPA allotted to them, and their RCA reply
export const capaForEmp = (c) => ({ no: c.no, date: c.date || "", src: c.src || "", job: c.job || "", cust: c.cust || "", part: c.part || "", prob: c.prob || "", dept: c.dept || "", loss: Array.isArray(c.loss) ? c.loss : [],
  due: c.due || "", status: c.status || "Open", root: c.root || "", corr: c.corr || "", prev: c.prev || "", back: c.status === "Allotted" ? c.backNote || "" : "", allotBy: c.allotBy || "", allotAt: c.allotAt || "", rcaAt: c.rcaAt || "", rcaFirst: c.rcaFirst || c.rcaAt || "", dueOn: rcaDue(c), backN: +c.backN || 0, closed: c.closed || "" });
// RCA due date: the target date QC set, else 3 days after QC allotted it
export function rcaDue(c) { if (c && /^\d{4}-\d{2}-\d{2}$/.test(c.due || "")) return c.due; const a = String(c && c.allotAt || "").slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(a)) return ""; const d = new Date(a + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + 3); return d.toISOString().slice(0, 10); }
// RCA part of the score for a month (10 points): full when nothing was given; −3 for an RCA first sent after its due date in that month,
// −5 for each RCA still not sent and past its due date (as of the month end or today), −1 for each time QC sent one back in that month. Never below 0.
// Being named as the cause of a CAPA does not cut anything (owner 2026-12-01: build as shown, so people report problems honestly).
export function rcaPart(L, mo, today) {
  const end = mo + "-31", asOf = today < end ? today : end; let late = 0, over = 0, back = 0, given = 0, onTime = 0;
  for (const c of L || []) {
    const due = rcaDue(c); if (!due || !c.allotAt || String(c.allotAt).slice(0, 10) > asOf) continue;
    const sent = String(c.rcaFirst || c.rcaAt || "").slice(0, 10);
    if (sent) { if (sent.slice(0, 7) === mo) { given++; if (sent > due) late++; else onTime++; } }
    else if (c.status === "Allotted" && due < asOf) over++;
    if (+c.backN && String(c.backAt || "").slice(0, 7) === mo) back += +c.backN;
  }
  return { pts: Math.max(0, 10 - 3 * late - 5 * over - back), late, over, back, given, onTime };
}
export function rcaSubmit(c, e, b, by, at) {
  if (!c) return { error: "This CAPA is not there any more", code: 404 };
  if (String(c.rcaEid || "") !== String(e.id)) return { error: "This CAPA is not allotted to you", code: 403 };
  if (c.status !== "Allotted") return { error: c.status === "Closed" ? "This CAPA is already closed" : "Your RCA is already with QC", code: 409 };
  const t = (v) => String(v || "").trim().slice(0, 2000);
  const root = t(b.root), corr = t(b.corr), prev = t(b.prev);
  if (!root) return { error: "Write the root cause: why it happened" };
  if (!corr) return { error: "Write the corrective action: what was done to fix it" };
  return { capa: { ...c, root, corr, prev, status: "RCA given", rcaBy: by, rcaAt: at, rcaFirst: c.rcaFirst || at, backNote: "", rcaOrig: { root, corr, prev }, edBy: by, edAt: at } };
}

export function essApi(ctx) {
  const { q, HIST, json, body, hashPass, checkPass, sha, randomBytes, randomInt, mastersDoc, notify, todayIST, help, remind, reminds } = ctx;
  const put = async (coll, id, data, by) => (await q(HIST("INSERT INTO records(coll,id,data,deleted,rev,created_rev,updated_by) VALUES($1,$2,$3,FALSE,nextval('rev_seq'),currval('rev_seq'),$4) ON CONFLICT (coll,id) DO UPDATE SET data=EXCLUDED.data,deleted=FALSE,rev=EXCLUDED.rev,updated_at=NOW(),updated_by=EXCLUDED.updated_by"), [coll, id, JSON.stringify(data), by]))[0];
  const one = async (coll, id) => { const r = await q("SELECT data FROM records WHERE coll=$1 AND id=$2 AND NOT deleted", [coll, id]); return r[0] ? r[0].data : null; };
  const empById = async (id) => { const r = await q("SELECT id,data FROM records WHERE coll='emps' AND id=$1 AND NOT deleted", [String(id)]); return r[0] ? { ...r[0].data, id: r[0].id } : null; };
  const working = (e) => e && (e.status || "Active") !== "Left";
  const label = (e) => `${e.name || ""} (${e.code || ""})`;

  async function empAuth(req) {
    const h = req.headers.get("authorization") || ""; const t = h.startsWith("Bearer ") ? h.slice(7) : ""; if (!t) return null;
    const r = await q("SELECT s.emp_id FROM emp_sessions s JOIN emp_logins l ON l.emp_id=s.emp_id WHERE s.token_hash=$1 AND s.expires_at>NOW() AND l.active", [sha(t)]);
    if (!r[0]) return null; const e = await empById(r[0].emp_id); return working(e) ? e : null;
  }
  // next number for an application or a maintenance request, under a lock so two people never get the same one
  // next number for an application or a maintenance request; if two people take the same number at once, the insert below tries the next one
  async function nextNo(coll) { const r = await q("SELECT COALESCE(MAX(CASE WHEN data->>'no' ~ '^[0-9]+$' THEN (data->>'no')::bigint END),0)::bigint AS n FROM records WHERE coll=$1", [coll]); return Number(r[0].n) + 1; }
  async function insertNew(coll, data, by) {
    for (let i = 0; i < 8; i++) {
      const no = await nextNo(coll); const d = { ...data, no };
      const r = await q(HIST("INSERT INTO records(coll,id,data,deleted,rev,created_rev,updated_by) VALUES($1,$2,$3,FALSE,nextval('rev_seq'),currval('rev_seq'),$4) ON CONFLICT (coll,id) DO NOTHING"), [coll, String(no), JSON.stringify(d), by]);
      if (r[0]) return d;
    }
    throw new Error("Could not number it. Try again.");
  }

  // Week's dispatch (owner 2026-12-12): this week's list fixed in the Friday meeting, for the MY ZT card. Project numbers only, never customer or value.
  // Week = Friday to Thursday (record id = the Friday). Each project: committed day, Part B actual dispatch, the step holding it, whether this employee has an open step on it.
  // target hit celebration (owner 2026-12-31 "every user must see it at least once"): this and last month's sales target, last week's dispatch
  // list all ready (this week's comes in wkd); MY ZT shows each once per phone, also when the person opens the app days later
  async function hitsFor(e) {
    const pl = e.plant || "P1", m = todayIST().slice(0, 7), pm = HRC.addMon(m, -1);
    const [a, b, w] = await Promise.all([one("pout", "est-" + pl + "-" + m), one("pout", "est-" + pl + "-" + pm), pl === "P1" ? null : wkdHitFor(e, wkdA(todayIST(), -7)).catch(() => null)]);
    return { sale: [saleHit(a, m), saleHit(b, pm)].filter(Boolean), wkd: w };
  }
  // one week's list (Friday a) all ready: { a, n }, else null; same rules as wkdFor (only "Ready for dispatch" ticked by a person, this plant's projects)
  async function wkdHitFor(e, a) {
    const w = await one("wkd", a); if (!w || !Array.isArray(w.items) || !w.items.length) return null;
    const L = w.items.filter((it) => it && !it.rm), nos = L.map((it) => String(it.no || "").toUpperCase()), pl = e.plant || "P1";
    if (!nos.length) return null;
    const [J, P] = await Promise.all([
      q("SELECT upper(id) AS id, data->>'plant' AS plant FROM records WHERE coll='jobs' AND NOT deleted AND upper(id)=ANY($1)", [nos]),
      q("SELECT upper(id) AS id, data->'steps' AS steps FROM records WHERE coll='plans' AND NOT deleted AND upper(id)=ANY($1)", [nos]),
    ]);
    const JB = new Map(J.map((r) => [r.id, r])), PB = new Map(P.map((r) => [r.id, r]));
    let n = 0, ok = true;
    L.forEach((it) => {
      const no = String(it.no || "").toUpperCase(), j = JB.get(no), p = PB.get(no); if (j && j.plant && j.plant !== pl) return;
      let act = ""; if (p) (p.steps || []).forEach((s) => { if (s && s.done && s.doneBy !== "Sheet import" && /^ready for dispatch/i.test(s.op || "")) { const d = String(s.done).slice(0, 10); if (!act || d < act) act = d; } });
      if (act && act < a) return; if (!act) { if (!it.add) ok = false; return; } n++;
    });
    return ok && n ? { a, n } : null;
  }
  async function wkdFor(e) {
    const t = todayIST(), d = new Date(t + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 2) % 7); const a = d.toISOString().slice(0, 10);
    let w = await one("wkd", a);
    // carry forward (owner 2026-12-18): last list's projects not ready and not taken off come onto this week, until the ERP writes them (w.cf), same as wkdView in app.html
    if (!w || !w.cf) {
      const F = [1, 2, 3, 4, 5, 6, 7, 8].map((k) => { const x = new Date(a + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() - 7 * k); return x.toISOString().slice(0, 10); });
      const R = new Map((await q("SELECT id, data FROM records WHERE coll='wkd' AND NOT deleted AND id=ANY($1)", [F])).map((r) => [r.id, r.data]));
      const pid = F.find((id) => { const x = R.get(id); return x && Array.isArray(x.items) && x.items.length; });
      if (pid) {
        const have = new Set(((w && w.items) || []).map((it) => String(it.no || "").toUpperCase()));
        const C = R.get(pid).items.filter((it) => it && !it.rm && !have.has(String(it.no || "").toUpperCase())).map((it) => ({ no: it.no, day: a, cf: pid, was: it.was || it.day, add: !!(w && w.lock), vc: 1 }));
        if (C.length) { const b = new Date(a + "T00:00:00Z"); b.setUTCDate(b.getUTCDate() + 6); w = Object.assign({ a, b: b.toISOString().slice(0, 10) }, w || {}, { items: ((w && w.items) || []).concat(C) }); }
      }
    }
    if (!w || !Array.isArray(w.items) || !w.items.length) return null;
    const nos = w.items.map((it) => String(it.no || "").toUpperCase()), pl = e.plant || "P1", w1 = (n) => String(n || "").trim().split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g, "");
    const [J, P] = await Promise.all([
      q("SELECT upper(id) AS id, data->'pb' AS pb, data->>'plant' AS plant FROM records WHERE coll='jobs' AND NOT deleted AND upper(id)=ANY($1)", [nos]),
      q("SELECT upper(id) AS id, data->'steps' AS steps, data->'shut' AS shut FROM records WHERE coll='plans' AND NOT deleted AND upper(id)=ANY($1)", [nos]),
    ]);
    const JB = new Map(J.map((r) => [r.id, r])), PB = new Map(P.map((r) => [r.id, r])), my = w1(e.name);
    const items = [];
    w.items.forEach((it) => {
      const no = String(it.no || "").toUpperCase(), j = JB.get(no), p = PB.get(no);
      if (j && j.plant && j.plant !== pl) return;
      let hold = "", mine = false, best = null;
      if (p) (p.steps || []).forEach((s) => { if (!s || s.done || s.hold || !s.pe) return; if (my && w1(s.who) === my) mine = true; if (!best || s.pe < best.pe) best = s; });
      if (best) hold = best.op || "";
      /* owner 2026-12-12: met = mould base READY by its day: "Ready for dispatch" (or Dispatched / Delivered) step done, or Part B actual dispatch; earliest */
      let act = ""; /* owner 2026-12-13: only "Ready for dispatch" ticked by a person counts */
      if (p) (p.steps || []).forEach((s) => { if (s && s.done && s.doneBy !== "Sheet import" && /^ready for dispatch/i.test(s.op || "")) { const d = String(s.done).slice(0, 10); if (!act || d < act) act = d; } });
      if (!act && !hold) hold = "Ready for dispatch not ticked";
      if (act && (it.vc || act < a)) return; // owner 2026-12-18: ready before this Friday = last week's list only, not this week's
      items.push({ no, day: it.day, act, hold, mine, add: !!it.add, cf: it.cf ? 1 : 0, pri: it.vc ? 0 : +it.pri || 0, rm: it.rm ? (it.rm.kind === "Customer hold" && it.rm.boss ? "ex" : "rm") : "" });
    });
    return items.length ? { a, b: w.b, lock: !!w.lock, items } : null;
  }

  // the employee's machine jobs now (pick above), with each job's state from the plan step and their own Start / Done
  async function mjobFor(e, shop) {
    if (!shop && !pgOn(e, "mjob")) return null;
    const rec = await one("opj", "plan-" + (e.plant || "P1")); if (!rec) return null;
    const ist = new Date(Date.now() + 330 * 60000), nowD = ist.toISOString().slice(0, 10), nowM = ist.getUTCHours() * 60 + ist.getUTCMinutes();
    const mine = mjobPick(rec, e, nowD, nowM, null, null, shop); if (!mine || (!mine.vis.length && !mine.lock.length && !mine.next)) return null;
    // the HOD's "At work" marks for the slots that could open now
    const W = new Map((await q("SELECT id, data FROM records WHERE coll='opj' AND NOT deleted AND id=ANY($1)", [mine.lock.map((v) => `w|${v.date}|${v.k}|${e.id}`)])).map((r) => [r.id, r.data]));
    const atw = (d, k) => W.get(`w|${d}|${k}|${e.id}`) || null;
    // punches: HR's upload or the biometric machine (live when it is linked), for the slot dates
    const dates = [...new Set(Object.keys(rec.d || {}))], months = [...new Set(dates.map((d) => d.slice(0, 7)))], A = {};
    await Promise.all(months.map(async (m) => { const [a, b] = await Promise.all([one("att", attId(e.code, m)), one("bio", attId(e.code, m))]); A[m] = HRC.withBio(a, b); }));
    const inOf = (d) => { const r = A[d.slice(0, 7)]; const x = r && r.d && r.d[d.slice(8, 10)]; return (x && x.in) || ""; };
    const R = mjobPick(rec, e, nowD, nowM, inOf, atw, shop);
    // a job this operator started stays on their card until it is done, even when the machine queue has since moved it off this shift
    if (R.vis.length) {
      const y = new Date(Date.parse(nowD + "T00:00:00Z") - 2 * 864e5).toISOString().slice(0, 10), have = new Set(R.vis.flatMap((v) => v.J.map((j) => j.sid)));
      (await q("SELECT data FROM records WHERE coll='opj' AND NOT deleted AND data->>'eid'=$1 AND data->>'date'>=$2", [String(e.id), y])).forEach(({ data: a }) => {
        // on the card of the machine it was started on when that machine is on show (an operator on 2+ machines), else the first card; the machine goes with it
        if (!a || !a.sid || a.dn || have.has(a.sid)) return; have.add(a.sid); const mac = String(a.mac || ""), v = (mac && R.vis.find((x) => x.mac === mac)) || R.vis[0];
        v.J.push({ p: a.p, pl: a.pl || "", op: a.op || "", h: +a.h || 0, sid: a.sid, kept: 1, ...(mac ? { mac } : {}) }); });
      // a job started on one of these machines and not done yet shows on that machine's card in every later shift too (owner 2026-12-23 "YES":
      // "any started job that is not done should always show to the next operator on that machine"), even when its planned hours do not reach this shift.
      // Started = the plan step's Start, or a Start pressed in MY ZT / on the shop PC that the ERP has not copied yet; only starts of the last 7 days.
      const macs = [...new Set(R.vis.map((v) => v.mac).filter(Boolean))], wk = new Date(Date.parse(nowD + "T00:00:00Z") - 7 * 864e5).toISOString().slice(0, 10), pl = e.plant || "P1";
      if (macs.length) {
        const [PS, AS] = await Promise.all([
          q(`SELECT r.id AS p, s FROM records r, jsonb_array_elements(CASE WHEN jsonb_typeof(r.data->'steps')='array' THEN r.data->'steps' ELSE '[]'::jsonb END) s
            WHERE r.coll='plans' AND NOT r.deleted AND coalesce(r.data->>'plant','P1')=$1 AND coalesce(r.data->>'shut','') IN ('','false') AND s->>'mac'=ANY($2)
              AND (coalesce(s->>'st','')>=$3 OR jsonb_typeof(s->'gt')='object') AND coalesce(s->>'done','') IN ('','false') AND coalesce(s->>'hold','') IN ('','false') AND s->'opDone' IS NULL`, [pl, macs, wk]),
          q("SELECT data FROM records WHERE coll='opj' AND NOT deleted AND id LIKE 'a|%' AND data->>'mac'=ANY($1) AND data->>'date'>=$2", [macs, wk]),
        ]);
        // 📌 given for today by the HOD (s.gt, owner 2026-12-27 "same thing for machine load plan"): on the card of its machine whatever its planned day,
        // after the running jobs, in the HOD's order; stays until done or taken back. Not started yet = not a carried job.
        const G = PS.filter((r) => r.s && r.s.id && !r.s.st && r.s.gt && typeof r.s.gt === "object").sort((a, b) => (a.s.pri ?? 999) - (b.s.pri ?? 999) || String(a.s.ps || "").localeCompare(String(b.s.ps || "")));
        const C = PS.filter((r) => r.s && r.s.id && r.s.st).map((r) => ({ p: String(r.p), pl: String(r.s.plate || ""), op: String(r.s.op || ""), h: +r.s.hrs || 0, sid: String(r.s.id), mac: String(r.s.mac) }))
          .concat(AS.map((r) => r.data).filter((a) => a && a.sid && a.st && !a.dn).map((a) => ({ p: String(a.p), pl: String(a.pl || ""), op: String(a.op || ""), h: +a.h || 0, sid: String(a.sid), mac: String(a.mac) })));
        C.forEach((j) => { if (have.has(j.sid)) return; have.add(j.sid); const v = R.vis.find((x) => x.mac === j.mac); if (v) v.J.unshift({ ...j, kept: 1, carry: 1 }); });
        const gi = new Map();
        G.forEach(({ p, s }) => { const sid = String(s.id), v = R.vis.find((x) => x.mac === String(s.mac)); if (!v) return;
          const run = (j) => j.carry || j.kept, at = gi.has(v) ? gi.get(v) : v.J.filter(run).length;
          if (have.has(sid)) { const k = v.J.findIndex((j) => j.sid === sid); if (k < 0) return; const [j] = v.J.splice(k, 1); j.gt = String(s.gt.by || "HOD"); v.J.splice(Math.min(at, v.J.length), 0, j); gi.set(v, at + 1); return; }
          have.add(sid); v.J.splice(Math.min(at, v.J.length), 0, { p: String(p), pl: String(s.plate || ""), op: String(s.op || ""), h: +s.hrs || 0, sid, gt: String(s.gt.by || "HOD") }); gi.set(v, at + 1); });
      }
    }
    const sids = [], pids = new Set(), jwn = new Set(); R.vis.forEach((v) => v.J.forEach((j) => { if (!j.sid) return; sids.push(j.sid); const w = jwSid(j.sid); if (w) jwn.add(w.no); else if (!urgSid(j.sid)) pids.add(String(j.p).toUpperCase()); }));
    // auto next job: the next jobs sent ahead and the steps they wait for are read with the rest
    R.vis.forEach((v) => (v.nx || []).forEach((j) => { sids.push(j.sid, ...(j.w || [])); pids.add(String(j.p).toUpperCase()); }));
    let SM = new Map(), AM = new Map();
    if (sids.length) {
      const [P, AC] = await Promise.all([
        q("SELECT upper(id) AS id, data->'steps' AS steps FROM records WHERE coll='plans' AND NOT deleted AND upper(id)=ANY($1)", [[...pids]]),
        q("SELECT data FROM records WHERE coll='opj' AND NOT deleted AND id=ANY($1)", [sids.map((s) => "a|" + s)]),
      ]);
      P.forEach((r) => (r.steps || []).forEach((s) => { if (s && s.id) SM.set(String(s.id), s); }));
      // Plant 1 job work jobs on the gun drills (owner 2026-12-28): their state is the job's own Start / Done in the Job work plan (l.jp.st / l.jp.done)
      if (jwn.size) (await q("SELECT data FROM records WHERE coll='jwins' AND NOT deleted AND (id=ANY($1) OR data->>'no'=ANY($1))", [[...jwn]])).forEach(({ data: c }) => {
        (c && Array.isArray(c.lines) ? c.lines : []).forEach((l, i) => { const jp = (l && l.jp) || {}; SM.set(`jw|${c.no}|${i}`, jwStep(jp)); }); });
      AM = new Map(AC.map((r) => [String(r.data.sid), r.data]));
      // urgent jobs (sid "u|<id>", owner 2027-01-01 "urgent job operator not getting start stop button"): no plan step; done = the ERP's copy says so
      const UR = urgOf(rec); sids.forEach((id) => { if (urgSid(id) && !SM.has(id)) SM.set(id, urgStep(UR.get(id))); });
      R.vis.forEach((v) => v.J.forEach((j) => { if (!j.sid) return; const s = SM.get(j.sid), a = AM.get(j.sid); delete j.msg; delete j.mr; Object.assign(j, msgOf(s, a)); j.st = mjobState(s, a); const hd = j.st === "run" ? mjobHold(s, a) : null; if (hd) j.hold = hd; else delete j.hold; if (!s) j.gone = 1; if (j.kept && j.st === "done") j.drop = 1;
        // carried from an earlier shift: only while it is still running (on hold counts); who started it, when it was someone else
        if (j.carry) { if (j.st !== "run") j.drop = 1; const by = String((a && a.n) || (s && s.stBy) || "").replace(/\s*\(.*$/, "").trim(); if (by && ukey(by) !== ukey(e.name)) j.by = by; }
        if (j.st === "said") j.act = (a && a.dn && a.dn.act) || (s && s.opDone && s.opDone.act) || ""; if (j.st === "done") j.act = (s && s.act) || ""; }));
    }
    R.vis.forEach((v) => { v.J = v.J.filter((j) => !j.drop); });
    // AUTO NEXT JOB (owner 2026-12-23): on a machine the HOD ticked, once nothing of the shift is left to do (every job done or said done by the operator,
    // none running or on hold), the machine's next job opens here by itself, even at night with no ERP open: the first one sent ahead (later shift of the
    // day or the next working day, never later) that nobody has started and whose earlier steps are all done or said done. One at a time.
    const all = new Set(R.vis.flatMap((v) => v.J.map((j) => j.sid).filter(Boolean)));
    const fin = (id) => { const s = SM.get(String(id)); if (!s) return true; const st = mjobState(s, AM.get(String(id))); return st === "done" || st === "said"; };
    R.vis.forEach((v) => {
      const N = v.nx || []; delete v.nx; if (!v.au || !N.length || v.J.some((j) => j.sid && (j.st === "" || j.st === "run"))) return;
      const n = N.find((j) => { const s = SM.get(j.sid); return s && !s.hold && !all.has(j.sid) && !mjobState(s, AM.get(j.sid)) && (j.w || []).every(fin); });
      if (n) { const { w, ...x } = n; all.add(n.sid); v.J.push({ ...x, nx: 1, st: "" }); }
    });
    return { ...R, at: rec.at || "" };
  }

  // ▶ Start / ✓ Done of one job or plan step, kept apart from the plan ("a|<step>"); the planner / HOD browsers copy it onto the step (opjApply).
  // via = the shared department PC it was pressed on ("" = MY ZT)
  async function opjPut(e, job, slot, act, b, by, via) {
    const hr = (v) => { const n = Math.round((+v || 0) * 2) / 2; return n > 0 && n <= 36 ? String(n) : ""; };
    const ex = (await one("opj", "a|" + job.sid)) || {}, at = new Date().toISOString(), ist = new Date(Date.now() + 330 * 60000);
    // a started job kept on the card from an earlier shift keeps the machine it was started on (not the machine of the card it shows under)
    const a = { ...ex, id: "a|" + job.sid, sid: job.sid, p: job.p, pl: job.pl || "", op: job.op || "", h: job.h || 0, eid: String(e.id), n: e.name || "", mac: (job.kept && job.mac) || (slot && slot.mac) || job.mac || "", date: (slot && slot.date) || ist.toISOString().slice(0, 10), sh: (slot && slot.sh) || "" };
    if (via) a.via = via; else delete a.via;
    if (act === "hold") { a.ph = { at, d: ist.toISOString().slice(0, 10), why: holdWhy(b.why) }; await put("opj", a.id, a, by); return; }
    if (act === "start" && job.hold) { delete a.ph; a.re = { at, of: job.hold.at }; await put("opj", a.id, a, by); return; }
    if (!a.st) a.st = { at, d: ist.toISOString().slice(0, 10), t: ist.toISOString().slice(11, 16) };
    if (act === "done") delete a.ph;
    if (act === "done") a.dn = { at, act: hr(b.run), set: hr(b.set) };
    await put("opj", a.id, a, by);
  }

  // 👁 Seen / ↩ reply to the step's message (msgOf), kept on the same opj record "a|<step>" as mr; never changes the job's Start / Done.
  // A record made only for this has no date / eid, so the machine job and graph reads (date, eid) do not see it.
  async function msgPut(e, job, act, b, by, via) {
    const ex = (await one("opj", "a|" + job.sid)) || {}, at = new Date().toISOString(), m = job.msg;
    const a = { ...ex, id: "a|" + job.sid, sid: job.sid, p: ex.p || job.p, pl: ex.pl != null ? ex.pl : job.pl || "", op: ex.op != null ? ex.op : job.op || "" };
    const mr = ex.mr && ex.mr.of === m.at ? { ...ex.mr } : { of: m.at }, who = { at, n: e.name || "", ...(via ? { via } : {}) };
    if (!mr.seen) mr.seen = who;
    if (act === "reply") mr.re = { ...who, t: msgTxt(b.t) };
    a.mr = mr; await put("opj", a.id, a, by);
  }
  // the checks before a Seen / reply: the job must still carry that message
  const msgErr = (job, act, b) => !job.msg ? "This message was taken back. Tap Refresh." : act === "reply" && msgTxt(b.t).length < 2 ? "Write your reply." : "";

  /* SHOP PC (owner 2026-12-17): one shared ERP login per department and plant (Users & rights job "Shop PC") for people with no ERP login.
     It opens only /floor: the department's people, each picks their own name and sees only their own machine jobs + plan steps with Start / Done.
     No PIN (owner picked "B. Name only"): a person whose machine is gated (VMC, see mjobPick) can be picked only once the HOD marked them At work
     for the shift (or a punch-in reached the ERP); everyone else follows the MY ZT rule. Every press is saved with the PC's login name (a.via). */
  async function shopEmps(u) {
    const pl = u.plant || "P1", dep = u.dept || "", t = todayIST();
    return (await q("SELECT id,data FROM records WHERE coll='emps' AND NOT deleted")).map((r) => ({ ...r.data, id: r.id }))
      .filter((e) => working(e) && !(e.dol && e.dol < t) && (e.plant || "P1") === pl && deptIs(e.dept, dep)).sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
  }
  async function shopPeople(u) {
    const pl = u.plant || "P1", dep = u.dept || "";
    const E = await shopEmps(u);
    if (!E.length) return { E, G: new Map() };
    const rec = await one("opj", "plan-" + pl), ist = new Date(Date.now() + 330 * 60000), nowD = ist.toISOString().slice(0, 10), nowM = ist.getUTCHours() * 60 + ist.getUTCMinutes();
    const y = new Date(Date.parse(nowD + "T00:00:00Z") - 864e5).toISOString().slice(0, 10), ms = [...new Set([y.slice(0, 7), nowD.slice(0, 7)])];
    // no At work marks on the shop PC (owner 2026-12-24): the shift start or a punch-in opens the name
    const A = await q("SELECT coll,id,data FROM records WHERE coll IN ('att','bio') AND NOT deleted AND id=ANY($1)", [E.flatMap((e) => ms.map((m) => attId(e.code, m)))]);
    const AM = new Map(A.map((r) => [r.coll + "|" + r.id, r.data])), G = new Map();
    E.forEach((e) => {
      const inOf = (d) => { const m = d.slice(0, 7), r = HRC.withBio(AM.get("att|" + attId(e.code, m)), AM.get("bio|" + attId(e.code, m))), x = r && r.d && r.d[d.slice(8, 10)]; return (x && x.in) || ""; };
      const R = rec ? mjobPick(rec, e, nowD, nowM, inOf, null, true) : null;
      G.set(String(e.id), shopGate(R, e, dep));
    });
    return { E, G };
  }
  async function shopOne(u, eid) {
    const { E, G } = await shopPeople(u), e = E.find((x) => String(x.id) === String(eid));
    if (!e) return { error: "This name is not in this department any more. Pick your name again." };
    const g = G.get(String(e.id)); if (!g.ok) return { error: g.why };
    return { e, E };
  }
  // plan steps with the person's name (tool room, drilling, QC, grinding, CAM...): open, not on hold, late or due by tomorrow, already started,
  // or given for today by the HOD (s.gt, 📌 Give today on the HOD board, owner 2026-12-27: ZT2407 bench work planned 3 Jan was put at priority 4-11
  // for SANDIP SONWANE but did not show). In the HOD's order (s.pri), started first. The planned dates are not changed.
  // projects whose plate work waits for the design review: final data saved from DR_FROM, project open, no Passed round and no Admin allow
  async function drWait(ids) {
    const R = await q("SELECT coll,data FROM records WHERE coll IN ('jobs','drev') AND NOT deleted AND upper(id)=ANY($1)", [ids.map((x) => String(x).toUpperCase())]), W = new Set();
    const rv = new Map(R.filter((r) => r.coll === "drev" && r.data).map((r) => [String(r.data.id || "").toUpperCase(), r.data]));
    R.filter((r) => r.coll === "jobs" && r.data).forEach(({ data: j }) => {
      if ((j.pb && j.pb.actual) || ["Completed", "Cancelled", "On hold"].includes(String(j.status || ""))) return;
      const st = drStartOf(j); if (!st || st.slice(0, 10) < DR_FROM) return; const r = rv.get(String(j.no || "").toUpperCase());
      if (r && (r.pass || r.ov)) return; W.add(String(j.no || "").toUpperCase());
    });
    return W;
  }
  // a plate step (g op) not started yet of a project whose design review is not passed: the start is refused everywhere (MY ZT, shop PC), like the ERP
  // (coordinator for the owner 2027-01-02: same rule as My tasks; Admin / Director allow = r.ov). Urgent (u|) and job work (jw|) jobs are not plan steps.
  async function drHold(job) {
    if (!job || !job.p || !job.sid || job.st || /^(u|jw)\|/.test(String(job.sid))) return false;
    const r = await q(`SELECT s->>'g' AS g FROM records r, jsonb_array_elements(CASE WHEN jsonb_typeof(r.data->'steps')='array' THEN r.data->'steps' ELSE '[]'::jsonb END) s
      WHERE r.coll='plans' AND NOT r.deleted AND upper(r.id)=$1 AND s->>'id'=$2`, [String(job.p).toUpperCase(), String(job.sid)]);
    if (!r.length || r[0].g !== "op") return false;
    return (await drWait([job.p])).has(String(job.p).toUpperCase());
  }
  const DR_MSG = "The design review of this project is not passed yet. Plate work can start only after it. Ask your HOD.";
  async function shopSteps(e, E, skip) {
    const t = todayIST(), lim = new Date(Date.parse(t + "T00:00:00Z") + 864e5).toISOString().slice(0, 10), pl = e.plant || "P1";
    const R = await q(`SELECT r.id AS p, s FROM records r, jsonb_array_elements(CASE WHEN jsonb_typeof(r.data->'steps')='array' THEN r.data->'steps' ELSE '[]'::jsonb END) s
      WHERE r.coll='plans' AND NOT r.deleted AND coalesce(r.data->>'plant','P1')=$1 AND coalesce(r.data->>'shut','') IN ('','false') AND coalesce(s->>'who','')<>''
        AND coalesce(s->>'done','') IN ('','false') AND coalesce(s->>'hold','') IN ('','false') AND (coalesce(s->>'st','')<>'' OR jsonb_typeof(s->'gt')='object' OR (coalesce(s->>'ps','')<>'' AND s->>'ps'<=$2))`, [pl, lim]);
    const L = R.filter((r) => r.s && r.s.id && !skip.has(String(r.s.id)) && whoIs(r.s.who, e, E)).map((r) => ({ p: String(r.p), sid: String(r.s.id), pl: String(r.s.plate || ""), op: String(r.s.op || ""), mac: String(r.s.mac || ""), h: +r.s.hrs || 0, ps: r.s.ps || "", pe: r.s.pe || "", s: r.s }))
      .sort((a, b) => String(a.s.st ? "0" : "1").localeCompare(b.s.st ? "0" : "1") || (a.s.pri ?? 999) - (b.s.pri ?? 999) || String(a.ps).localeCompare(String(b.ps))).slice(0, 40);
    const AC = L.length ? new Map((await q("SELECT data FROM records WHERE coll='opj' AND NOT deleted AND id=ANY($1)", [L.map((x) => "a|" + x.sid)])).map((r) => [String(r.data.sid), r.data])) : new Map();
    // the plate's earlier steps (only the fields stepWait needs), to warn before a step is started while they are still open (owner 2026-12-27, ZT2444)
    const SP = L.length ? new Map((await q(`SELECT r.id AS p, jsonb_agg(jsonb_build_object('id',x.s->'id','op',x.s->'op','plate',x.s->'plate','g',x.s->'g','done',x.s->'done') ORDER BY x.o) AS ss
        FROM records r, jsonb_array_elements(CASE WHEN jsonb_typeof(r.data->'steps')='array' THEN r.data->'steps' ELSE '[]'::jsonb END) WITH ORDINALITY x(s,o)
        WHERE r.coll='plans' AND NOT r.deleted AND r.id=ANY($1) GROUP BY r.id`, [[...new Set(L.map((x) => x.p))]])).map((r) => [String(r.p), r.ss || []])) : new Map();
<<<<<<< HEAD
    // design review (owner 2027-01-02): plate work waits for the first Passed review of the project (shown as the wait; the start is refused by drHold)
    const DRW = L.some((x) => x.s.g === "op") ? await drWait([...new Set(L.filter((x) => x.s.g === "op").map((x) => x.p))]).catch(() => new Set()) : new Set();
    return L.map(({ s, ...x }) => { const a = AC.get(x.sid), st = mjobState(s, a), hold = st === "run" ? mjobHold(s, a) : null, wait = st ? "" : (s.g === "op" && DRW.has(String(x.p).toUpperCase()) ? "The design review" : stepWait(SP.get(x.p), s)); return { ...x, st, ...(hold ? { hold } : {}), ...(wait ? { wait } : {}), ...(s.gt && typeof s.gt === "object" ? { gt: String(s.gt.by || "HOD") } : {}), late: !!(x.pe && x.pe < t), act: st === "said" ? (a && a.dn && a.dn.act) || (s.opDone && s.opDone.act) || "" : "" }; });
=======
    return L.map(({ s, ...x }) => { const a = AC.get(x.sid), st = mjobState(s, a), hold = st === "run" ? mjobHold(s, a) : null, wait = st ? "" : stepWait(SP.get(x.p), s); return { ...x, st, ...(hold ? { hold } : {}), ...(wait ? { wait } : {}), ...(s.gt && typeof s.gt === "object" ? { gt: String(s.gt.by || "HOD") } : {}), ...msgOf(s, a), late: !!(x.pe && x.pe < t), act: st === "said" ? (a && a.dn && a.dn.act) || (s.opDone && s.opDone.act) || "" : "" }; });
>>>>>>> claude/project-thread-bbxzav
  }
  // the department's figures for the graphs under the names (floorDash), read once a minute per plant + department; the own page reuses them
  async function shopDash(u, E0) {
    const pl = u.plant || "P1", ck = pl + "|" + ukey(u.dept), c = FLOOR_C.get(ck); if (c && Date.now() - c.t < 60000) return c.v;
    const E = E0 || (await shopEmps(u));
    const ist = new Date(Date.now() + 330 * 60000), nowD = ist.toISOString().slice(0, 10), nowM = ist.getUTCHours() * 60 + ist.getUTCMinutes(), d0 = addD(floorWeek(nowD), -14);
    const [S, A, rec, MC, MR, wk] = await Promise.all([
      // only the fields the graphs use (plans are large: a whole step can carry logs and lists)
      q(`SELECT upper(r.id) AS p, jsonb_build_object('id',s->'id','op',s->'op','plate',s->'plate','mac',s->'mac','dept',s->'dept','who',s->'who','ps',s->'ps','pe',s->'pe','st',s->'st',
          'done',s->'done','doneBy',s->'doneBy','opDone',s->'opDone','hold',s->'hold','ph',s->'ph','phl',s->'phl') AS s
        FROM records r, jsonb_array_elements(CASE WHEN jsonb_typeof(r.data->'steps')='array' THEN r.data->'steps' ELSE '[]'::jsonb END) s
        WHERE r.coll='plans' AND NOT r.deleted AND coalesce(r.data->>'plant','P1')=$1 AND coalesce(r.data->>'shut','') IN ('','false')`, [pl]),
      q("SELECT data FROM records WHERE coll='opj' AND NOT deleted AND id LIKE 'a|%' AND data->>'date'>=$1", [d0]),
      one("opj", "plan-" + pl),
      q("SELECT id, data FROM records WHERE coll='macs' AND NOT deleted AND coalesce(data->>'plant','P1')=$1", [pl]),
      q("SELECT data FROM records WHERE coll='mreqs' AND NOT deleted AND coalesce(data->>'plant','P1')=$1 AND data->>'status' IN ('Open','Working')", [pl]),
      wkdFor({ plant: pl, name: "" }).catch(() => null),
    ]);
    const v = floorDash({ dep: u.dept, E, steps: S.map((r) => ({ p: String(r.p), s: r.s })), A: new Map(A.map((r) => [String(r.data.sid), r.data])), rec,
      macs: MC.map((r) => ({ ...r.data, id: r.data.id || r.id })), mreqs: MR.map((r) => r.data), wk, nowD, nowM });
    if (pl === "P1") v.gdb = gdBoard(rec);
    FLOOR_C.set(ck, { t: Date.now(), v }); if (FLOOR_C.size > 50) FLOOR_C.delete([...FLOOR_C.keys()][0]);
    return v;
  }
  // the person's own page: their week from the department figures + today's punch-in and the run / setting hours they typed at Stop
  async function shopMe(u, e, E) {
    const dsh = await shopDash(u, E), t = todayIST(), m = t.slice(0, 7), ist = new Date(Date.now() + 330 * 60000), nowM = ist.getUTCHours() * 60 + ist.getUTCMinutes();
    const [a, b, AC] = await Promise.all([one("att", attId(e.code, m)), one("bio", attId(e.code, m)),
      q("SELECT data FROM records WHERE coll='opj' AND NOT deleted AND id LIKE 'a|%' AND data->>'eid'=$1 AND data->>'date'>=$2", [String(e.id), addD(t, -2)])]);
    const r = HRC.withBio(a, b), x = (r && r.d && r.d[t.slice(8, 10)]) || {}, tm = (v) => /^\d{1,2}[:.]\d{2}/.test(String(v || "")) ? hmMin(String(v).replace(".", ":")) : null;
    const i = tm(x.in), o = tm(x.out), hrs = i == null ? null : Math.max(0, Math.round(((o != null && o > i ? o : nowM) - i) / 6) / 10);
    let run = 0, set = 0; AC.forEach(({ data: q1 }) => { if (q1 && q1.dn && istDay(q1.dn.at) === t) { run += +q1.dn.act || 0; set += +q1.dn.set || 0; } });
    const p = dsh.per[e.id] || { d: [0, 0, 0, 0, 0, 0, 0], on: 0, late: 0 };
    return { ws: dsh.ws, day: dsh.day, d: p.d, on: p.on, late: p.late, inT: i == null ? "" : String(x.in).slice(0, 5), outT: o == null ? "" : String(x.out).slice(0, 5), hrs, run: Math.round(run * 10) / 10, set: Math.round(set * 10) / 10 };
  }
  async function shop(u, path, m, req, url) {
    if (!u.dept) return json({ error: "This shop PC login has no department. Ask the Admin to set it in Users & rights." }, 400);
    const md = await mastersDoc(), pn = ((md?.plants || []).find((p) => p && p.id === (u.plant || "P1")) || {}).name || u.plant || "P1";
    if (path === "floor/names" && m === "GET") {
      const { E, G } = await shopPeople(u);
      return json({ pc: u.name, dept: u.dept, plant: pn, people: E.map((e) => ({ id: String(e.id), name: String(e.name || ""), code: String(e.code || ""), ...G.get(String(e.id)) })) });
    }
    if (path === "floor/jobs" && m === "GET") {
      const r = await shopOne(u, url.searchParams.get("eid")); if (r.error) return json({ error: r.error }, 403);
      const mj = await mjobFor(r.e, true), skip = new Set(); (mj ? mj.vis : []).forEach((v) => v.J.forEach((j) => j.sid && skip.add(j.sid)));
      const [steps, me] = await Promise.all([shopSteps(r.e, r.E, skip), shopMe(u, r.e, r.E).catch((err) => { console.error("floor me", err); return null; })]);
      return json({ name: r.e.name, code: r.e.code || "", mjob: mj, steps, me });
    }
    if (path === "floor/dash" && m === "GET") {
      const { per, ...v } = await shopDash(u); return json(v);
    }
    if (path === "floor/act" && m === "POST") {
      const b = await body(req), sid = String((b && b.sid) || ""), act = String((b && b.act) || ""); if (!sid || !["start", "hold", "done", "seen", "reply"].includes(act)) return json({ error: "Bad request" }, 400);
      if (act === "hold" && !holdWhy(b.why)) return json({ error: "Write the reason for the hold." }, 400);
      const r = await shopOne(u, b.eid); if (r.error) return json({ error: r.error }, 403);
      const e = r.e, mj = await mjobFor(e, true); let job = null, slot = null; (mj ? mj.vis : []).forEach((v) => v.J.forEach((j) => { if (j.sid === sid) { job = j; slot = v; } }));
      if (!job) job = (await shopSteps(e, r.E, new Set())).find((x) => x.sid === sid) || null;
      if (!job) return json({ error: "This job is not yours in this shift any more. Tap Refresh." }, 400);
      if (act === "seen" || act === "reply") { const er = msgErr(job, act, b); if (er) return json({ error: er }, 400); await msgPut(e, job, act, b, `${u.name} for ${label(e)}`, u.name); return json({ ok: true }); }
      if (job.st === "done") return json({ error: "Your HOD has already marked this job done." }, 400);
      if (act === "start" && job.st && !job.hold) return json({ error: "Already started." }, 400);
      if (act !== "hold" && (await drHold(job).catch(() => false))) return json({ error: DR_MSG }, 409);
      if (act === "start" && job.wait && !b.anyway) return json({ error: job.wait === "The design review" ? "The design review of this project is not passed yet. Ask your HOD before you start." : `${job.wait} of this plate is not done yet in the plan. Ask your HOD before you start.`, wait: job.wait }, 409);
      if (act === "hold" && (job.st !== "run" || job.hold)) return json({ error: job.hold ? "Already on hold." : "Start the job first." }, 400);
      await opjPut(e, job, slot, act, b, `${u.name} for ${label(e)}`, u.name);
      FLOOR_C.delete((u.plant || "P1") + "|" + ukey(u.dept)); // the graphs show the press at once on this PC
      return json({ ok: true });
    }
    return json({ error: "Not found" }, 404);
  }

  // the missed punch of one employee on date d ("in" / "out", "" if none), as HRC.month works it out with the shifts and the time now
  async function missOn(e, d) {
    if (!d || d > todayIST()) return ""; const m = d.slice(0, 7), n = HRC.addMon(m, 1);
    const [set, rec, nx] = await Promise.all([one("hrset", "_"), Promise.all([one("att", attId(e.code, m)), one("bio", attId(e.code, m))]).then(([a, b]) => HRC.withBio(a, b)),
      Promise.all([one("att", attId(e.code, n)), one("bio", attId(e.code, n))]).then(([a, b]) => HRC.withBio(a, b))]);
    const R = HRC.month(m, { emp: e, rec, next: nx, hols: [], set: set || {}, upto: todayIST(), now: nowHMIST() }), x = R && R.days[+d.slice(8) - 1];
    return (x && x.miss) || "";
  }
  async function me(e, m) {
    const md = await mastersDoc(); const y = m.slice(0, 4);
    const [set, att, lv, bal, hols, sal, macs, mr, adv, kz, gadv, ntc, stp, cp, attNext, pset, prec, pest] = await Promise.all([
      one("hrset", "_"), Promise.all([one("att", attId(e.code, m)), one("bio", attId(e.code, m))]).then(([a, b]) => HRC.withBio(a, b)),
      q("SELECT data FROM records WHERE coll='leaves' AND NOT deleted AND data->>'eid'=$1 ORDER BY (data->>'from') DESC LIMIT 400", [String(e.id)]),
      one("lvbal", ukey(e.code).replace(/ /g, "") + "|" + y),
      q("SELECT data FROM records WHERE coll='hols' AND NOT deleted AND left(data->>'date',4) IN ($1,$2)", [y, String(+y + 1)]),
      one("sal", String(e.id)),
      q("SELECT data FROM records WHERE coll='macs' AND NOT deleted"),
      q("SELECT data FROM records WHERE coll='mreqs' AND NOT deleted AND data->>'eid'=$1 ORDER BY (data->>'at') DESC LIMIT 30", [String(e.id)]),
      q("SELECT data FROM records WHERE coll='adv' AND NOT deleted AND data->>'eid'=$1 ORDER BY (data->>'at') DESC LIMIT 60", [String(e.id)]),
      q("SELECT data FROM records WHERE coll='kz' AND NOT deleted AND data->>'eid'=$1 ORDER BY (data->>'at') DESC LIMIT 100", [String(e.id)]),
      q("SELECT data FROM records WHERE coll='adv' AND NOT deleted AND data->>'gEid'=$1 ORDER BY (data->>'at') DESC LIMIT 30", [String(e.id)]),
      q("SELECT data FROM records WHERE coll='ntc' AND NOT deleted"),
      q("SELECT id,data FROM records WHERE coll='steps' AND NOT deleted AND id = ANY($1)", [[stepsId(e.id, m), stepsId(e.id, HRC.addMon(m, -1)), stepsId(e.id, todayIST().slice(0, 7)), stepsId(e.id, HRC.addMon(todayIST().slice(0, 7), -1))]]),
      q("SELECT data FROM records WHERE coll='capa' AND NOT deleted AND data->>'rcaEid'=$1 ORDER BY (data->>'allotAt') DESC NULLS LAST LIMIT 30", [String(e.id)]),
      // next month's first morning: the out-punch of a night shift that starts on the last day of this month
      Promise.all([one("att", attId(e.code, HRC.addMon(m, 1))), one("bio", attId(e.code, HRC.addMon(m, 1)))]).then(([a, b]) => { const r = HRC.withBio(a, b); return r && r.d && r.d["01"] ? { d: { "01": r.d["01"] } } : null; }),
      one("pout", "set-" + (e.plant || "P1")), one("pout", (e.plant || "P1") + "-" + m),
      one("pout", "est-" + (e.plant || "P1") + "-" + m),
    ]);
    // no Week's dispatch card for Plant 1 (Talawade) employees: it is Jadhavwadi's mould list, shown to Plant 1 only in the ERP (owner 2026-12-28 "ONLY FOR PEOPLE IN ERP, NOT IN MY ZT APP")
    const [wkd, mjob, gdb] = await Promise.all([((e.plant || "P1") === "P1" ? Promise.resolve(null) : wkdFor(e)).catch(() => null), mjobFor(e).catch((x) => { console.error("mjob", x && x.message); return null; }),
      // Plant 1 people: every gun drill's running + next jobs (MY ZT page "mjob" on)
      ((e.plant || "P1") === "P1" && pgOn(e, "mjob") ? one("opj", "plan-P1").then(gdBoard) : Promise.resolve(null)).catch(() => null)]);
    const co = coFor(e, set, (await q(CO_SQL, [String(e.id)])).map((x) => x.data));
    const P = HRC.myPages(e), payOn = P.pay;
    // the approved payout is part of the pay, so it goes on the employee's slip even while their MY ZT Payout page (score, estimate) is off (owner 2026-12-06)
    const pa = poutOf(pset, prec, e.id, m), pv = P.pout ? pa : null, adj = pa ? { ...(adjOf(sal, m) || {}), payout: pa.a } : adjOf(sal, m);
    if (pa && !pa.a) delete adj.payout;
    const pl = e.plant || "P1";
    return {
      emp: { id: e.id, code: e.code, name: e.name, dept: e.dept, desig: e.desig, plant: pl, photo: e.photo || "", doj: e.doj || "", dol: e.dol || "", shift: e.shift || "", shiftEnd: e.shiftEnd || "", rules: e.rules || null, otm: e.otm || "", otmWo: e.otmWo == null ? null : e.otmWo, otmHol: e.otmHol == null ? null : e.otmHol, sgrp: e.sgrp || "", etype: e.etype || "", uan: e.uan || "", esic: e.esic || "", pan: e.pan || "" },
      hod: hodFor(md, e), hodTel: hodFor(md, e) ? hodTel(await q("SELECT data->>'name' AS name, data->>'mobile' AS mobile, data->>'status' AS status FROM records WHERE coll='emps' AND NOT deleted AND coalesce(data->>'mobile','')<>''"), hodFor(md, e)) : "", plantName: ((md?.plants || []).find((p) => p && p.id === pl) || {}).name || "", plantAddr: (() => { const p = (md?.plants || []).find((x) => x && x.id === pl) || {}; return [p.addr1, p.addr2, [p.loc, p.pin].filter(Boolean).join(" ")].filter(Boolean).join(", "); })(),
      month: m, today: todayIST(), set: set || {}, att: att || null, attNext: attNext || null, leaves: lv.map((x) => x.data), bal: bal || null,
      hols: hols.map((x) => x.data).filter((h) => h && (!h.plant || h.plant === pl)).sort((a, b) => String(a.date).localeCompare(String(b.date))),
      sal: payOn ? salFor(sal, m) : null, paid: payOn ? paidOf(sal, m) : null, paidList: !payOn ? [] : Object.keys((sal && sal.paid) || {}).filter((k) => /^\d{4}-\d{2}$/.test(k)).sort().reverse().slice(0, 36).map((k) => ({ m: k, ...paidOf(sal, k) })), ded: payOn && sal ? { pf: !!sal.pf, esic: !!sal.esic, pt: !!sal.pt, pfOut: !!sal.pfOut, esiOut: !!sal.esiOut } : null, adj: payOn && adj && Object.keys(adj).length ? adj : null, pout: pv, pest: P.pout ? pestOf(pset, pest, String(e.id), m) : null, poutTab: P.pout, poutOn: P.pout ? { est: !!(pset && pset.est), live: !!(pset && pset.live) } : null, ctc: payOn && sal && +sal.ctc > 0 ? Math.round(+sal.ctc) : 0, gender: e.gender || "",
      pg: P,
      // celebration on MY ZT Home (owner 2026-12-31): only whether the plant's monthly sales target (typed on HR > Payout) is reached, never the amounts
      hit: await hitsFor(e),
      // salary slip from ERP data only (owner 2026-12-05): trainee, canteen Yes, payout state and the paid date, for the slip's rules and "missing" marks
      slipx: payOn ? { tr: HRC.isTrainee(e), can: HRC.canYes(e), ps: HRC.poutState(pset, prec, m), pd: HRC.payDtOf(set || {}, pl, m) } : null,
      advs: P.adv ? adv.map((x) => x.data) : [], gfor: P.adv ? gadv.map((x) => guarFor(x.data)).filter(Boolean) : [], kz: P.kz ? kz.map((x) => x.data) : [], steps: stepsMap(stp), stepsPh: stepsPhone(stp),
      notices: ntc.map((x) => x.data).filter((n) => n && !n.del && (!n.plant || n.plant === pl) && (!n.from || n.from <= todayIST()) && (!n.to || n.to >= todayIST())).sort((a, b) => String(b.at || "").localeCompare(String(a.at || ""))).slice(0, 10),
      macs: !P.mnt ? [] : macs.map((x) => x.data).filter((x) => x && (x.plant || "P1") === pl && x.status !== "Scrapped").map((x) => ({ id: x.id, code: x.code || "", name: x.name || "" })).sort((a, b) => String(a.code).localeCompare(String(b.code), undefined, { numeric: true })),
      capas: cp.map((x) => capaForEmp(x.data)),
      mreqs: P.mnt ? mr.map((x) => x.data).map(mrForEmp) : [],
      co, // comp-off balance (PR #290)
      wkd, // this week's dispatch list (Friday meeting)
      mjob, // machine jobs this shift (operators)
      gdb, // Plant 1 gun drills: running + next jobs of every machine
    };
  }

  // ---------- employee side: /api/ess/* ----------
  async function emp(path, m, req, url) {
    if (path === "ess/login" && m === "POST") {
      const b = await body(req); const id = String(b.id || "").trim(), pin = String(b.pin || "");
      const bad = async (msg = "Wrong mobile number / code or PIN") => { await new Promise((s) => setTimeout(s, 600)); return json({ error: msg }, 401); };
      if (!id || !pin) return bad("Enter your mobile number (or employee code) and PIN");
      const mob = mob10(id), code = ukey(id);
      const E = (await q("SELECT r.id,r.data FROM records r JOIN emp_logins l ON l.emp_id=r.id WHERE r.coll='emps' AND NOT r.deleted AND l.active AND (upper(regexp_replace(coalesce(r.data->>'code',''),'[^A-Za-z0-9]','','g'))=$1 OR ($2<>'' AND length($2)=10 AND right(regexp_replace(coalesce(r.data->>'mobile',''),'[^0-9]','','g'),10)=$2))", [code.replace(/ /g, ""), mob]))
        .map((r) => ({ ...r.data, id: r.id })).filter(working);
      if (!E.length) return bad();
      for (const e of E) {
        const l = (await q("SELECT pin_hash,tries,must_change,locked_until>NOW() AS locked FROM emp_logins WHERE emp_id=$1", [e.id]))[0];
        if (!l) continue;
        if (l.locked) return json({ error: `Too many wrong PINs. Try again after ${LOCK_MIN} minutes, or ask HR to reset your PIN.` }, 429);
        if (checkPass(pin, l.pin_hash)) {
          await q("UPDATE emp_logins SET tries=0,locked_until=NULL,last_login=NOW() WHERE emp_id=$1", [e.id]);
          const t = randomBytes(32).toString("base64url");
          await q("INSERT INTO emp_sessions(token_hash,emp_id,expires_at) VALUES($1,$2,NOW()+($3||' days')::interval)", [sha(t), e.id, String(ESS_DAYS)]);
          return json({ token: t, name: e.name, mustChange: !!l.must_change });
        }
      }
      if (E.length === 1) await q(`UPDATE emp_logins SET tries=tries+1,locked_until=CASE WHEN tries+1>=${MAX_TRIES} THEN NOW()+interval '${LOCK_MIN} minutes' ELSE locked_until END WHERE emp_id=$1`, [E[0].id]);
      return bad();
    }
    const e = await empAuth(req);
    if (!e) return json({ error: "Please sign in" }, 401);
    const by = label(e);
    if (path === "ess/logout" && m === "POST") { const t = (req.headers.get("authorization") || "").slice(7); await q("DELETE FROM emp_sessions WHERE token_hash=$1", [sha(t)]); return json({ ok: true }); }
    if (path === "ess/pin" && m === "POST") {
      const { current, pin } = await body(req); const l = (await q("SELECT pin_hash FROM emp_logins WHERE emp_id=$1", [e.id]))[0];
      if (!l || !checkPass(String(current || ""), l.pin_hash)) { await new Promise((s) => setTimeout(s, 600)); return json({ error: "Your current PIN is wrong" }, 400); }
      if (!pinOk(pin)) return json({ error: "The new PIN must be 4 to 6 digits" }, 400);
      if (/^(\d)\1+$/.test(pin) || "0123456789".includes(pin) || "9876543210".includes(pin)) return json({ error: "Pick a PIN that is harder to guess (not 1111 or 1234)" }, 400);
      if (String(current) === String(pin)) return json({ error: "Pick a new PIN, different from the one HR gave you" }, 400);
      await q("UPDATE emp_logins SET pin_hash=$2,must_change=FALSE,updated_at=NOW() WHERE emp_id=$1", [e.id, hashPass(String(pin))]);
      return json({ ok: true });
    }
    // MY ZT alerts: the Android app asks every ~15 minutes (ch=app); the website gets phone pop-ups from the scheduled ess-alerts function (ch=web)
    if (path === "ess/news" && m === "GET") return json({ items: await news(e, url.searchParams.get("ch") === "web" ? "web" : "app") });
    if (path === "ess/push" && m === "GET") { const P = pushService(q); const n = await q("SELECT count(*)::int AS n FROM push_subs WHERE name=$1", ["emp:" + e.id]); return json({ key: (await P.keys()).publicKey, on: n[0].n }); }
    if (path === "ess/push" && m === "POST") {
      const b = await body(req); if (!subOk(b.sub)) return json({ error: "This phone's browser cannot get alerts" }, 400);
      await q("INSERT INTO push_subs(endpoint,name,keys,device) VALUES($1,$2,$3,$4) ON CONFLICT (endpoint) DO UPDATE SET name=EXCLUDED.name,keys=EXCLUDED.keys,device=EXCLUDED.device,fails=0", [b.sub.endpoint, "emp:" + e.id, JSON.stringify(b.sub.keys), deviceName(req.headers.get("user-agent"))]);
      await news(e, "web"); // takes the snapshot now, so only news from here on pops up
      return json({ ok: true });
    }
    if (path === "ess/push" && m === "DELETE") { const b = await body(req); await q("DELETE FROM push_subs WHERE name=$1 AND ($2='' OR endpoint=$2)", ["emp:" + e.id, String((b && b.endpoint) || "")]); return json({ ok: true }); }
    if (path === "ess/help" && (m === "GET" || m === "POST") && help) return await help().emp(e, m, req);
    if (path === "ess/me" && m === "GET") {
      let mo = String(url.searchParams.get("m") || ""); if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mo)) mo = todayIST().slice(0, 7);
      return json(await me(e, mo));
    }
    if (path === "ess/apply" && m === "POST") {
      const b = await body(req); if (!pgOn(e, appPg(b && b.kind))) return json({ error: PG_OFF }, 403);
      const r = cleanApp(b, e, todayIST()); if (r.error) return json({ error: r.error }, 400);
      const md = await mastersDoc(); const a = r.app;
      if (a.kind === "leave") { const set = (await one("hrset", "_")) || {}; const H = await q("SELECT data->>'date' AS d FROM records WHERE coll='hols' AND NOT deleted AND (coalesce(data->>'plant','')='' OR data->>'plant'=$1)", [a.plant]); a.days = leaveDaysSrv(a.from, a.to, a.half, HRC.forEmp(set, e), new Set(H.map((x) => x.d)), a.plant); if (!a.days) return json({ error: "Those days are all weekly offs or holidays" }, 400);
        if (a.type === "CO") { const why = coShort(coFor(e, set, (await q(CO_SQL, [String(e.id)])).map((x) => x.data)), a.days); if (why) return json({ error: why }, 400); } }
      // overtime only before or after the own shift on a working day (owner 2026-12-27); weekly off / holiday open all day (HRC.otInShift)
      if (a.kind === "ot") { const set = (await one("hrset", "_")) || {}, H = await q("SELECT data->>'date' AS d FROM records WHERE coll='hols' AND NOT deleted AND (coalesce(data->>'plant','')='' OR data->>'plant'=$1)", [a.plant]);
        const x = HRC.otInShift(a, e, set, new Set(H.map((y) => y.d))); if (x) return json({ error: HRC.otShiftMsg(x) }, 400); }
      // overtime: refused only when its time overlaps another pending / approved overtime (owner 2026-12-29); another time the same day is fine.
      // The day before and after are read too, for a night overtime past midnight (HRC.otClash)
      const ot = a.kind === "ot", clash = await q("SELECT data FROM records WHERE coll='leaves' AND NOT deleted AND data->>'eid'=$1 AND data->>'kind'=$2 AND data->>'status' IN ('Pending','Approved') AND data->>'from'<=$4 AND coalesce(data->>'to',data->>'from')>=$3", [a.eid, a.kind, ot ? HRC.addDays(a.from, -1) : a.from, ot ? HRC.addDays(a.from, 1) : a.to]);
      if (clash.length && a.kind === "leave") return json({ error: `You already have leave LV-${clash[0].data.no} on those days` }, 409);
      if (ot) { const x = HRC.otClash(a, clash.map((r) => r.data)); if (x) return json({ error: `You already have overtime LV-${x.no} on ${String(x.from).split("-").reverse().join("/")} ${x.tFrom}–${x.tTo}. This time overlaps it: the same overtime cannot be applied twice.` }, 409); }
      // missed punch (owner 2026-12-27): no overtime for a day with only an in or only an out punch, until HR corrects the day
      if (a.kind === "ot") { const mp = await missOn(e, a.from); if (mp) return json({ error: missMsg(mp, a.from) }, 400); }
      const at = new Date().toISOString();
      Object.assign(a, { hod: hodFor(md, e), status: "Pending", at, by: "self", hodOk: null, hrOk: null, log: [{ st: "Applied", by, at }] });
      // leave for today or tomorrow (owner 2026-12-11): the employee must call the HOD first; the HOD ticks "Spoke on call" to approve
      if (a.kind === "leave" && a.type !== "CO" && a.hod && HRC.callDue(a.from, todayIST())) a.call = true;
      const saved = await insertNew("leaves", a, by);
      await notify("leaves", null, saved, md, by).catch(() => {});
      return json({ ok: true, app: saved });
    }
    // "Remind" on the employee's own leave / OT / gate pass, advance or kaizen that is waiting (owner 2026-12-06): pop-up to whoever has it, once in 20 hours
    if (path === "ess/remind" && m === "POST" && remind) { const b = await body(req); return await remind(String(b.coll || ""), String(b.no ?? ""), { emp: String(e.id) }, String(e.name || by)); }
    if (path === "ess/remind" && m === "GET" && reminds) return json({ reminds: (await reminds()).filter((x) => ["leaves", "adv", "kz"].includes(x.coll)) });
    if (path === "ess/cancel" && m === "POST") {
      const { no } = await body(req); const a = await one("leaves", String(no || ""));
      if (!a || a.eid !== String(e.id)) return json({ error: "Not found" }, 404);
      if (a.fin) return json({ error: "HR has already fixed the final overtime. Speak to HR." }, 400);
      if (a.status !== "Pending" && !(a.status === "Approved" && a.from > todayIST())) return json({ error: "Only a waiting application, or an approved one for a later date, can be cancelled. Speak to HR." }, 400);
      const at = new Date().toISOString(); const was = a.status;
      Object.assign(a, { status: "Cancelled", log: [...(a.log || []), { st: "Cancelled by employee", by, at }] }); await put("leaves", String(a.no), a, by);
      if (was === "Approved") await notify("leaves", { ...a, status: was }, a, await mastersDoc(), by).catch(() => {});
      return json({ ok: true });
    }
    // is this amount above the employee's eligibility? Only yes or no goes back (with the people who can stand guarantee), never the limit
    // need: a guarantor is a must (above HR's eligibility); cap: above 90% of the salary, not eligible, cannot be asked at all (discuss with HR)
    const advIsOver = async (amt) => { const [sal, pd, set] = await Promise.all([one("sal", String(e.id)), q("SELECT data FROM records WHERE coll='adv' AND NOT deleted AND data->>'eid'=$1 AND data->>'status'='Paid'", [String(e.id)]), one("hrset", "_")]); return advCheck(sal, pd.map((x) => x.data), amt, todayIST(), set); };
    const guars = async () => guarList((await q("SELECT id,data FROM records WHERE coll='emps' AND NOT deleted")).map((r) => ({ ...r.data, id: r.id })), e);
    if ((path === "ess/advneed" || path === "ess/adv") && m === "POST" && !pgOn(e, "adv")) return json({ error: PG_OFF }, 403);
    if (path === "ess/kz" && m === "POST" && !pgOn(e, "kz")) return json({ error: PG_OFF }, 403);
    if ((path === "ess/mr" || path === "ess/mrclose") && m === "POST" && !pgOn(e, "mnt")) return json({ error: PG_OFF }, 403);
    if (path === "ess/fb" && m === "POST" && !pgOn(e, "fb")) return json({ error: PG_OFF }, 403);
    if (path === "ess/advneed" && m === "POST") {
      const b = await body(req); const o = await advIsOver(b && b.amt);
      // the list always comes back: the employee may name a guarantor for any amount; it is a must only above the eligibility
      return json({ need: o.need, cap: o.cap, msg: o.cap ? ADV_CAP_MSG : "", list: await guars() });
    }
    if (path === "ess/adv" && m === "POST") {
      const b = await body(req); const r = cleanAdv(b, e); if (r.error) return json({ error: r.error }, 400);
      const o = await advIsOver(r.adv.amt), over = o.need; if (o.cap) return json({ error: ADV_CAP_MSG }, 400);
      const g = b && b.g ? (await guars()).find((x) => x.id === String(b.g)) : null;
      if (over && !g) return json({ error: "This amount needs a guarantor. Pick the employee who stands guarantee for you." }, 400);
      if (g) Object.assign(r.adv, { gEid: g.id, gName: g.name, gCode: g.code, gDept: g.dept });
      const open = await q("SELECT data FROM records WHERE coll='adv' AND NOT deleted AND data->>'eid'=$1 AND data->>'status' IN ('Pending','Approved')", [String(e.id)]);
      if (open.length) return json({ error: `Your advance ADV-${open[0].data.no} is not finished yet (${open[0].data.status === "Pending" ? "waiting for approval" : "approved, not paid yet"})` }, 409);
      const md = await mastersDoc(), at = new Date().toISOString();
      const a = { ...r.adv, hod: hodFor(md, e), status: "Pending", at, by: "self", hodOk: null, admOk: null, log: [{ st: "Asked", by, at }] };
      const saved = await insertNew("adv", a, by); await notify("adv", null, saved, md, by).catch(() => {});
      return json({ ok: true, adv: saved });
    }
    if (path === "ess/advcancel" && m === "POST") {
      const { no } = await body(req); const a = await one("adv", String(no || ""));
      if (!a || a.eid !== String(e.id)) return json({ error: "Not found" }, 404);
      if (a.status !== "Pending") return json({ error: "Only an advance still waiting for approval can be cancelled. Speak to HR." }, 400);
      Object.assign(a, { status: "Cancelled", log: [...(a.log || []), { st: "Cancelled by employee", by, at: new Date().toISOString() }] }); await put("adv", String(a.no), a, by);
      return json({ ok: true });
    }
    if (path === "ess/kz" && m === "POST") {
      const r = cleanKz(await body(req), e); if (r.error) return json({ error: r.error }, 400);
      const md = await mastersDoc(), at = new Date().toISOString();
      const k = { ...r.kz, hod: hodFor(md, e), status: "Submitted", at, by: "self", hodEv: null, hrEv: null, fin: null, imgs: ["b", "a"], log: [{ st: "Submitted", by, at }] };
      const saved = await insertNew("kz", k, by);
      await put("kzimg", saved.no + "|b", { no: saved.no, plant: k.plant, img: r.imgB }, by); await put("kzimg", saved.no + "|a", { no: saved.no, plant: k.plant, img: r.imgA }, by);
      await notify("kz", null, saved, md, by).catch(() => {});
      return json({ ok: true, kz: saved });
    }
    if (path === "ess/steps" && m === "POST") {
      const b = await body(req);
      // from the MY ZT Android app: up to 7 days read from Health Connect at once ({ phone: true, days: [{ date, n }] })
      if (b && b.phone) {
        const r = cleanStepDays(b.days, todayIST()); if (r.error) return json({ error: r.error }, 400);
        const rows = [];
        for (const mo of [...new Set(r.days.map((x) => x.date.slice(0, 7)))]) {
          const id = stepsId(e.id, mo); const cur = (await one("steps", id)) || { eid: String(e.id), plant: e.plant || "P1", d: {} };
          const nx = mergePhoneSteps(cur, r.days.filter((x) => x.date.slice(0, 7) === mo));
          if (nx !== cur) await put("steps", id, nx, by);
          rows.push({ id, data: nx });
        }
        return json({ ok: true, steps: stepsMap(rows) });
      }
      const r = cleanSteps(b, todayIST()); if (r.error) return json({ error: r.error }, 400);
      const id = stepsId(e.id, r.date.slice(0, 7)); const cur = (await one("steps", id)) || { eid: String(e.id), plant: e.plant || "P1", d: {} };
      if (cur.ph && cur.ph[r.date.slice(8)]) return json({ error: "Steps for this day come from your phone (MY ZT app), so they cannot be typed" }, 400);
      const d = { ...(cur.d || {}) }; if (r.n) d[r.date.slice(8)] = r.n; else delete d[r.date.slice(8)];
      await put("steps", id, { ...cur, d }, by);
      return json({ ok: true, steps: stepsMap([{ id, data: { d } }]) });
    }
    if (path === "ess/kzdash" && m === "GET") return json(await kzDash(e));
    if (path === "ess/mjob" && m === "GET") return json({ mjob: await mjobFor(e) });
    // ▶ Start / ✓ Done on a job of the shift on show now; kept apart from the plan ("a|<step>"), the planner / HOD browsers copy it onto the step
    if (path === "ess/mjob" && m === "POST") {
      if (!pgOn(e, "mjob")) return json({ error: PG_OFF }, 403);
      const b = await body(req), sid = String((b && b.sid) || ""), act = String((b && b.act) || ""); if (!sid || !["start", "hold", "done", "seen", "reply"].includes(act)) return json({ error: "Bad request" }, 400);
      if (act === "hold" && !holdWhy(b.why)) return json({ error: "Write the reason for the hold." }, 400);
      const M = await mjobFor(e); let job = null, slot = null; (M ? M.vis : []).forEach((v) => v.J.forEach((j) => { if (j.sid === sid) { job = j; slot = v; } }));
      if (!job) return json({ error: "This job is not on your machine in this shift any more. Pull down to refresh." }, 400);
      if (act === "seen" || act === "reply") { const er = msgErr(job, act, b); if (er) return json({ error: er }, 400); await msgPut(e, job, act, b, by, ""); return json({ ok: true, mjob: await mjobFor(e) }); }
      if (job.st === "done") return json({ error: "Your HOD has already marked this job done." }, 400);
      if (act === "hold" && (job.st !== "run" || job.hold)) return json({ error: job.hold ? "Already on hold." : "Start the job first." }, 400);
      if (act !== "hold" && (await drHold(job).catch(() => false))) return json({ error: DR_MSG }, 409);
      await opjPut(e, job, slot, act, b, by, "");
      return json({ ok: true, mjob: await mjobFor(e) });
    }
    if (path === "ess/rank" && m === "GET") {
      let mo = String(url.searchParams.get("m") || ""); if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mo) || mo > todayIST().slice(0, 7)) mo = todayIST().slice(0, 7);
      if (!pgOn(e, "rank")) return json({ m: mo, cur: null, prev: null, off: true });
      // one read for last month, this month and the April-March year so far (the cumulative rank, owner 2027-01-02 "cumulative results will be different")
      const prev = HRC.addMon(mo, -1), fy = fyMonths(mo), ms = [...new Set([prev, ...fy])].sort(), per = await plantScoresMany(e.plant || "P1", ms, String(e.id)), at = (x) => per[ms.indexOf(x)];
      const cur = rankOf(e, at(mo)), last = rankOf(e, at(prev)), yr = ytdRank(fy.map(at), String(e.id));
      return json({ m: mo, cur, prev: last && { m: prev, rank: last.rank, of: last.of, score: last.score }, ytd: yr && { from: fy[0], to: mo, n: yr.n, rank: yr.rank, of: yr.of, score: yr.score, top: yr.top, avg: yr.avg } });
    }
    if (path === "ess/kzimg" && m === "GET") {
      const id = String(url.searchParams.get("id") || ""); const mm = /^(\d+)\|(a|b)$/.exec(id); if (!mm) return json({ error: "Not found" }, 404);
      const k = await one("kz", mm[1]); if (!k || (k.status !== "Approved" && k.eid !== String(e.id))) return json({ error: "Not found" }, 404);
      const im = await one("kzimg", id); return json({ img: im ? im.img : "" });
    }
    // the photo of one of the employee's own maintenance requests
    if (path === "ess/mrimg" && m === "GET") {
      const id = String(url.searchParams.get("id") || ""); if (!MRIMG_RE.test(id)) return json({ error: "Not found" }, 404);
      const own = await q("SELECT 1 FROM records WHERE coll='mreqs' AND NOT deleted AND data->>'eid'=$1 AND data->>'img'=$2 LIMIT 1", [String(e.id), id]); if (!own.length) return json({ error: "Not found" }, 404);
      const im = await one("mrimg", id); return json({ img: im ? im.img : "" });
    }
    if (path === "ess/fb" && m === "POST") {
      const r = cleanFb(await body(req), e, todayIST()); if (r.error) return json({ error: r.error }, 400);
      const code = randomBytes(6).toString("base64url"); const f = { ...r.fb, key: sha("fb:" + code) };
      if (r.imgs.length) { f.imgs = r.imgs.map(() => fbImgId()); for (let i = 0; i < f.imgs.length; i++) await put("fbimg", f.imgs[i], { img: r.imgs[i], plant: f.plant }, "anonymous"); }
      const saved = await insertNew("fb", f, "anonymous"); await notify("fb", null, saved, await mastersDoc(), "").catch(() => {});
      return json({ ok: true, code, no: saved.no });
    }
    if (path === "ess/fbmine" && m === "POST") {
      const { codes } = await body(req); const K = (Array.isArray(codes) ? codes : []).slice(0, 50).map((c) => sha("fb:" + String(c)));
      if (!K.length) return json({ list: [] });
      const r = await q("SELECT data FROM records WHERE coll='fb' AND NOT deleted AND data->>'key'=ANY($1)", [K]);
      return json({ list: r.map((x) => x.data).map((f) => ({ no: f.no, date: f.date, cat: f.cat, text: f.text, status: f.status, nimg: Array.isArray(f.imgs) ? f.imgs.length : 0, reply: f.reply || "", rDate: f.rDate || "",
        replies: (Array.isArray(f.log) ? f.log : f.reply ? [{ reply: f.reply, at: f.rDate }] : []).filter((x) => x && x.reply).map((x) => ({ text: String(x.reply), date: String(x.at || "").slice(0, 10) })) })) });
    }
    if (path === "ess/mr" && m === "POST") {
      const b = await body(req); const prob = String(b.prob || "").trim().slice(0, 1000), area = String(b.area || "").trim().slice(0, 200);
      const macs = (await q("SELECT data FROM records WHERE coll='macs' AND NOT deleted AND data->>'id'=$1", [String(b.mac || "")])).map((x) => x.data); const mac = macs[0] || null;
      if (!mac && !area) return json({ error: "Pick the machine, or write where the problem is" }, 400);
      if (!prob) return json({ error: "Write what the problem is" }, 400);
      const at = new Date().toISOString(), stop = !!b.stop, md = await mastersDoc();
      const x = { at, by, eid: String(e.id), dept: e.dept || "", plant: e.plant || "P1", mac: mac ? mac.id : "", macName: mac ? [mac.code, mac.name].filter(Boolean).join(" · ") : "", mdept: mac ? mac.dept || "" : "", area: mac ? "" : area, prob,
        type: stop ? "Breakdown" : (["Problem / complaint", "Electrical", "Utility (air, water, power)", "Building / other"].includes(b.type) ? b.type : "Problem / complaint"), urg: stop ? "Urgent" : "Normal", downFrom: stop ? istLocal() : "", status: "Open", log: [{ st: "Open", by, at }], cl: 1 };
      // the employee's HOD is asked to confirm at the same time; this never holds up maintenance or its alerts
      { const h = hodFor(md, e); if (h && ukey(h) !== ukey(e.name)) x.hod = h; }
      // an optional photo of the problem: kept apart (never in the synced data), the request only carries its key
      if (b.img) { if (!imgOk(b.img)) return json({ error: "That photo could not be sent. Take it again, or send without a photo." }, 400);
        x.img = mrImgId(); await put("mrimg", x.img, { img: b.img, plant: x.plant, at, by }, by); }
      const saved = await insertNew("mreqs", x, by);
      await notify("mreqs", null, saved, md, by).catch(() => {});
      return json({ ok: true, no: saved.no });
    }
    // the raiser checks the work maintenance marked Done: close it, or send it back as not fixed
    if (path === "ess/mrclose" && m === "POST") {
      const b = await body(req); const id = String(b.no || ""); const r0 = id && (await one("mreqs", id));
      const r = mrCloseEmp(r0, e, b, by, new Date().toISOString()); if (r.error) return json({ error: r.error }, r.code || 400);
      await put("mreqs", id, r.mr, by); await notify("mreqs", r0, r.mr, await mastersDoc(), by).catch(() => {});
      return json({ ok: true, mr: mrForEmp(r.mr) });
    }
    // CAPA allotted to this employee by QC: they write the RCA (root cause, corrective and preventive action); QC then corrects and closes it in the ERP
    if (path === "ess/rca" && m === "POST") {
      const b = await body(req); const id = String(b.no || ""); const c = id && (await one("capa", id));
      const r = rcaSubmit(c, e, b, by, new Date().toISOString()); if (r.error) return json({ error: r.error }, r.code || 400);
      await put("capa", id, r.capa, by);
      return json({ ok: true, capa: capaForEmp(r.capa) });
    }
    return json({ error: "Not found" }, 404);
  }

  // score of every working employee of the same plant for a month, worked out on the server; only this employee's own rank and parts go back
  function rankOf(e, L) {
    const mine = (L.find((x) => x.id === String(e.id)) || {}).s;
    if (!mine) return null;
    const all = rankIn(L, String(e.id)), D = L.filter((x) => x.dept === ukey(e.dept)), dr = D.length >= 3 ? rankIn(D, String(e.id)) : null;
    return { ...mine, ...all, dept: dr && { rank: dr.rank, of: dr.of, name: e.dept || "" } };
  }
  // MY ZT score of every working employee of one plant for a month (the list the rank is made from): [{ id, dept, score, s: scoreOf(...), e, R }]
  // keep: an employee id kept in the list even with no attendance record (the employee asking for their own rank)
  async function plantScores(pl, mo, keep) { return (await plantScoresMany(pl, [mo], keep))[0]; }
  // the same for several months with one query per collection (the Employees year view asked 8 queries x 12 months before; owner 2026-12-12 "lag")
  async function plantScoresMany(pl, ms, keep) {
    const today = todayIST(), start = ms[0] + "-01", end = ms[ms.length - 1] + "-31", ys = [...new Set(ms.map((m) => m.slice(0, 4)))], like = ms.map((m) => "%|" + m);
    const [emps, att, lv, hols, set, kz, cp, stp] = await Promise.all([
      q("SELECT id,data FROM records WHERE coll='emps' AND NOT deleted AND coalesce(data->>'plant','P1')=$1 AND coalesce(data->>'status','Active')<>'Left'", [pl]),
      q("SELECT coll,id,data FROM records WHERE coll IN ('att','bio') AND NOT deleted AND id LIKE ANY($1)", [like]),
      q("SELECT data FROM records WHERE coll='leaves' AND NOT deleted AND coalesce(data->>'plant','P1')=$1 AND data->>'from'<=$2 AND coalesce(data->>'to',data->>'from')>=$3", [pl, end, start]),
      q("SELECT data FROM records WHERE coll='hols' AND NOT deleted AND left(data->>'date',7)=ANY($1)", [ms]),
      one("hrset", "_"),
      q("SELECT data->>'eid' AS eid, left(coalesce(data->'fin'->>'at',data->>'at'),4) AS y, count(*)::int AS n FROM records WHERE coll='kz' AND NOT deleted AND data->>'status'='Approved' AND left(coalesce(data->'fin'->>'at',data->>'at'),4)=ANY($1) GROUP BY 1,2", [ys]),
      q("SELECT data FROM records WHERE coll='capa' AND NOT deleted AND coalesce(data->>'rcaEid','')<>'' AND coalesce(data->>'allotAt','')<>''"),
      q("SELECT id,data FROM records WHERE coll='steps' AND NOT deleted AND id LIKE ANY($1)", [like]),
    ]);
    const CP = new Map(); cp.forEach((r) => { const k = String(r.data.rcaEid); if (!CP.has(k)) CP.set(k, []); CP.get(k).push(r.data); });
    const K = new Map(kz.map((r) => [r.eid + "|" + r.y, r.n]));
    const LV = new Map(); lv.forEach((r) => { const k = String(r.data.eid || ""); if (!LV.has(k)) LV.set(k, []); LV.get(k).push(r.data); });
    const E = emps.map((r) => ({ ...r.data, id: r.id }));
    return ms.map((mo) => {
      const sfx = "|" + mo, mine = (r) => String(r.id).endsWith(sfx), y = mo.slice(0, 4), mEnd = mo + "-31", mStart = mo + "-01";
      const ST = new Map(stp.filter(mine).map((r) => [String(r.id).split("|")[0], r.data]));
      // attendance with the biometric machine's punches under it (HRC.withBio)
      const AT = att.filter(mine), BI = new Map(AT.filter((r) => r.coll === "bio").map((r) => [r.id.split("|")[0], r.data]));
      const A = new Map(AT.filter((r) => r.coll === "att").map((r) => [r.id.split("|")[0], HRC.withBio(r.data, BI.get(r.id.split("|")[0]))])); BI.forEach((b, k) => { if (!A.has(k)) A.set(k, HRC.withBio(null, b)); });
      const H = hols.map((r) => r.data).filter((h) => h && (!h.plant || h.plant === pl) && String(h.date || "").slice(0, 7) === mo).map((h) => h.date);
      const L = [];
      for (const x of E) {
        const rec = A.get(ukey(x.code).replace(/ /g, "")); if (!rec && x.id !== keep) continue;
        const lvs = (LV.get(String(x.id)) || []).filter((a) => a.from <= mEnd && (a.to || a.from) >= mStart);
        const R = HRC.month(mo, { emp: x, rec, leaves: lvs, hols: H, set: set || {}, upto: today });
        const s = scoreOf(R, K.get(String(x.id) + "|" + y) || 0, rcaPart(CP.get(String(x.id)) || [], mo, today), stepsPart(ST.get(String(x.id)), mo, today)); if (!s) continue;
        L.push({ id: x.id, dept: ukey(x.dept), score: s.score, s, e: x, R, has: !!rec });
      }
      return L;
    });
  }
  // ERP Dashboard > Employees (owner 2026-12-12 "current month employee ranking of employee app", "months and years wise"): every employee's MY ZT
  // score and rank as the app works it out, with time at work from the punches. Admin, Director and "see everyone" (eff.all) get the whole plant;
  // an HOD (eff.team) gets only their own team, ranked within the whole plant. y = first year of an April-March year: the months so far averaged.
  async function ranks(u, admin, url) {
    const all = admin || /^(Admin|Director)$/i.test(String(u && u.role || "")) || userHas(u, "eff.all"), team = !all && (userHas(u, "eff.team") || /^(Department head|HOD|Checker)$/i.test(String(u && u.role || "")));
    if (!all && !team) return json({ error: "Only Admin, Director or an HOD can see employee ranks" }, 403);
    const pl = ["P1", "P2"].includes(url.searchParams.get("plant")) ? url.searchParams.get("plant") : "P1", t = todayIST();
    let ms = [], y = url.searchParams.get("y"), mo = url.searchParams.get("m");
    if (/^\d{4}$/.test(y || "")) { for (let i = 0; i < 12; i++) { const m2 = HRC.addMon(y + "-04", i); if (m2 > t.slice(0, 7)) break; ms.push(m2); } }
    else { if (!/^\d{4}-\d{2}$/.test(mo || "")) mo = t.slice(0, 7); ms = [mo]; y = ""; }
    if (!ms.length) return json({ plant: pl, months: [], rows: [] });
    const M = await mastersDoc(), H = ((M && M.hods) || []).filter((h) => h && (ukey(h.hod) === ukey(u.name) || ukey(h.backup) === ukey(u.name)));
    const deps = ((M && M.depts) || []).filter((d) => d && ukey(d.hod) === ukey(u.name)).map((d) => ukey(d.name)), hu = new Set(H.flatMap((h) => (h.users || []).map(ukey)));
    if (u && u.dept && /^(Department head|HOD|Checker)$/i.test(String(u.role || ""))) deps.push(ukey(u.dept));
    const mine = (e) => all || ukey(e.rep) === ukey(u.name) || hu.has(ukey(e.name)) || deps.includes(ukey(e.dept));
    const per = await plantScoresMany(pl, ms, "");
    const by = new Map();
    per.forEach((L, i) => L.forEach((x) => {
      const o = by.get(x.id) || by.set(x.id, { id: x.id, code: String(x.e.code || ""), name: String(x.e.name || ""), dept: String(x.e.dept || ""), desig: String(x.e.desig || ""), mine: mine(x.e), n: 0, sum: 0, parts: {}, d: { days: 0, atWork: 0, came: 0, late: 0, awi: 0, leave: 0, otMin: 0, workMin: 0, punchDays: 0 }, kz: 0, months: {} }).get(x.id), s = x.s;
      o.n++; o.sum += s.score; s.parts.forEach((p) => { o.parts[p.k] = (o.parts[p.k] || 0) + p.pts; });
      ["days", "atWork", "came", "late", "awi", "leave", "otMin"].forEach((k) => { o.d[k] += +s[k] || 0; });
      const w = workedOf(x.R); o.d.workMin += w.min; o.d.punchDays += w.punch; o.kz = Math.max(o.kz, s.kz); o.months[ms[i]] = s.score;
    }));
    const rows = [...by.values()].map((o) => { const P = {}; Object.keys(o.parts).forEach((k) => { P[k] = Math.round(o.parts[k] / o.n * 10) / 10; }); return { ...o, score: Math.round(o.sum / o.n * 10) / 10, parts: P, sum: undefined }; });
    const L = rows.map((r) => ({ id: r.id, dept: ukey(r.dept), score: r.score }));
    rows.forEach((r) => { const a = rankIn(L, r.id), D = L.filter((x) => x.dept === ukey(r.dept)), b = rankIn(D, r.id); r.rank = a.rank; r.of = a.of; r.drank = b.rank; r.dof = b.of; });
    return json({ plant: pl, y, months: ms, parts: SCORE_PARTS, rows: rows.filter((r) => r.mine).map((r) => ({ ...r, mine: undefined })), all });
  }
  // kaizen board for every employee: approved kaizens (no photos here; each photo is fetched by itself), counts by month, department and person
  async function kzDash(e) {
    const y = todayIST().slice(0, 4);
    const all = (await q("SELECT data FROM records WHERE coll='kz' AND NOT deleted AND data->>'status' IN ('Submitted','Evaluated','Approved')")).map((x) => x.data);
    const ok = all.filter((k) => k.status === "Approved"), thisY = ok.filter((k) => String(k.fin && k.fin.at || k.at).slice(0, 4) === y);
    const by = (L, f) => { const m = new Map(); L.forEach((k) => { const x = f(k); if (!x) return; m.set(x, (m.get(x) || 0) + 1); }); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
    const people = by(thisY, (k) => k.eid).slice(0, 10).map(([id, n]) => { const k = thisY.find((x) => x.eid === id); return { name: k.name, dept: k.dept, n, me: id === String(e.id) }; });
    return { year: y, total: ok.length, thisYear: thisY.length, waiting: all.length - ok.length, mine: ok.filter((k) => k.eid === String(e.id)).length,
      depts: by(thisY, (k) => k.dept || "Other").map(([d, n]) => ({ d, n })), months: by(thisY, (k) => String(k.fin && k.fin.at || k.at).slice(0, 7)).sort((a, b) => a[0].localeCompare(b[0])).map(([m, n]) => ({ m, n })), cats: by(thisY, (k) => k.cat).map(([c, n]) => ({ c, n })), people,
      list: ok.sort((a, b) => String(b.fin && b.fin.at || "").localeCompare(String(a.fin && a.fin.at || ""))).slice(0, 30).map((k) => ({ no: k.no, title: k.title, cat: k.cat, name: k.name, dept: k.dept, before: k.before, after: k.after, benefit: k.benefit, at: k.fin && k.fin.at || k.at, star: !!(k.fin && k.fin.star), imgs: k.imgs || [] })) };
  }

  // ---------- HR side (ERP login): /api/esslogins ----------
  async function logins(me, m, req) {
    const md = await mastersDoc(); const u = (md?.users || []).find((x) => x && x.name === me);
    if (!hrHas(u, "emp.edit") && !["P1", "P2", "P3"].some((pl) => hrHasIn(u, "emp.edit", pl))) return json({ error: "Only HR or the Admin can manage employee app logins" }, 403);
    if (m === "GET") { const r = await q("SELECT emp_id,active,must_change,last_login,locked_until>NOW() AS locked,created_by,created_at FROM emp_logins"); return json({ logins: r }); }
    const b = await body(req); const ids = (Array.isArray(b.ids) ? b.ids : []).map(String).slice(0, 2000); const action = String(b.action || "");
    if (!ids.length) return json({ error: "Pick the employees" }, 400);
    if (action === "make" || action === "reset") {
      const out = [], skip = [];
      const E = (await q("SELECT id,data FROM records WHERE coll='emps' AND NOT deleted AND id=ANY($1)", [ids])).map((r) => ({ ...r.data, id: r.id }));
      const all = (await q("SELECT id,data->>'mobile' AS mob FROM records WHERE coll='emps' AND NOT deleted AND coalesce(data->>'status','Active')<>'Left'")).map((r) => ({ id: r.id, mob: mob10(r.mob) }));
      const have = new Set((await q("SELECT emp_id FROM emp_logins")).map((r) => r.emp_id));
      for (const e of E) {
        if (!working(e)) { skip.push({ id: e.id, why: "has left" }); continue; }
        if (!hrHasIn(u, "emp.edit", e.plant || "P1")) { skip.push({ id: e.id, why: "is in a plant you do not look after" }); continue; }
        if (!e.code) { skip.push({ id: e.id, why: "no employee code" }); continue; }
        if (action === "make" && have.has(e.id)) { skip.push({ id: e.id, why: "already has a login" }); continue; }
        const mob = mob10(e.mobile); const shared = mob.length === 10 && all.some((x) => x.id !== e.id && x.mob === mob);
        const pin = String(randomInt(0, 10000)).padStart(4, "0").replace(/^(\d)\1{3}$/, (s) => String((+s[0] + 1) % 10) + s.slice(1));
        await q("INSERT INTO emp_logins(emp_id,pin_hash,active,must_change,tries,locked_until,created_by) VALUES($1,$2,TRUE,TRUE,0,NULL,$3) ON CONFLICT (emp_id) DO UPDATE SET pin_hash=EXCLUDED.pin_hash,active=TRUE,must_change=TRUE,tries=0,locked_until=NULL,updated_at=NOW()", [e.id, hashPass(pin), me]);
        await q("DELETE FROM emp_sessions WHERE emp_id=$1", [e.id]);
        out.push({ id: e.id, code: e.code, name: e.name, mobile: mob.length === 10 && !shared ? mob : "", pin, shared });
      }
      return json({ ok: true, made: out, skipped: skip });
    }
    if (action === "stop" || action === "start") {
      const ok = (await q("SELECT id,data->>'plant' AS pl FROM records WHERE coll='emps' AND NOT deleted AND id=ANY($1)", [ids])).filter((r) => hrHasIn(u, "emp.edit", r.pl || "P1")).map((r) => r.id);
      if (ok.length < ids.length) return json({ error: "Some of these employees are in a plant you do not look after" }, 403);
      await q("UPDATE emp_logins SET active=$2,updated_at=NOW() WHERE emp_id=ANY($1)", [ids, action === "start"]);
      if (action === "stop") await q("DELETE FROM emp_sessions WHERE emp_id=ANY($1)", [ids]);
      return json({ ok: true });
    }
    return json({ error: "Unknown action" }, 400);
  }
  // HR enters a kaizen for an employee from the ERP (photos are stored apart, like one sent from the phone)
  async function kzNew(me, req) {
    const md = await mastersDoc(); const u = (md?.users || []).find((x) => x && x.name === me); const b = await body(req);
    const e = await empById(String(b.eid || "")); if (!working(e)) return json({ error: "Pick the employee" }, 400);
    if (!hrHasIn(u, "kz.edit", e.plant || "P1")) return json({ error: "Only HR of that plant or the Admin can enter a kaizen for an employee" }, 403);
    const r = cleanKz(b, e); if (r.error) return json({ error: r.error }, 400);
    const at = new Date().toISOString(); const hod = hodFor(md, e);
    const k = { ...r.kz, hod: hod === me ? "" : hod, status: "Submitted", at, by: me, hodEv: null, hrEv: null, fin: null, imgs: ["b", "a"], log: [{ st: "Entered by HR", by: me, at }] };
    const saved = await insertNew("kz", k, me);
    await put("kzimg", saved.no + "|b", { no: saved.no, plant: k.plant, img: r.imgB }, me); await put("kzimg", saved.no + "|a", { no: saved.no, plant: k.plant, img: r.imgA }, me);
    await notify("kz", null, saved, md, me).catch(() => {});
    return json({ ok: true, kz: saved });
  }
  // what is new for this employee on one channel since its last look (see netlify/essnews.mjs)
  async function news(e, chan) {
    const today = todayIST(), D = await me(e, today.slice(0, 7)); const id = String(e.id) + "|" + chan;
    const prev = await one("essnews", id); const r = newsDiff(prev && prev.s, newsItems(D, today, +new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(11, 13)));
    if (!prev || JSON.stringify(prev.s) !== JSON.stringify(r.snap)) await put("essnews", id, { eid: String(e.id), plant: e.plant || "P1", s: r.snap, at: new Date().toISOString() }, label(e));
    return r.out;
  }
  // scheduled (netlify/functions/ess-alerts.mjs): MY ZT website pop-ups for every employee who turned them on
  async function newsRun() {
    const P = pushService(q); const subs = await q("SELECT endpoint,name,keys FROM push_subs WHERE name LIKE 'emp:%'"); if (!subs.length) return { emps: 0, sent: 0 };
    const K = await P.keys(), subj = await P.subject(), by = new Map(); subs.forEach((s) => { if (!by.has(s.name)) by.set(s.name, []); by.get(s.name).push(s); });
    let sent = 0;
    for (const [name, rows] of by) {
      try {
        const e = await empById(name.slice(4)); if (!working(e)) continue;
        for (const x of await news(e, "web")) for (const s of rows) if (await P.send(s, { title: x.title, body: x.body, tag: x.id.slice(0, 100), url: "/my#t=" + x.t, k: "myzt" }, K, subj)) sent++;
      } catch (err) { console.error("ess-alerts", name, err && err.message); }
    }
    return { emps: by.size, sent };
  }
  return { emp, logins, kzNew, newsRun, ranks, shop };
}

// ---------- MY ZT steps walked: typed by the employee, or read from Health Connect by the MY ZT Android app ----------
// kept per employee per month in collection "steps" (id "<emp id>|YYYY-MM", d: { "05": 8234 }, ph: { "05": 1 } = came from the phone);
// never sent to the ERP sync, not used for the rank
export const stepsId = (eid, m) => String(eid) + "|" + m;
export function cleanSteps(b, today) {
  const date = String(b?.date || ""); if (!isDate(date)) return { error: "Pick the day" };
  const back = new Date(today + "T00:00:00Z"); back.setUTCDate(back.getUTCDate() - 6);
  if (date > today || date < back.toISOString().slice(0, 10)) return { error: "Steps can be entered for the last 7 days only" };
  const n = Math.round(+String(b.n ?? "").replace(/[, ]/g, "")); if (!(n >= 0 && n <= 100000)) return { error: "Type the steps as a number (up to 1,00,000)" };
  return { date, n };
}
// Android app: days read from Health Connect. Same 7-day window and limit as typing; a day with 0 steps on the phone, or outside the window, is skipped
// (it never wipes a typed number). Phone days are marked in ph so they cannot be typed over later.
export function cleanStepDays(days, today) {
  if (!Array.isArray(days) || !days.length || days.length > 7) return { error: "No steps to save" };
  const out = [];
  for (const x of days) { const r = cleanSteps(x, today); if (!r.error && r.n > 0) out.push(r); } // a day outside the window (phone clock) is skipped
  return { days: out };
}
export function mergePhoneSteps(cur, days) {
  const d = { ...(cur.d || {}) }, ph = { ...(cur.ph || {}) }; let ch = false;
  for (const { date, n } of days) { const k = date.slice(8); if (d[k] !== n || !ph[k]) { d[k] = n; ph[k] = 1; ch = true; } }
  return ch ? { ...cur, d, ph } : cur;
}
export const stepsPhone = (rows) => { const o = []; for (const r of rows || []) { const m = String(r.id).split("|")[1]; for (const k of Object.keys((r.data && r.data.ph) || {})) o.push(m + "-" + k); } return o.sort(); };
export const stepsMap = (rows) => { const o = {}; for (const r of rows || []) { const m = String(r.id).split("|")[1]; for (const [k, v] of Object.entries((r.data && r.data.d) || {})) if (+v > 0) o[m + "-" + k] = +v; } return o; };

// ---------- MY ZT dashboard: the employee's own score and rank ----------
// Score out of 100 for a month, from HRC.month() of that employee and their approved kaizens this year:
//   Attendance 30 (days at work ÷ working days marked; a leave applied for counts half), On time 20 (days not late ÷ days at work),
//   No absence without information 15 (7.5 off per such day), Kaizen 15 (5 per approved kaizen this year), RCA on time 10 (rcaPart), Extra effort 5 (½ point per hour of extra working).
//   Weights set by the owner 2026-12-01 (RCA added: attendance 40 -> 35, on time 25 -> 20).
//   Steps 5 (owner 2026-12-01: "minor points for the steps ... getting automatically without manual entry"): only days filled by the MY ZT
//   Android app from Health Connect count (stepsPart); typed steps give nothing. Attendance 35 -> 30 to keep the total at 100.
export const SCORE_PARTS = [["att", "Attendance", 30], ["time", "On time", 20], ["info", "No absence without information", 15], ["kz", "Kaizen ideas", 15], ["rca", "RCA on time", 10], ["steps", "Steps (phone app)", 5], ["extra", "Extra effort", 5]];
export const STEP_GOAL = 8000;
// steps record of one employee for month mo ({ d: { "05": 8234 }, ph: { "05": 1 } }): each phone day gives steps/8,000 (at most 1) of a day;
// points = 5 x those day credits / days of the month so far (whole month once it is over). Typed days (not in ph) count nothing.
export function stepsPart(rec, mo, today) {
  const end = new Date(Date.UTC(+mo.slice(0, 4), +mo.slice(5, 7), 0)).getUTCDate();
  const so = mo < today.slice(0, 7) ? end : mo === today.slice(0, 7) ? +today.slice(8, 10) : 0;
  const ph = (rec && rec.ph) || {}, d = (rec && rec.d) || {}; let cr = 0, days = 0, goal = 0;
  for (const k of Object.keys(ph)) { if (+k > so) continue; const n = +d[k] || 0; if (!(n > 0)) continue; days++; if (n >= STEP_GOAL) goal++; cr += Math.min(1, n / STEP_GOAL); }
  return { pts: so ? Math.min(5, 5 * cr / so) : 0, days, goal, so };
}
// time at work in a month from HRC.month(): minutes between in and out punches; a day at work with no in or out time counts the shift length
// (x half for a half day). punch = days with both punches
export function workedOf(R) {
  let min = 0, punch = 0; if (!R || !R.days) return { min, punch };
  const sl = (a, b) => { const i = HRC.toMin(a), o = HRC.toMin(b); if (i == null || o == null) return 0; return o > i ? o - i : o + 1440 - i; };
  const def = sl(R.shift && R.shift.s, R.shift && R.shift.e) || 480;
  for (const x of R.days) { if (!(x.pres > 0)) continue; const w = sl(x.in, x.out); if (w > 0 && w < 1440) { min += w; punch++; } else min += ((x.sh && sl(x.sh.s, x.sh.e)) || def) * Math.min(1, x.pres); }
  return { min, punch };
}
export function scoreOf(R, kzN, rca, stp) {
  const S = R && R.sum; if (!S) return null;
  const base = S.workDays - S.coming - S.notMarked; if (!(base > 0)) return null;
  const atWork = S.present + S.half * 0.5, came = S.present + S.half;
  const att = Math.min(1, (atWork + 0.5 * (S.leave + S.lwp)) / base), time = came ? Math.max(0, 1 - S.late / came) : 0;
  const rc = rca || { pts: 10, late: 0, over: 0, back: 0, given: 0, onTime: 0 };
  const st = stp || { pts: 0, days: 0, goal: 0, so: 0 };
  const p = { att: 30 * att, time: 20 * time, info: Math.max(0, 15 - 7.5 * S.awi), kz: Math.min(15, 5 * (+kzN || 0)), rca: rc.pts, steps: st.pts, extra: Math.min(5, S.otMin / 120) };
  const r1 = (x) => Math.round(x * 10) / 10;
  return { score: r1(Object.values(p).reduce((a, b) => a + b, 0)), parts: SCORE_PARTS.map(([k, label, max]) => ({ k, label, max, pts: r1(p[k]) })),
    days: base, atWork, came, late: S.late, awi: S.awi, leave: S.leave + S.lwp, otMin: S.otMin, kz: +kzN || 0, attPct: Math.round(att * 100), timePct: came ? Math.round(time * 100) : 0, coming: S.coming, attCredit: atWork + 0.5 * (S.leave + S.lwp), rca: rc, steps: st };
}
// rank of one employee in a list of { id, dept, score }: same score = same rank; only numbers about others go back, never names or their data
// April-March year months from April up to mo (the same year the ERP Dashboard > Employees year view uses)
export function fyMonths(mo) { const y = +mo.slice(0, 4) - (+mo.slice(5) < 4 ? 1 : 0), o = []; for (let m = y + "-04"; m <= mo; m = HRC.addMon(m, 1)) o.push(m); return o; }
// cumulative rank for the year so far: each employee's monthly scores averaged over the months they have a score, ranked in the plant
export function ytdRank(per, id) {
  const by = new Map(); per.forEach((L) => (L || []).forEach((x) => { if (x.has === false) return; const o = by.get(x.id) || by.set(x.id, { id: x.id, n: 0, sum: 0 }).get(x.id); o.n++; o.sum += x.score; }));
  const L = [...by.values()].map((o) => ({ id: o.id, n: o.n, score: Math.round(o.sum / o.n * 10) / 10 })), me = L.find((x) => x.id === id);
  if (!me) return null; return { ...rankIn(L, id), n: me.n, score: me.score };
}
export function rankIn(L, id) {
  const me = L.find((x) => x.id === id); if (!me) return null;
  const above = L.filter((x) => x.score > me.score); const nextUp = above.length ? Math.min(...above.map((x) => x.score)) : null;
  return { rank: above.length + 1, of: L.length, gap: nextUp == null ? 0 : Math.round((nextUp - me.score) * 10) / 10, top: Math.max(1, Math.ceil((above.length + 1) / L.length * 100)),
    avg: Math.round(L.reduce((a, x) => a + x.score, 0) / L.length) };
}

// working days a leave takes (same rule as HRC.leaveDays in public/hr-calc.js): weekly offs and holidays inside it are not counted
export function leaveDaysSrv(from, to, half, set, hols, plant) {
  // weekly off on a date: latest change by plant from that date (set.wop, same as HRC.woOn; the employee's own one wins), else the usual one
  const woOn = (d) => { let b = null; for (const x of Array.isArray(set?.wop) ? set.wop : []) { if (!x || !x.from || x.from > d || (x.plant && x.plant !== plant) || !Array.isArray(x.wo)) continue; if (!b || (x.own && !b.own) || (!!x.own === !!b.own && (x.from > b.from || (x.from === b.from && x.plant && !b.plant)))) b = x; } return b ? b.wo : Array.isArray(set?.wo) ? set.wo : [0]; };
  const off = (d) => woOn(d).includes(new Date(d + "T00:00:00Z").getUTCDay()) || hols.has(d);
  if (half && from === to) return off(from) ? 0 : 0.5;
  let n = 0; for (let d = from; d <= to;) { if (!off(d)) n++; const x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + 1); d = x.toISOString().slice(0, 10); }
  return n;
}
// India time, for "today" and "down since"
export const nowHMIST = () => new Date(Date.now() + 330 * 60000).toISOString().slice(11, 16);
export const missMsg = (mp, d) => `Missed ${mp} punch on ${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}: overtime cannot be applied for that day. Go to HR to correct the ${mp} time first, then apply.`;
export const todayIST = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const istLocal = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 16);
