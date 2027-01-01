/* ZT-ERP employee self-service: attendance, leave and day-by-day salary sums.
   One copy of the rules, used by the ERP (HR pages) and by the employee app (/my.html), so both always show the same numbers.
   Pure functions, no page or network access. Dates are "YYYY-MM-DD", months "YYYY-MM", times "HH:MM".

   Day codes in attendance (HR import, register or hand entry):
     P present · HD half day · A absent · OD on duty (counts as present) · WO weekly off · H holiday
     L / CL / SL / EL paid leave marked in the register · LWP leave without pay
   Rules (HR > Attendance > Settings, defaults below):
     - monthly salary: every calendar day is worth salary ÷ days in the month. Weekly offs, holidays and approved paid leave earn;
       an absent day, unpaid leave, or the missing half of a half day is lost.
     - daily wage: a working day present earns the day rate (half for a half day), paid leave earns, weekly offs and holidays do not.
     - working hours: an employee's own shift (Employee master) wins, then the hours set for their designation, then the usual shift.
     - shifts by date: someone in a shift group (emp.sgrp) works the group's shift for each date, moving to the next shift after each
       weekly off; a change for a day or dates wins. A night shift (out before in) is one day on the date it starts, and the machine's
       next-morning punch is its out-time (shiftPlan, pairPunches). Late and extra working use the shift of that date.
     - late: the exact punch-in time against the shift start. Any punch after the start is a late punch and its minutes show
       (09:03 = 3 minutes late); only more than `grace` minutes (5 by default: 09:06 and later) makes a late mark, which counts
       for the half-day cut and the score.
     - extra working: staying past shift end by at least `otMin` minutes counts the minutes past shift end; on a weekly off
       or holiday the whole time worked (in to out) is extra. Shown only; it does not change pay yet.
     - every `lateCut` late marks cut half a day (0 = no cut).
       An approved short leave on that day excuses the late mark, for up to `shortFree` short leaves a month.
     - absent without information: absent on a working day with no leave application for it (waiting, approved or turned down).
     - a past working day with nothing marked is "not marked": neither earned nor lost until HR fills it.
     - sandwich rule (`sandwich`, off by default): absent on the working day before and the working day after a weekly off or holiday
       makes the off day absent too. Leave on either side does not.
     - each employee may have their own rules (Employee master `rules`: grace, lateCut, shortFree, otMin, sandwich, weekly off from a date);
       a rule not set for them follows the company rules (forEmp). */
(function (G) {
  "use strict";
  var DEF = { missFrom: "2026-12-01", shift: "09:00", end: "17:30", otMin: 30, hours: null, wbFrom: "2026-12", otDiv: 26, otSingle: 30000, otSingleBy: { P1: 0 }, otWo: 1.5, otHol: 1, pfRate: 12, pfCeil: 25000, pfErCeil: 25000, pfBasic: 50, esicRate: 0.75, esicLimit: 21000, ptOn: false, basicPct: 50, hraPct: 20, lwwDays: 1, pfEr: 13, esiEr: 3.25, gratPct: 2.404, bonus: 1250, grace: 5, wo: [0], lateCut: 3, shortFree: 2, halfHrs: 0, sandwich: 0 };
  var PAID_LEAVE = { L: 1, CL: 1, SL: 1, EL: 1, PL: 1, ML: 1, CO: 1 };
  var LEAVE_TYPES = [["CL", "Casual leave"], ["SL", "Sick leave"], ["EL", "Earned / privilege leave"], ["LWP", "Leave without pay"], ["CO", "Comp off"]];
  var pad = function (n) { return String(n).padStart(2, "0"); };
  function settings(s) { var o = {}, k; for (k in DEF) o[k] = DEF[k]; if (s && typeof s === "object") for (k in s) if (s[k] !== undefined && s[k] !== null && s[k] !== "") o[k] = s[k]; o.grace = +o.grace || 0; o.lateCut = Math.max(0, +o.lateCut || 0); o.shortFree = Math.max(0, +o.shortFree || 0); if (!Array.isArray(o.wo)) o.wo = [0]; o.otMin = Math.max(0, +o.otMin || 0); ["otDiv", "otSingle", "otWo", "otHol", "pfRate", "pfCeil", "pfErCeil", "pfBasic", "esicRate", "esicLimit", "basicPct", "hraPct", "lwwDays", "pfEr", "esiEr", "gratPct", "bonus"].forEach(function (k) { o[k] = Math.max(0, +o[k] || 0); }); o.ptOn = o.ptOn === true || o.ptOn === "true"; o.sandwich = o.sandwich === true || o.sandwich === "true" || +o.sandwich === 1 ? 1 : 0; if (!o.hours || typeof o.hours !== "object") o.hours = {}; return o; }
  /* rules HR may set for one employee (Employee master field `rules`); a rule left out follows the company rules */
  var OWN = ["grace", "lateCut", "shortFree", "otMin", "sandwich"];
  function ownRules(emp) {
    var r = emp && emp.rules, o = {}, n = 0; if (!r || typeof r !== "object") return null;
    OWN.forEach(function (k) { if (r[k] !== undefined && r[k] !== null && r[k] !== "" && isFinite(+r[k])) { o[k] = Math.max(0, +r[k]); n++; } });
    if (Array.isArray(r.wo)) { o.wo = r.wo.filter(function (i) { return i >= 0 && i <= 6; }).map(Number); o.woFrom = /^\d{4}-\d{2}-\d{2}$/.test(r.woFrom || "") ? r.woFrom : ""; n++; }
    return n ? o : null;
  }
  /* the company rules with this employee's own rules on top. Their own weekly off starts on woFrom (blank = always) and wins over the plant's */
  function forEmp(set, emp) {
    var s = {}, k, r = ownRules(emp); if (set && typeof set === "object") for (k in set) s[k] = set[k];
    if (!r) return s;
    OWN.forEach(function (k) { if (k in r) s[k] = r[k]; });
    if (r.wo) s.wop = (Array.isArray(s.wop) ? s.wop : []).concat([{ plant: "", from: r.woFrom || "0000-01-01", wo: r.wo, own: 1 }]);
    return s;
  }
  /* designation as a key for the working hours table */
  function pkey(v) { return String(v || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
  /* the working hours that apply to an employee: { s, e, from: "own" | "designation" | "usual" } */
  function shiftOf(emp, set) {
    set = settings(set); emp = emp || {};
    if (emp.shift || emp.shiftEnd) { var us = toMin(set.shift), ue = toMin(set.end), ds = toMin(emp.shift), de = toMin(emp.shiftEnd);
      if (ds != null && de == null && us != null && ue != null) de = (ds + (ue - us) + 1440) % 1440;
      if (de != null && ds == null && us != null && ue != null) ds = (de - (ue - us) + 1440) % 1440;
      if (ds != null && de != null) return { s: hm(ds), e: hm(de), from: "own" }; }
    var h = set.hours[pkey(emp.desig)];
    if (h && toMin(h.s) != null && toMin(h.e) != null) return { s: h.s, e: h.e, from: "designation" };
    return { s: set.shift, e: set.end, from: "usual" };
  }
  /* 95 -> "1h 35m", 40 -> "40m" */
  function dur(min) { min = Math.round(+min || 0); if (!min) return ""; var h = Math.floor(min / 60), m = min % 60; return h ? h + "h" + (m ? " " + m + "m" : "") : m + "m"; }
  function dim(m) { var p = String(m).split("-"); return new Date(Date.UTC(+p[0], +p[1], 0)).getUTCDate(); }
  function dow(d) { return new Date(d + "T00:00:00Z").getUTCDay(); }
  function addDays(d, n) { var x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
  function days2(a, b) { return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5); }
  function days(m) { var n = dim(m), a = []; for (var i = 1; i <= n; i++) a.push(m + "-" + pad(i)); return a; }
  function toMin(t) { var m = /^(\d{1,2})[:.](\d{2})/.exec(String(t || "").trim()); return m ? +m[1] * 60 + +m[2] : null; }
  function hm(min) { return pad(Math.floor(min / 60)) + ":" + pad(min % 60); }
  /* a code typed in a register or an import, made into one of ours ("" = not understood) */
  function code(v) {
    var s = String(v == null ? "" : v).trim().toUpperCase().replace(/\s+/g, "");
    if (!s) return "";
    var map = { P: "P", PR: "P", PRESENT: "P", "1": "P", X: "P", "✓": "P", OD: "OD", ONDUTY: "OD", HD: "HD", "½": "HD", "P/2": "HD", "0.5": "HD", HALF: "HD", HALFDAY: "HD", A: "A", AB: "A", ABSENT: "A", "0": "A",
      WO: "WO", W: "WO", OFF: "WO", WEEKLYOFF: "WO", SUN: "WO", H: "H", HO: "H", PH: "H", HOL: "H", HOLIDAY: "H", WP: "P", "2WP": "P", HP: "P", "2HP": "P", L: "L", LEAVE: "L", CL: "CL", SL: "SL", EL: "EL", PL: "EL", ML: "ML", CO: "CO", COFF: "CO", LWP: "LWP", LOP: "LWP", UL: "LWP" };
    return map[s] || "";
  }
  /* the leave or pass that covers this date for the employee (approved only) */
  /* minutes from in to out (out past midnight = next day); 0 if either is missing */
  function workMin(a, b) { var i = toMin(a), o = toMin(b); if (i == null || o == null) return 0; if (o < i) o += 1440; return o - i; }
  function covers(lv, d) { return lv && lv.status === "Approved" && lv.from && d >= lv.from && d <= (lv.to || lv.from); }
  /* working days a leave takes from the balance: weekly offs and holidays inside it are not counted; half day = 0.5 */
  function leaveDays(from, to, half, set, hols, plant) {
    set = settings(set); if (!from) return 0; to = to && to >= from ? to : from;
    if (half && from === to) return isOff(from, set, hols, plant) ? 0 : 0.5;
    var n = 0; for (var d = from; d <= to; d = addDays(d, 1)) if (!isOff(d, set, hols, plant)) n++;
    return n;
  }
  function isHol(d, hols) { if (!hols) return false; if (typeof hols.has === "function") return hols.has(d); return Array.isArray(hols) ? hols.some(function (h) { return (h && h.date) === d || h === d; }) : !!hols[d]; }
  /* weekly off days on a date: the latest change on or before that date (set.wop: [{plant, from, wo}], plant "" = all plants; a plant's own change wins on the same date), else the usual weekly off.
     An employee's own weekly off (own: 1, added by forEmp) wins from its date over any plant change */
  function woOn(set, d, plant) {
    var best = null; (set && set.wop || []).forEach(function (x) { if (!x || !x.from || x.from > d || (x.plant && x.plant !== plant) || !Array.isArray(x.wo)) return;
      if (!best || (x.own && !best.own) || (!!x.own === !!best.own && (x.from > best.from || (x.from === best.from && x.plant && !best.plant)))) best = x; });
    return best ? best.wo : (set && set.wo) || [0];
  }
  function isOff(d, set, hols, plant) { return woOn(set, d, plant).indexOf(dow(d)) >= 0 || isHol(d, hols); }

  /* ---------- shifts, shift groups and rotation (owner 2026-12-02) ----------
     hrset.shifts  [{ id, name, s, e }]  named shifts; one that ends before it starts (20:30 to 08:30) runs past midnight and is
                   ONE working day, counted on the date it starts.
     hrset.sgroups [{ id, name, steps: [shift id, ...], from }]  a shift group: its people take steps[0] from `from`, and move to the
                   next step after each of their weekly offs (owner: "rotation depends on weekly off defined"), then round again.
                   One step = no rotation (everyone in the group on that shift).
     emp.sgrp      the employee's shift group (Employee master or HR > Attendance > Shifts).
     hrset.sx      [{ id, emp: code | "", grp: group id | "", from, to, shift: shift id, why, by, at }]  a change for a day or dates:
                   one person (emp) or a whole group (grp). It wins over the group's rotation for those dates; a person's own change
                   wins over a change for their group.
     Without a group or a change, the old rule stands: own shift, then designation, then the usual shift (shiftOf). */
  function nightOf(s, e) { var a = toMin(s), b = toMin(e); return a != null && b != null && b < a; }
  function shiftById(set, id) {
    var L = set && Array.isArray(set.shifts) ? set.shifts : [], x = null;
    L.forEach(function (y) { if (y && y.id === id && toMin(y.s) != null && toMin(y.e) != null) x = y; });
    return x ? { id: x.id, name: x.name || x.id, s: x.s, e: x.e, night: nightOf(x.s, x.e) } : null;
  }
  function groupById(set, id) { var x = null; (set && Array.isArray(set.sgroups) ? set.sgroups : []).forEach(function (g) { if (g && id && g.id === id) x = g; }); return x; }
  function groupOf(set, emp) { return groupById(set, emp && emp.sgrp); }
  function ekeyH(c) { return String(c == null ? "" : c).toUpperCase().replace(/[^A-Z0-9]+/g, ""); }
  /* does this employee have shifts by date (a group, or a change for some dates)? */
  function hasPlan(set, emp) {
    if (groupOf(set, emp)) return true; var k = ekeyH(emp && emp.code);
    return !!(k && set && Array.isArray(set.sx) && set.sx.some(function (c) { return c && ekeyH(c.emp) === k; }));
  }
  /* the shift for every date from..to: { date: { id, name, s, e, night, by: "change" | "group" | "own" | "designation" | "usual", grp, why } } */
  function shiftPlan(emp, set, from, to) {
    set = set || {}; emp = emp || {}; var out = {}, base = shiftOf(emp, set), g = groupOf(set, emp), k = ekeyH(emp.code), d;
    var steps = g && Array.isArray(g.steps) ? g.steps.map(function (id) { return shiftById(set, id); }).filter(Boolean) : [];
    var X = (Array.isArray(set.sx) ? set.sx : []).filter(function (c) { return c && c.from && shiftById(set, c.shift) && ((k && ekeyH(c.emp) === k) || (!c.emp && g && c.grp === g.id)); });
    var plain = { id: "", name: base.from === "usual" ? "Usual" : "", s: base.s, e: base.e, night: nightOf(base.s, base.e), by: base.from };
    // rotation: count the weekly-off blocks passed since the group's start (a working day after a weekly off moves one step)
    var step = 0, wasOff = false, gFrom = g && /^\d{4}-\d{2}-\d{2}$/.test(g.from || "") ? g.from : "", anyOff = woOn(set, from, emp.plant).length > 0;
    var cur = gFrom && gFrom < from ? gFrom : from;
    for (d = cur; d <= to; d = addDays(d, 1)) {
      var off = woOn(set, d, emp.plant).indexOf(dow(d)) >= 0;
      if (steps.length > 1 && gFrom && d > gFrom) { if (anyOff ? !off && wasOff : dow(d) === dow(gFrom)) step++; }
      wasOff = off;
      if (d < from) continue;
      var sh = null, ch = null;
      X.forEach(function (c) { if (d >= c.from && d <= (c.to || c.from) && (!ch || (c.emp && !ch.emp) || (!!c.emp === !!ch.emp && String(c.at || "") > String(ch.at || "")))) ch = c; });
      if (ch) { sh = shiftById(set, ch.shift); sh.by = "change"; sh.why = ch.why || ""; }
      else if (steps.length && gFrom && d >= gFrom) { var p = steps[step % steps.length]; sh = { id: p.id, name: p.name, s: p.s, e: p.e, night: p.night, by: "group" }; }
      else sh = Object.assign({}, plain);
      if (g) sh.grp = g.name || g.id;
      out[d] = sh;
    }
    return out;
  }
  function shiftOn(emp, set, d) { return shiftPlan(emp, set, d, d)[d]; }
  /* biometric punches laid on dates by the shift of each date. A night shift's in-punch is on its date and its out-punch on the next
     morning, which is then not that next day's in-time. rec: the month (HRC.withBio), next: next month's (for the last night).
     Days that came from the machine alone (src "bio") or from an uploaded attendance file (src "import") are paired; a day HR
     typed in keeps HR's times.
     Someone in a group who punches in near another of the group's shifts (3 hours or more from the planned one, within 2 hours of
     the other) is taken to be on that shift that day, shown as guessed. */
  function pairPunches(m, rec, next, plan, set, emp) {
    var D = days(m), g = groupOf(set, emp), alt = [], out = {}, k;
    if (g && Array.isArray(g.steps)) g.steps.forEach(function (id) { var s = shiftById(set, id); if (s && !alt.some(function (a) { return a.id === s.id; })) alt.push(s); });
    for (k in rec) out[k] = rec[k];
    // the punches of a day: the machine's list, or an uploaded day's in and out (old reports list the first and last punch of each
    // calendar day). An uploaded day whose out is earlier than its in is already a night (in at night, out next morning): kept as it is.
    var ready = function (r) { return r && r.src === "import" && r.in && r.out && toMin(r.out) < toMin(r.in); };
    var punches = function (r) { if (!r) return null; if (r.src === "bio" && Array.isArray(r.bio)) return r.bio.slice().sort();
      if (r.src === "import" && r.in && !ready(r)) return [r.in, r.out].filter(function (t) { return toMin(t) != null; }).sort(); return null; };
    var gFrom = g && /^\d{4}-\d{2}-\d{2}$/.test(g.from || "") ? g.from : "";
    var gap = function (a, b) { var x = Math.abs(a - b) % 1440; return Math.min(x, 1440 - x); };
    // before the group started (old months) the rotation then is not known: the punch-in time picks the group's shift.
    // Planned by the group: changed only when the punch is far (3 hours) from the plan and near (2 hours) another group shift.
    var guess = function (d, sh, tIn) {
      if (alt.length < 2 || !(sh.by === "group" || (sh.by !== "change" && (!gFrom || d < gFrom)))) return sh;
      var t0 = toMin(tIn), best = null; if (t0 == null) return sh;
      alt.forEach(function (a) { if (!best || gap(t0, toMin(a.s)) < gap(t0, toMin(best.s))) best = a; });
      if (best && gap(t0, toMin(best.s)) <= 120 && best.id !== sh.id && (sh.by === "group" ? gap(t0, toMin(sh.s)) >= 180 : best.s !== sh.s || best.e !== sh.e))
        sh = plan[d] = { id: best.id, name: best.name, s: best.s, e: best.e, night: best.night, by: "guess", was: sh.by, wasId: sh.id, grp: sh.grp };
      return sh;
    };
    // a night that really started (in-punch on its date): its next morning's punches are its exit. The first of the month looks at
    // the plan only (last month's punches are not here); a weekly off with no punch is not a night worked.
    var started = {}, pd = addDays(D[0], -1); started[pd] = !!(plan[pd] && plan[pd].night && woOn(set, pd, emp && emp.plant).indexOf(dow(pd)) < 0);
    D.forEach(function (d, i) {
      var dd = d.slice(8), r = rec[dd], P = punches(r), sh = plan[d], prev = plan[addDays(d, -1)], keep = P;
      if (sh && ready(r)) { sh = guess(d, sh, r.in); started[d] = !!(sh.night && r.in); return; }
      if (!P || !sh) { started[d] = !!(sh && sh.night && r && r.in); return; }
      if (prev && prev.night && started[addDays(d, -1)]) {
        var cut = toMin(prev.e) + 240; if (!sh.night && toMin(sh.s) <= cut) cut = toMin(prev.e) + 60;
        keep = P.filter(function (t) { return toMin(t) > cut; });
      }
      if (keep.length) sh = guess(d, sh, keep[0]);
      var x = Object.assign({}, r), tin = keep[0] || "", tout = "";
      if (sh.night) {
        var nd = addDays(d, 1), nr = i === D.length - 1 ? next && next.d && next.d[nd.slice(8)] : rec[nd.slice(8)], NP = punches(nr) || (ready(nr) ? [nr.in] : []);
        var lim = toMin(sh.e) + 240, mor = NP.filter(function (t) { return toMin(t) <= lim; });
        tout = mor.length ? mor[mor.length - 1] : keep.length > 1 ? keep[keep.length - 1] : "";
        x.nx = mor.length ? 1 : 0;
      } else tout = keep.length > 1 ? keep[keep.length - 1] : "";
      started[d] = !!(sh.night && keep.length);
      if (!keep.length && !(sh.night && x.nx)) { delete out[dd]; return; }
      x.in = tin; x.out = tout; out[dd] = x;
    });
    return out;
  }
  /* one employee, one month.
     emp: { code, doj, dol, shift }  rec: attendance record { d: { "01": { st, in, out } } } (or null)
     leaves: this employee's applications (any status; only Approved count)  hols: holiday dates  sal: { type: "Monthly"|"Daily", rate }
     upto: last date to count (today); later days are "coming"
     now: the time now ("HH:MM") on upto, to know if someone on a day shift may still come for the group's night shift */
  var LVOFF_FROM = "2026-12-01";
  function month(m, o) {
    o = o || {}; var set = settings(forEmp(o.set, o.emp)), emp = o.emp || {}, rec = (o.rec && o.rec.d) || {}, hols = o.hols || [], upto = o.upto || "9999-12-31";
    /* the payroll workbook cuts a weekly off or holiday between two absent days (sandwich); from hrset.wbFrom the ERP does the same (owner 2026-12-05,
       checked on the Nov 2026 workbooks: P1 21 of 21, P2 64 of 67 earned pay match with it, 13 and 40 without). An employee's own rule still wins */
    if (wbOn(set, m) && !(emp.rules && emp.rules.sandwich != null && emp.rules.sandwich !== "")) set.sandwich = 1;
    var L = (o.leaves || []).filter(function (x) { return x && x.status === "Approved"; });
    // any leave application sent for the day (waiting, approved or turned down) means the employee told someone
    var ASK = (o.leaves || []).filter(function (x) { return x && x.kind !== "gate" && x.status !== "Cancelled" && x.from; });
    var sal = o.sal && +o.sal.rate > 0 ? { type: o.sal.type === "Daily" ? "Daily" : "Monthly", rate: +o.sal.rate } : null;
    var SH = shiftOf(emp, set), shift = toMin(SH.s), shEnd = toMin(SH.e), N = dim(m), D = days(m), out = [], shortUsed = 0, lateN = 0;
    // shifts by date (shift group rotation, changes for dates): each day's late, extra and pairing of punches use that day's shift
    var PL = hasPlan(set, emp) ? shiftPlan(emp, set, addDays(D[0], -1), D[D.length - 1]) : null;
    if (PL) { rec = pairPunches(m, rec, o.next, PL, set, emp); var g0 = groupOf(set, emp), f0 = PL[D[0]]; SH = { s: f0.s, e: f0.e, from: g0 ? "group" : f0.by, grp: g0 ? g0.name || g0.id : "" }; }
    // the group's night shift: someone on a day shift today with no punch yet may have swapped to it (until 2 hours after it starts)
    var NG = null; if (PL && g0 && Array.isArray(g0.steps)) g0.steps.some(function (id) { var z = shiftById(set, id); if (z && nightOf(z.s, z.e)) { NG = z; return true; } return false; });
    var nowMin = /^\d{1,2}:\d{2}$/.test(o.now || "") ? toMin(o.now) : null;
    var sum = { sandwich: 0, present: 0, half: 0, absent: 0, leave: 0, lwp: 0, late: 0, lateExcused: 0, lateSoft: 0, awi: 0, lateMin: 0, otMin: 0, otDays: 0, wo: 0, hol: 0, notMarked: 0, coming: 0, workDays: 0, short: 0, gate: 0, lateCutDays: 0, offShifts: 0 };
    var shift0 = shift, shEnd0 = shEnd, MF = /^\d{4}-\d{2}-\d{2}$/.test(set.missFrom || "") ? set.missFrom : "9999-12-31";
    /* a missed punch waits 24 hours after the shift ends (owner 2026-12-28: punches are uploaded the next morning) before the day is absent.
       Returns the minutes still to wait (0: absent now); time not known: counted from the start of upto */
    var MISS_WAIT = 1440;
    var waitLeft = function (d, s0, e0) {
      if (d > upto) return 1; var night = s0 != null && e0 != null && e0 <= s0, back = days2(d, upto);
      var end = (e0 == null ? 1440 : e0) + (night ? 1440 : 0) + MISS_WAIT, now = back * 1440 + (nowMin == null ? 0 : nowMin);
      return Math.max(0, end - now);
    };
    D.forEach(function (d) {
      var r = rec[d.slice(8)] || null, st = r ? code(r.st) || (r.in ? "P" : "") : "", off = isOff(d, set, hols, emp.plant), hol = isHol(d, hols);
      var x = { date: d, st: "", pres: 0, paidLv: 0, unpaid: 0, off: false, late: 0, lv: "", note: "", in: r && r.in || "", out: r && r.out || "" };
      var ds = PL && PL[d], shift = ds ? toMin(ds.s) : shift0, shEnd = ds ? toMin(ds.e) : shEnd0;
      if (ds) x.sh = ds; if (r && r.nx) x.nx = 1;
      if ((emp.doj && d < emp.doj) || (emp.dol && d > emp.dol)) { x.st = "NA"; x.note = "Not on the rolls"; if (!off) x.wd = 1; /* a working day before joining / after leaving: the payout counts it as not worked (owner 2026-12-29) */ out.push(x); return; }
      if (!off) sum.workDays++;
      var lv = null, sh = null, gp = null;
      L.forEach(function (a) { if (a.kind === "ot" || !covers(a, d)) return; if (a.kind === "short") sh = a; else if (a.kind === "gate") gp = a; else lv = a; });
      /* a weekly off or holiday inside a leave stays an off day (owner 2026-12-27 "weekly off displayed correctly"): leave days are
         counted without off days (leaveDays), so the grid showed L on the Thursday and unpaid leave cut it from pay. From December 2026 only,
         so months already paid keep their figures. HR's own leave code typed on the day still counts as leave. */
      if (lv && off && d >= LVOFF_FROM && !(r && PAID_LEAVE[code(r.st)]) && !(r && code(r.st) === "LWP")) { lv = null; x.lvOff = 1; }
      if (sh) sum.short++;
      if (gp) sum.gate++;
      if (d > upto) { x.st = "coming"; x.off = off; if (!off) sum.coming++; out.push(x); return; }
      /* missed punch (owner 2026-12-27): a finished day from the machine or an uploaded file with only an in punch or only an out punch is
         absent, whatever the file says; the employee goes to HR, whose hand entry then wins. It waits 24 hours after the shift
         ends (owner 2026-12-28, punches come with the next morning's upload) before the day turns absent. From set.missFrom (DEF.missFrom) on, so months already paid keep their figures. */
      if (d >= MF && r && (r.src === "import" || r.src === "bio") && (st === "P" || st === "HD" || st === "A")) {
        var hi = toMin(x.in) != null, ho = toMin(x.out) != null;
        /* an evening in punch whose out may be the next date's first punch (by 12:00, at most 16 hours later; the report put it there
           and that day's shift plan did not pair it): not taken as missed, shown to HR to check */
        var eve = false, nd = addDays(d, 1), nr = nd.slice(0, 7) === m ? rec[nd.slice(8)] : o.next && o.next.d && o.next.d[nd.slice(8)], np = nr ? toMin(nr.in) : null;
        if (hi && !ho && toMin(x.in) >= 960 && np != null && np <= 720 && np + 1440 - toMin(x.in) <= 960) { x.chk = nr.in; sum.chk = (sum.chk || 0) + 1; eve = true; if (st === "A") st = "P"; }
        var wl = hi !== ho && !eve ? waitLeft(d, shift, shEnd) : 0;
        // still inside the 24 hours: a missed punch that waits (counted present until then, the file's single-punch A too), shown with when it turns absent
        if (wl > 0) { if (st === "A") st = "P"; x.missWait = hi ? "out" : "in"; x.missAt = hm(((nowMin == null ? 0 : nowMin) + wl) % 1440); x.missDay = addDays(upto, Math.floor(((nowMin == null ? 0 : nowMin) + wl) / 1440)); }
        else if (hi !== ho && !eve) { st = "A"; x.miss = hi ? "out" : "in"; sum.miss = (sum.miss || 0) + 1; }
      }
      // attendance as marked
      if (st === "P" || st === "OD") x.pres = 1;
      else if (st === "HD") x.pres = 0.5;
      else if (PAID_LEAVE[st]) { x.paidLv = 1; x.lv = st; }
      else if (st === "LWP") { x.unpaid = 1; x.lv = "LWP"; }
      // an approved leave application decides the leave part of the day
      if (lv) {
        var part = lv.half && lv.from === (lv.to || lv.from) ? 0.5 : 1, rest = Math.min(x.pres, 1 - part);
        /* came to work on an approved leave day (owner 2027-01-01): the leave still decides the day, HR is shown it to cancel or shorten the leave */
        if (x.pres > rest || (part === 1 && (x.in || x.out))) { x.lvWork = 1; sum.lvWork = (sum.lvWork || 0) + 1; }
        x.lv = lv.type || "L"; x.pres = rest; if (lv.type === "LWP") { x.unpaid = part; x.paidLv = 0; } else { x.paidLv = part; x.unpaid = 0; }
      }
      if (!st && !lv) {
        if (off) { x.st = hol ? "H" : "WO"; x.off = true; if (hol) sum.hol++; else sum.wo++; out.push(x); return; }
        // today, on a night shift that starts this evening: not marked yet, and not expected to be before the shift starts
        if (d === upto && ds && ds.night) { x.notYet = ds.s; sum.notYet = (sum.notYet || 0) + 1; }
        // today, on a day shift of a group that also works nights, nothing punched yet: may have swapped to the night shift.
        // Not absent until 2 hours after the night shift starts.
        else if (d === upto && ds && !ds.night && NG && ds.by === "group" && (nowMin == null || nowMin < toMin(NG.s) + 120)) { x.mayNight = NG.s; x.mayTill = hm((toMin(NG.s) + 120) % 1440); sum.mayNight = (sum.mayNight || 0) + 1; }
        x.st = "NM"; sum.notMarked++; out.push(x); return;
      }
      // nothing worked and no leave on a weekly off or holiday (a register may say A there): just an off day
      if (off && !lv && !x.pres && !x.paidLv && !x.unpaid) st = hol ? "H" : "WO";
      if (st === "WO" || st === "H") { x.st = st; x.off = true; if (st === "H") sum.hol++; else sum.wo++; out.push(x); return; }
      // a register's 2WP / 2HP: two shifts worked on the off day (kept as sh: 2 on the day)
      if (off && !lv && x.pres) { x.st = "P"; x.off = true; x.shifts = r && +r.sh === 2 ? 2 : 1; sum.offShifts += x.shifts; x.hol = !!hol; x.note = (x.shifts === 2 ? "2 shifts worked on " : "Worked on ") + (hol ? "a holiday" : "weekly off"); if (hol) sum.hol++; else sum.wo++;
        var wm = workMin(x.in, x.out); if (wm > 0) { x.otMin = wm; sum.otMin += wm; sum.otDays++; } out.push(x); return; }
      var absent = Math.max(0, 1 - x.pres - x.paidLv - x.unpaid);
      if (st === "A" && !lv) absent = 1;
      x.abs = absent;
      // absent without information: a full day absent and no leave application for it
      if (x.miss && !lv) x.note = "Missed " + x.miss + " punch: absent until HR corrects the day";
      if (st === "A" && !lv && !x.miss && !ASK.some(function (a) { return a.kind !== "ot" && d >= a.from && d <= (a.to || a.from); })) { x.awi = 1; sum.awi++; x.note = "Absent without information"; }
      x.st = lv ? (x.unpaid ? "LWP" : "L") : st === "A" ? "A" : st === "HD" ? "HD" : x.paidLv ? "L" : x.unpaid ? "LWP" : x.pres >= 1 ? "P" : x.pres > 0 ? "HD" : "A";
      sum.present += x.pres >= 1 ? 1 : 0; sum.half += x.pres > 0 && x.pres < 1 ? 1 : 0; sum.absent += x.pres > 0 && x.pres < 1 && !x.paidLv && !x.unpaid ? 0 : absent; sum.leave += x.paidLv; sum.lwp += x.unpaid;
      // late mark
      var tin = toMin(x.in), lr = r && r.late, lm = 0;
      // late minutes from the in time; an old register with no in time may carry the late minutes (or just a late mark: true)
      if (tin != null && shift != null) lm = tin > shift ? tin - shift : 0; else if (lr === true || +lr > 0) lm = lr === true ? -1 : +lr;
      if (x.pres > 0 && lm) {
        x.lateMin = Math.max(0, lm); sum.lateMin += x.lateMin;
        // a late punch, but within the allowed minutes (5: up to 09:05): the minutes show, no late mark and no cut
        if (lm > 0 && lm <= set.grace) { sum.lateSoft++; x.soft = 1; x.note = "Late punch within " + set.grace + " minutes: no late mark"; }
        else if (sh && shortUsed < set.shortFree) { shortUsed++; sum.lateExcused++; x.note = "Late, covered by short leave"; }
        else { lateN++; sum.late++; x.late = 1; if (set.lateCut && lateN % set.lateCut === 0) { x.lateCut = 0.5; sum.lateCutDays += 0.5; } }
      }
      // extra working: out after shift end (an out time past midnight counts as the next morning)
      var tout = toMin(x.out);
      if (x.pres > 0 && tout != null && shEnd != null) {
        if (tin != null && tout < tin) tout += 1440; var endM = shEnd < shift ? shEnd + 1440 : shEnd, ex = tout - endM;
        if (ex > 0 && ex >= set.otMin) { x.otMin = ex; sum.otMin += ex; sum.otDays++; }
      }
      out.push(x);
    });
    // sandwich rule (set.sandwich, owner 2026-12-02): absent on the working day before AND the working day after a weekly off or holiday
    // makes that off day absent too (cut from pay). Leave on either side does not. Only days inside the month are looked at.
    if (set.sandwich) {
      var gone = function (x) { return x && !x.off && !x.pres && x.st === "A"; };
      for (var i = 0; i < out.length; i++) {
        if (!(out[i].off && !out[i].pres && (out[i].st === "WO" || out[i].st === "H"))) continue;
        var j = i; while (j + 1 < out.length && out[j + 1].off && !out[j + 1].pres && (out[j + 1].st === "WO" || out[j + 1].st === "H")) j++;
        var bf = out[i - 1], af = out[j + 1];
        if (gone(bf) && gone(af)) {
          for (var k = i; k <= j; k++) { var y = out[k], wasH = y.st === "H"; if (wasH) sum.hol--; else sum.wo--; sum.workDays++; y.off = false; y.sw = 1;
            y.st = "A"; y.abs = 1; sum.absent++; y.note = "Sandwich rule: absent before and after the " + (wasH ? "holiday" : "weekly off") + ", so it is absent too"; }
          sum.sandwich = (sum.sandwich || 0) + (j - i + 1);
        }
        i = j;
      }
    }
    // money
    var money = null;
    if (sal) {
      // a monthly salary is for the days on the rolls only: joining or leaving in the month pays that part of the month (fixed 2026-12-05)
      var na = out.filter(function (x) { return x.st === "NA"; }).length;
      var per = sal.type === "Daily" ? sal.rate : sal.rate / N, full = sal.type === "Daily" ? sal.rate * sum.workDays : sal.rate * (N - na) / N, earned = 0, lost = 0, pend = 0, comingAmt = 0;
      var cut = { absent: 0, half: 0, lwp: 0, late: 0 };
      out.forEach(function (x) {
        var e = 0, l = 0;
        if (x.st === "NA") { x.earn = 0; x.loss = 0; return; }
        if (x.st === "coming") { comingAmt += sal.type === "Daily" ? (x.off ? 0 : per) : per; x.earn = 0; x.loss = 0; return; }
        if (x.st === "NM") { pend += sal.type === "Daily" ? per : per; x.earn = 0; x.loss = 0; return; }
        if (x.off && !x.pres) { e = sal.type === "Daily" ? 0 : per; }
        else if (x.off && x.pres) { e = sal.type === "Daily" ? per * x.pres : per; }
        else {
          e = per * (x.pres + x.paidLv);
          // daily wage: an off day is never paid, so a sandwich day cuts nothing more
          var la = x.sw && sal.type === "Daily" ? 0 : per * (x.abs || 0), lu = per * x.unpaid;
          if (x.st === "HD" || (x.pres > 0 && x.pres < 1 && !x.paidLv && !x.unpaid)) cut.half += la; else cut.absent += la;
          cut.lwp += lu; l = la + lu;
        }
        if (x.lateCut) { var lc = Math.min(e, per * x.lateCut); e -= lc; l += lc; cut.late += lc; }
        x.earn = e; x.loss = l; earned += e; lost += l;
      });
      if (sal.type === "Daily") full = earned + lost + pend + comingAmt;
      money = { type: sal.type, rate: sal.rate, perDay: per, full: full, offRoll: na, earned: earned, lost: lost, notMarked: pend, coming: comingAmt, willGet: full - lost, cut: cut };
    }
    return { month: m, days: out, sum: sum, money: money, set: set, shift: SH, co: anyCo(emp), ot: otMonth(m, o.leaves, money, SH, set, emp, out) };
  }
  /* leave balance for a year: opening (lvbal record) less approved leave taken in that year; pending shown apart */
  function balance(year, open, leaves, set, hols, plant) {
    var o = {}; LEAVE_TYPES.forEach(function (t) { if (t[0] !== "LWP" && t[0] !== "CO") o[t[0]] = { open: +(open && open[t[0]]) || 0, used: 0, pend: 0 }; });
    (leaves || []).forEach(function (a) {
      if (!a || a.kind === "short" || a.kind === "gate" || !o[a.type] || String(a.from || "").slice(0, 4) !== String(year)) return;
      var n = a.days != null ? +a.days : leaveDays(a.from, a.to, a.half, set, hols, a.plant || plant);
      if (a.status === "Approved") o[a.type].used += n; else if (a.status === "Pending") o[a.type].pend += n;
    });
    Object.keys(o).forEach(function (k) { o[k].left = o[k].open - o[k].used; });
    return o;
  }
  /* who still has to approve an application: HOD (if the employee's department has one) and HR; a gate pass needs either one */
  function waitingOn(a) {
    if (!a || a.status !== "Pending") return [];
    if (a.kind === "gate") return a.hodOk || a.hrOk ? [] : ["HOD or HR"];
    if (a.kind === "ot") return a.hod ? (a.hodOk ? [] : ["HOD"]) : a.hrOk ? [] : ["HR"];
    // comp off (owner 2026-12-05): applied separately, approved by HR only; the HOD is informed
    if (a.kind === "leave" && a.type === "CO") return a.hrOk ? [] : ["HR"];
    var w = []; if (a.hod && !a.hodOk) w.push("HOD"); if (!a.hrOk) w.push("HR"); return w;
  }
  /* same-day leave needs a call (owner 2026-12-11): a leave applied from MY ZT for today or tomorrow is marked "call"; the employee is told
     to phone their HOD first, and the HOD (or Admin approving as HOD) must tick "Spoke on call" to approve it. Leave further ahead works as before. */
  function callDue(from, today) { return !!from && !!today && from <= addDays(today, 1); }
  function needCall(a) { return !!a && a.kind === "leave" && !!a.call && !!a.hod && !a.hodOk && a.status === "Pending"; }
  function approve(a, as, by, at) {
    if (!a || a.status !== "Pending") return a;
    if (as === "HOD") a.hodOk = { by: by, at: at }; else a.hrOk = { by: by, at: at };
    if (!waitingOn(a).length) a.status = "Approved";
    a.log = (a.log || []).concat([{ st: "Approved by " + as, by: by, at: at }]);
    return a;
  }
  /* ---------- overtime (owner 2026-12-02) ----------
     The employee applies in MY ZT (kind "ot" in leaves: date `from`, times tFrom-tTo, reason). Their HOD approves (HR when there is no HOD);
     HR is told. HR then checks it against the biometric punch (otCheck) and saves the final time: a.fin = { mins, by, at, note }.
     Only the final time counts. Pay: hrset.otPay 1 = single rate (default, owner 2026-12-02), 2 = double rate, 0 = hours shown only;
     hour rate = one day's pay ÷ the employee's shift hours. */
  function otSpan(f, t) { f = toMin(f); t = toMin(t); if (f == null || t == null) return null; if (t <= f) t += 1440; return [f, t]; }
  /* overtime inside the person's own shift on a working day (owner 2026-12-27: MY ZT and the server refuse it). A weekly off or holiday
     is open all day. Shift of that date (group rotation / change for dates / own / designation / usual), a night shift runs past midnight.
     null = fine (also when no shift times can be read); else { s, e, inside: minutes inside the shift, free: ["17:30–20:00", ...] } */
  function otInShift(a, emp, set, hols) {
    if (!a || !a.from) return null; emp = emp || {}; var S = forEmp(set, emp), d = a.from;
    if (isOff(d, S, hols, emp.plant)) return null;
    var w = otSpan(a.tFrom, a.tTo); if (!w) return null;
    var P = shiftPlan(emp, S, addDays(d, -1), addDays(d, 1)), sh = P[d], s0 = toMin(sh && sh.s), e0 = toMin(sh && sh.e); if (s0 == null || e0 == null || s0 === e0) return null;
    // that day's shift, plus the day before's (a night shift still running in the morning) and the next day's (overtime running into it), when those are working days
    var B = []; [[-1, -1440], [0, 0], [1, 1440]].forEach(function (z) { var dd = addDays(d, z[0]), x = P[dd], s = toMin(x && x.s), e = toMin(x && x.e);
      if (s == null || e == null || s === e || (z[0] && isOff(dd, S, hols, emp.plant))) return; if (e < s) e += 1440; B.push([s + z[1], e + z[1]]); });
    var n = 0, parts = [[w[0], w[1]]];
    B.forEach(function (q) { n += Math.max(0, Math.min(w[1], q[1]) - Math.max(w[0], q[0]));
      var nx = []; parts.forEach(function (p) { if (p[1] <= q[0] || p[0] >= q[1]) nx.push(p); else { if (q[0] > p[0]) nx.push([p[0], q[0]]); if (q[1] < p[1]) nx.push([q[1], p[1]]); } }); parts = nx; });
    if (!n) return null;
    return { s: sh.s, e: sh.e, inside: n, free: parts.filter(function (p) { return p[1] - p[0] >= 15; }).map(function (p) { return hm(p[0] % 1440) + "–" + hm(p[1] % 1440); }) };
  }
  function otShiftMsg(x) { return x ? "Your shift that day is " + x.s + "–" + x.e + ". Overtime is only the time before or after your shift" + (x.free.length ? ": you can apply for " + x.free.join(" and ") + "." : ".") : ""; }
  function otApplied(a) { var w = otSpan(a && a.tFrom, a && a.tTo); return w ? w[1] - w[0] : 0; }
  /* the same overtime entered twice (owner 2026-12-29, LV-339 / LV-340 SANDEEP KUMAR 03/12: both paid): an overtime may not overlap another
     pending or approved overtime of the same employee. Times are put on one line (minutes from 1970) so a night overtime past midnight
     is compared with the next day's too. A second overtime at another time of the same day is allowed. */
  function otAbs(a) { var w = otSpan(a && a.tFrom, a && a.tTo); if (!w || !/^\d{4}-\d{2}-\d{2}$/.test(String(a.from || ""))) return null;
    var d = Date.UTC(+a.from.slice(0, 4), +a.from.slice(5, 7) - 1, +a.from.slice(8, 10)) / 60000; return [d + w[0], d + w[1]]; }
  function otLive(x) { return !!x && x.kind === "ot" && (x.status === "Pending" || x.status === "Approved"); }
  function otClash(a, list) {
    var p = otAbs(a); if (!p || !a.eid) return null;
    for (var i = 0; i < (list || []).length; i++) { var x = list[i];
      if (!otLive(x) || x === a || String(x.eid) !== String(a.eid) || (a.no != null && String(x.no) === String(a.no))) continue;
      var q = otAbs(x); if (q && p[0] < q[1] && q[0] < p[1]) return x; }
    return null;
  }
  function otClashMsg(x, who) { return (who || "This employee") + " already has overtime LV-" + x.no + " on " + String(x.from).split("-").reverse().join("/") + " " + x.tFrom + "–" + x.tTo + " (" + (x.status === "Pending" ? "waiting for approval" : "approved") + ")" + (x.by && x.by !== "self" ? ", entered by " + x.by : "") + ". The new time overlaps it: the same overtime cannot be entered twice."; }
  /* applied against the punch on that day. R: month() of that employee for the month of a.from.
     actual = time worked outside the shift (before the start and after the end; the whole day on a weekly off or holiday);
     suggest = the part of the applied time that the punch covers */
  function otCheck(a, R) {
    var x = null, ap = otApplied(a); (R && R.days || []).forEach(function (d) { if (d.date === (a && a.from)) x = d; });
    var o = { applied: ap, in: x && x.in || "", out: x && x.out || "", actual: null, suggest: null, off: !!(x && x.off), why: "" };
    if (!x || x.st === "NA" || x.st === "coming") { o.why = x && x.st === "coming" ? "This day has not come yet" : "No attendance for this day yet"; return o; }
    var tin = toMin(x.in), tout = toMin(x.out);
    if (tin == null && tout == null) { o.why = "No punch on this day"; return o; }
    if (tin == null || tout == null) { o.why = (tin == null ? "No in punch" : "No out punch") + (x.miss ? ": not paid until HR corrects the day" : ""); o.miss = x.miss || ""; return o; }
    if (tout < tin) tout += 1440;
    var ex = [];
    if (x.off) ex.push([tin, tout]);
    else { var S0 = x.sh || R.shift, s = toMin(S0 && S0.s), e = toMin(S0 && S0.e); if (s == null || e == null) { o.why = "No shift times"; return o; } if (e < s) e += 1440;
      if (tin < s) ex.push([tin, Math.min(s, tout)]); if (tout > e) ex.push([Math.max(e, tin), tout]); }
    var w = otSpan(a.tFrom, a.tTo), over = function (p, q) { var n = 0; [-1440, 0, 1440].forEach(function (k) { n += Math.max(0, Math.min(p[1], q[1] + k) - Math.max(p[0], q[0] + k)); }); return n; };
    o.actual = ex.reduce(function (t, p) { return t + p[1] - p[0]; }, 0);
    o.suggest = w ? Math.min(ap, ex.reduce(function (t, p) { return t + over(w, p); }, 0)) : 0;
    if (!o.actual) o.why = x.off ? "" : "Punch shows no time outside the shift";
    return o;
  }
  /* overtime of a month: approved applications dated in it; only those HR has finalised count */
  /* emp.otm (Employee master > Extra working hours, owner 2026-12-05): "" company rate, "1" / "1.5" / "2" this person's own rate, "co" comp off only */
  function otRateOf(set, emp) { var v = emp && emp.otm; if (v != null && v !== "" && v !== "co" && isFinite(+v) && +v > 0) return +v; return set && set.otPay != null && set.otPay !== "" && set.otPay !== "wb" ? Math.max(0, +set.otPay || 0) : 1; }
  /* the payroll workbook's overtime rule (owner 2026-12-05, used from hrset.wbFrom, default Dec 2026, for employees without their own rate):
     hour = monthly salary ÷ 26 ÷ shift hours (a day wage counts as 26 days); salary above ₹30,000: single rate for every hour;
     up to ₹30,000: a normal day ×1, hours on a weekly off ×1.5; holiday hours single (hrset.otHol 1: owner 2026-12-05, as actually paid; the sheet never marks HO) */
  /* the Employee master has three boxes for extra hours (owner 2026-12-27): emp.otm regular day, emp.otmWo weekly off, emp.otmHol holiday work.
     Each "" company rate / "1" / "1.5" / "2" own rate / "co" comp off. A weekly off or holiday box never set follows the regular-day box (records before the split). */
  function otKind(x) { return x && (x.st === "H" || x.hol) ? "hol" : x && (x.st === "WO" || x.off) ? "wo" : "n"; }
  function otmOf(emp, k) { if (!emp) return ""; var v = k === "wo" ? emp.otmWo : k === "hol" ? emp.otmHol : undefined; if (v == null) v = emp.otm; return v == null ? "" : String(v); }
  function otOwn(v) { return v !== "" && v !== "co" && isFinite(+v) && +v > 0 ? +v : 0; }
  /* comp off for extra hours on that day (any of the three boxes on "co") */
  function otCoOn(emp, x) { return otmOf(emp, otKind(x)) === "co"; }
  function anyCo(emp) { return ["n", "wo", "hol"].some(function (k) { return otmOf(emp, k) === "co"; }); }
  function wbOn(set, m) { return !!(set && /^\d{4}-\d{2}$/.test(set.wbFrom || "") && m >= set.wbFrom); }
  function otMonth(m, leaves, money, SH, set, emp, days) {
    var L = (leaves || []).filter(function (a) { return a && a.kind === "ot" && a.status === "Approved" && String(a.from || "").slice(0, 7) === m; });
    var F = L.filter(function (a) { return a.fin && +a.fin.mins >= 0; });
    /* a day with a missed in or out punch (owner 2026-12-27): its overtime is held, not paid or added to comp off, until HR corrects the day */
    var MS = {}; (days || []).forEach(function (x) { if (x && x.miss) MS[x.date] = x.miss; });
    var held = L.filter(function (a) { return MS[a.from]; }); F = F.filter(function (a) { return !MS[a.from]; });
    // comp-off overtime (a.fin.co, stamped by HR when the employee is on "Comp off only") goes to the comp-off balance, not into pay
    var co = F.filter(function (a) { return a.fin.co; }).reduce(function (t, a) { return t + Math.round(+a.fin.mins); }, 0);
    F = F.filter(function (a) { return !a.fin.co; }); var mins = F.reduce(function (t, a) { return t + Math.round(+a.fin.mins); }, 0);
    var rate = otRateOf(set, emp), sp = otSpan(SH && SH.s, SH && SH.e), hrs = sp ? (sp[1] - sp[0]) / 60 : 8;
    var hour = money && hrs > 0 ? money.perDay / hrs : 0, coWb = set.otPay == null || set.otPay === "" || set.otPay === "wb", wbRule = wbOn(set, m) && !!money && coWb;
    var coRate = coWb ? 1 : Math.max(0, +set.otPay || 0), single = false, dmap = {}, used = false, amt = 0;
    /* from hrset.wbFrom the hour is the workbook's for every rate (owner 2026-12-09): monthly salary ÷ 26 ÷ shift hours, whole rupees;
       before it, one day's pay ÷ shift hours */
    if (wbOn(set, m) && money && set.otDiv > 0 && hrs > 0) {
      var mon = money.type === "Daily" ? money.rate * set.otDiv : money.rate;
      hour = Math.round(mon / set.otDiv / hrs); /* the workbook rounds the hour rate to whole rupees */
      /* Plant 1's sheet pays weekly off hours 1.5x at every salary; Plant 2's pays single above ₹30,000 (hrset.otSingleBy per plant, 0 = no limit) */
      var pl = (emp && emp.plant) || "P1", cap = set.otSingleBy && typeof set.otSingleBy === "object" && set.otSingleBy[pl] != null && set.otSingleBy[pl] !== "" ? Math.max(0, +set.otSingleBy[pl] || 0) : set.otSingle;
      single = wbRule && cap > 0 && mon > cap;
    }
    (days || []).forEach(function (x) { dmap[x.date] = x; });
    var split = { n: 0, wo: 0, hol: 0, x2: 0, single: single };
    /* each overtime is paid by its own day's box on the Employee master (owner 2026-12-27: regular day / weekly off / holiday, otmOf);
       "Company rate" there = the company rule (workbook: weekly off x otWo, holiday x otHol, single above the salary limit) or hrset.otPay;
       HR's "Pay double (emergency)" (a.fin.x2, owner 2026-12-05) pays that entry at double rate, whatever the usual rate */
    F.forEach(function (a) {
      var k = otKind(dmap[a.from]), own = otOwn(otmOf(emp, k)), mn = Math.round(+a.fin.mins), x;
      if (a.fin.x2) { split.x2 += mn; x = 2; }
      else { split[k] += mn; if (own) x = own; else { used = true; x = wbRule ? (single ? 1 : k === "wo" ? set.otWo : k === "hol" ? set.otHol : 1) : coRate; } }
      amt += hour * mn / 60 * x;
    });
    amt = Math.round(amt);
    var wb = wbRule && (F.length ? used : !otOwn(otmOf(emp, "n")));
    if (!wb) rate = otOwn(otmOf(emp, "n")) || coRate;
    return { n: L.length, done: F.length, held: held.length, wait: L.length - F.length - held.length - L.filter(function (a) { return a.fin && a.fin.co && !MS[a.from]; }).length, mins: mins, coMins: co, rate: rate, hour: Math.round(hour * 100) / 100, amt: amt, wb: wb, split: split };
  }
  /* ---------- comp off (owner 2026-12-05) ----------
     Employees on "Comp off only" (Employee master: emp.otm = "co") are not paid for extra hours. Their overtime is applied and approved as usual
     (MY ZT, HOD, then HR enters the final time, stamped a.fin.co); those hours build a balance that never expires.
     They apply for comp off separately (leave type "CO", HR approves); each day taken uses one shift's hours (half a day: half).
     leaves: that employee's applications; returns minutes { earned, used, pend, left, day } */
  function coDayMins(emp, set) { var SH = shiftOf(emp, set), sp = otSpan(SH && SH.s, SH && SH.e); return sp && sp[1] - sp[0] >= 120 ? sp[1] - sp[0] : 480; }
  function coBal(leaves, emp, set) {
    var day = coDayMins(emp, set), o = { earned: 0, used: 0, pend: 0, left: 0, day: day, nOt: 0, nCo: 0 };
    (leaves || []).forEach(function (a) {
      if (!a) return;
      if (a.kind === "ot" && a.status === "Approved" && a.fin && a.fin.co) { o.earned += Math.max(0, Math.round(+a.fin.mins || 0)); o.nOt++; }
      else if (a.kind === "leave" && a.type === "CO" && (a.status === "Approved" || a.status === "Pending")) {
        var n = (a.days != null ? +a.days : (a.half ? 0.5 : 1)) * day; if (a.status === "Approved") { o.used += n; o.nCo++; } else o.pend += n; }
    });
    o.used = Math.round(o.used); o.pend = Math.round(o.pend); o.left = o.earned - o.used; return o;
  }
  /* ---------- salary advance: paid out once, recovered from salary in equal monthly parts ----------
     a: { amt, months, status, paidOn "YYYY-MM-DD", from "YYYY-MM" (first month recovered; default the month after it is paid), skip: ["YYYY-MM"] (no recovery that month) } */
  function addMon(m, n) { var p = String(m).split("-"), d = new Date(Date.UTC(+p[0], +p[1] - 1 + n, 1)); return d.toISOString().slice(0, 7); }
  function advPlan(a) {
    if (!a || !(a.status === "Paid" || a.status === "Closed") || !(+a.amt > 0)) return [];
    var n = Math.max(1, Math.min(24, +a.months || 1)), amt = Math.round(+a.amt), inst = Math.ceil(amt / n), left = amt, out = [], skip = Array.isArray(a.skip) ? a.skip : [];
    var m = /^\d{4}-\d{2}$/.test(a.from || "") ? a.from : addMon(String(a.paidOn || "").slice(0, 7) || "2000-01", 1);
    for (var i = 0; left > 0 && i < 60; i++, m = addMon(m, 1)) { if (skip.indexOf(m) >= 0) continue; var x = Math.min(inst, left); left -= x; out.push({ m: m, amt: x, left: left }); }
    return out;
  }
  /* what is cut from this month's salary for advances, and what is still to recover after it */
  function advDue(advs, m) {
    var due = 0, left = 0, L = [];
    (advs || []).forEach(function (a) { var P = advPlan(a); if (!P.length) return; var x = P.filter(function (p) { return p.m === m; })[0];
      if (x) { due += x.amt; L.push({ no: a.no, amt: x.amt, left: x.left }); }
      var after = P.filter(function (p) { return p.m <= m; }); left += after.length ? after[after.length - 1].left : Math.round(+a.amt); });
    return { due: due, left: left, list: L };
  }
  /* salary slip for a month, from month() above.
     o: { advs: the employee's advances, pf, esic, pt: true if that deduction applies to this employee, gender, extra: [[label, amount]] earnings such as a kaizen reward } */
  /* the company's salary breakup (owner's payroll workbook): Basic 50%, HRA 20%, Duty allowance the rest */
  function split(x, set) { x = Math.round(+x || 0); var b = Math.round(x * set.basicPct / 100), h = Math.round(x * set.hraPct / 100); return [b, h, x - b - h]; }
  function slip(R, o) {
    o = o || {}; var M = R && R.money; if (!M) return null; var set = settings(R.set);
    /* the running slip of the current month is a live, till-today figure (owner 2026-12-09): days still to come are not paid yet */
    var ahead = (R.days || []).filter(function (x) { return x.st === "coming"; }).length;
    /* o.whole: the whole month as if every remaining working day is attended, for MY ZT "Opportunity to earn" (maximum earnable, owner 2026-12-09) */
    if (o.whole) ahead = 0;
    var pay = Math.round(M.full - M.lost - (ahead ? M.coming || 0 : 0)), extra = (o.extra || []).filter(function (x) { return x && +x[1] > 0; }), gross = pay + extra.reduce(function (t, x) { return t + Math.round(+x[1]); }, 0);
    /* as in the payroll workbook: leave with wages = one day's earned pay a month (hrset.lwwDays), then payout and other additions HR imports for the month (o.adj) */
    var J = o.adj || {}, nd = dim(R.month), amt = function (v) { return Math.max(0, Math.round(+v || 0)); };
        /* HR's reason for an extra addition or deduction (HR > Salary > ± Deductions, owner 2026-12-05) shows after its head: "Any Other Deduction 1 (Uniform)" */
    var why = function (l, k) { var n = String(J[k] || "").trim().replace(/[()]/g, "").slice(0, 40); return n ? l + " (" + n + ")" : l; };
    var adds = [["Leave With Wages", set.lwwDays ? Math.round(pay / nd * set.lwwDays) : 0], ["Payout", amt(J.payout)], [why("Any Other Addition 1", "na1"), amt(J.add1)], [why("Any Other Addition 2", "na2"), amt(J.add2)]].filter(function (x) { return x[1] > 0; });
    gross += adds.reduce(function (t, x) { return t + x[1]; }, 0);
    var ot = R.ot && R.ot.mins > 0 ? { mins: R.ot.mins, amt: R.ot.amt || 0 } : null; if (ot) gross += ot.amt;
    var ded = [], c = M.cut || {};
    var pfWage = Math.min(Math.round(pay * set.pfBasic / 100), set.pfCeil || Infinity);
    /* from hrset.wbFrom (Dec 2026, owner 2026-12-05) as in the payroll workbook: trainees pay no PF, ESIC or PT;
       everyone else pays PT by the slab and ESIC when the salary is within the limit, without HR ticking them. PF still follows the tick */
    var wb = wbOn(set, R.month), tr = wb && !!o.trainee;
    if (wb) { o = Object.assign({}, o, { pf: o.pf && !tr, esic: !tr, pt: !tr }); set = Object.assign({}, set, { ptOn: true }); }
    /* opted out on HR > Salary (owner 2026-12-09): no PF / no ESIC whatever the ticks or the workbook rule */
    if (o.pfOut || o.esiOut) o = Object.assign({}, o, o.pfOut ? { pf: false } : {}, o.esiOut ? { esic: false } : {});
    if (o.pf && set.pfRate) ded.push(["PF (" + set.pfRate + "% of ₹" + pfWage + ")", Math.round(pfWage * set.pfRate / 100)]);
    if (o.esic && set.esicRate && M.type === "Monthly" ? M.rate <= set.esicLimit : o.esic && set.esicRate && gross <= set.esicLimit) ded.push(["ESIC (" + set.esicRate + "%)", Math.round(gross * set.esicRate / 100)]);
    if (o.pt && set.ptOn) { var fem = /^f/i.test(o.gender || ""), pt = fem ? (gross > 25000 ? 200 : 0) : gross > 10000 ? 200 : gross > 7500 ? 175 : 0; if (pt && R.month.slice(5) === "02" && pt === 200) pt = 300; if (pt) ded.push(["Professional tax", pt]); }
    if (amt(J.can)) ded.push([why("Canteen", "ncan"), amt(J.can)]);
    var A = advDue(o.advs, R.month); if (A.due) ded.push(["Salary advance recovered", A.due]);
    if (amt(J.tds)) ded.push(["TDS", amt(J.tds)]); if (amt(J.d1)) ded.push([why("Any Other Deduction 1", "nd1"), amt(J.d1)]); if (amt(J.d2)) ded.push([why("Any Other Deduction 2", "nd2"), amt(J.d2)]);
    var dsum = ded.reduce(function (t, x) { return t + x[1]; }, 0);
    var S = R.sum, lost = [[S.absent, "Absent", c.absent], [S.half, "Half day", c.half], [S.lwp, "Unpaid leave", c.lwp], [S.lateCutDays * 2, "Late punching cut (half days)", c.late]].filter(function (x) { return x[2] > 0.5; }).map(function (x) { return [x[1] + " " + x[0], Math.round(x[2])]; });
    /* fixed cost to company a month: HR's imported figure (Fixed CTC) wins; else gross + leave with wages + employer PF (on basic up to pfErCeil), ESIC, gratuity and bonus, like the workbook's Total CTC */
    var full = Math.round(M.type === "Monthly" ? M.rate : M.full), bF = split(full, set)[0], esiOn = ded.some(function (x) { return /^ESIC/.test(x[0]); });
    var ctc = +o.ctc > 0 ? Math.round(+o.ctc) : Math.round(full + (set.lwwDays ? full / nd * set.lwwDays : 0) + (o.pf ? Math.min(bF, set.pfErCeil || Infinity) * set.pfEr / 100 : 0) + (esiOn ? full * set.esiEr / 100 : 0) + bF * set.gratPct / 100 + set.bonus);
    /* what is missing or not final on this slip (shown with an orange mark until HR enters the salary paid date) */
    var miss = [], E = o.emp || null, has = function (v) { return String(v == null ? "" : v).trim() !== "" && !/^(na|n\/a|-|0)$/i.test(String(v).trim()); };
    if (!o.final) {
      if (ded.some(function (x) { return /^PF/.test(x[0]); }) && E && !has(E.uan)) miss.push(["uan", "UAN: not in the Employee master"]);
      if (E && !has(E.pan)) miss.push(["pan", "PAN: not in the Employee master"]);
      if (ded.some(function (x) { return /^ESIC/.test(x[0]); }) && E && !has(E.esic)) miss.push(["esi", "ESI No.: not in the Employee master"]);
      if (S.notMarked) miss.push(["days", S.notMarked + " day" + (S.notMarked > 1 ? "s" : "") + " not marked: counted as paid until HR marks them"]);
      if (R.ot && R.ot.wait > 0) miss.push(["ot", "Overtime: " + R.ot.wait + " approved, HR final time not entered"]);
      if (wb && o.pstate === "off") miss.push(["payout", "Payout: not on slips yet (HR > Payout live switch is off)"]);
      else if (wb && o.pstate === "wait") miss.push(["payout", "Payout: this month not approved by the Director yet"]);
      if (o.canYes && !amt(J.can)) miss.push(["can", "Canteen: not entered for this month"]);
    }
    return { month: R.month, type: M.type, rate: M.rate, full: full, miss: miss, wb: wb, trainee: tr, base: split(full, set), earn: split(pay, set), adds: adds, ctc: ctc, ctcOwn: +o.ctc > 0, lost: lost, lostSum: Math.round(M.lost), pay: pay, extra: extra, gross: gross, ded: ded, dedSum: dsum, net: gross - dsum, advLeft: A.left, ot: ot,
      days: { inMonth: nd, ahead: ahead, payable: ahead ? Math.max(0, nd - ahead - ((S.absent || 0) + (S.lwp || 0) + (S.half || 0) / 2 + (S.lateCutDays || 0)) - (M.offRoll || 0)) : null, work: S.workDays, present: S.present + S.half / 2, half: S.half, lateCut: S.lateCutDays || 0, leave: S.leave, lwp: S.lwp, absent: S.absent, wo: S.wo, hol: S.hol, coff: R.co ? S.offShifts || 0 : 0, /* owner 2026-12-09: comp off or overtime pay as on the Employee master, never both: Coff Days only for comp-off staff */ notMarked: S.notMarked, late: S.late, lateMin: S.lateMin, otMin: S.otMin } };
  }
  /* rupees in words, for the slip: 12345 -> "Twelve thousand three hundred forty-five" */
  function words(n) {
    n = Math.round(Math.abs(+n || 0)); if (!n) return "Zero";
    var a = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"], t = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
    var two = function (x) { return x < 20 ? a[x] : t[Math.floor(x / 10)] + (x % 10 ? "-" + a[x % 10] : ""); };
    var three = function (x) { return (x >= 100 ? a[Math.floor(x / 100)] + " hundred" + (x % 100 ? " " : "") : "") + (x % 100 ? two(x % 100) : ""); };
    var out = [], cr = Math.floor(n / 1e7), lk = Math.floor(n / 1e5) % 100, th = Math.floor(n / 1000) % 100, rest = n % 1000;
    if (cr) out.push(three(cr) + " crore"); if (lk) out.push(two(lk) + " lakh"); if (th) out.push(two(th) + " thousand"); if (rest) out.push(three(rest));
    var w = out.join(" "); return w.charAt(0).toUpperCase() + w.slice(1);
  }
  /* kaizen: who still has to look at it. HOD and HR evaluate (HR alone if no HOD), then the Admin or Director decides */
  function kzWaiting(k) {
    if (!k || k.status !== "Submitted" && k.status !== "Evaluated") return [];
    var w = []; if (k.hod && !k.hodEv) w.push("HOD"); if (!k.hrEv) w.push("HR"); return w.length ? w : ["Admin / Director"];
  }
  /* printable salary slips (one per page), laid out like the company's own payslip: header with logo, employee details,
     base salary / earnings / deductions side by side, net pay in words, loan balance.
     items [{ sl: slip(), emp: { code, name, dept, desig, doj, uan, esic, pan }, plant: { name, addr } }]; o: { co, logo, date, print } */
  function slipDoc(items, o) {
    o = o || {}; var e = function (x) { return String(x == null ? "" : x).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
    var n0 = function (n) { return Math.round(+n || 0).toLocaleString("en-IN"); }, r = function (n) { return "₹ " + n0(n); };
    var MS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var dmy = function (d) { var p = String(d || "").slice(0, 10).split("-"); return p.length === 3 && p[1] > 0 ? p[2] + "-" + MS[+p[1] - 1] + "-" + p[0] : ""; };
    var dd = function (x) { x = Math.round((+x || 0) * 100) / 100; return x % 1 ? x.toFixed(x * 10 % 1 ? 2 : 1) : String(x); };
    var today = o.date || (function () { var t = new Date(Date.now() + 5.5 * 36e5); return t.toISOString().slice(0, 10); })();
    var logo = o.logo != null ? o.logo : (typeof location !== "undefined" && location.origin && location.origin !== "null" ? location.origin : "") + "/icon-192.png";
    var one = function (it) {
      var s = it.sl, em = it.emp || {}, pl = it.plant || {}, d = s.days || {}, mo = MS[+s.month.slice(5) - 1] + "-" + s.month.slice(0, 4);
      /* deductions in the company slip's fixed order; anything else goes under "Any Other Deduction 1 / 2" */
      var D = { pt: null, pf: null, esi: null, can: null, adv: null, tds: null, o1: null, o2: null }, DL = {}, other = [];
      s.ded.forEach(function (x) { var l = String(x[0]), k = /^PF\b/i.test(l) ? "pf" : /^ESI/i.test(l) ? "esi" : /^(Professional tax|PT)\b/i.test(l) ? "pt" : /advance|loan/i.test(l) ? "adv" : /canteen/i.test(l) ? "can" : /^TDS/i.test(l) ? "tds" : /other deduction 1\b/i.test(l) ? "o1" : /other deduction 2\b/i.test(l) ? "o2" : "";
        if (k) { D[k] = (D[k] || 0) + x[1]; if (/\(/.test(l) && /^(can|o1|o2)$/.test(k)) DL[k] = l; } else other.push(x); });
      other.forEach(function (x) { var k = D.o1 == null ? "o1" : "o2"; D[k] = (D[k] || 0) + x[1]; });
      var dedR = [["PT Deduction", D.pt, 1], ["PF Deduction", D.pf, 1], ["ESI Deduction", D.esi, 1], [DL.can || "Canteen", D.can, 1], ["Advance (Loan)", D.adv, 1], ["TDS (if any)", D.tds, 0],
        [DL.o1 || "Any Other Deduction 1" + (other[0] && D.o1 === other[0][1] && !/other/i.test(other[0][0]) ? " (" + other[0][0] + ")" : ""), D.o1, 0], [DL.o2 || "Any Other Deduction 2", D.o2, 0]];
      var MK = {}; (s.miss || []).forEach(function (x) { MK[x[0]] = 1; });
      var mk = function (k) { return MK[k] ? " \u26A0" : ""; };
      if (MK.can) dedR[3][0] += mk("can");
      var B = s.base || [s.full, 0, 0], W = s.earn || [s.pay, 0, 0], ad = {}, AL = {}; (s.adds || []).forEach(function (x) { var k = String(x[0]).replace(/ \(.*\)$/, ""); ad[k] = x[1]; AL[k] = x[0]; });
      var base = s.old ? [["Gross salary (old record)", s.full]] : [["Basic Salary", B[0]], ["House Rent Allowance", B[1]], ["Duty Allowance", B[2]]].concat(s.type === "Daily" ? [["(day rate ₹" + n0(s.rate) + " × " + dd(d.inMonth - (d.wo || 0) - (d.hol || 0)) + " days)", null]] : []);
      var earn = (s.old ? [["Salary paid" + (d.paid ? " (" + dd(d.paid) + " days)" : ""), s.pay]].concat(ad.Payout ? [["Payout", ad.Payout]] : []) : [["Basic Salary", W[0]], ["House Rent Allowance", W[1]], ["Duty Allowance", W[2]], ["Leave With Wages", ad["Leave With Wages"] || 0], ["Overtime" + mk("ot"), s.ot ? s.ot.amt : 0] /* owner 2026-12-09: amount only, no hours on the slip */, ["Payout" + mk("payout"), ad.Payout || 0]]
        .concat(ad["Any Other Addition 1"] ? [[AL["Any Other Addition 1"], ad["Any Other Addition 1"]]] : []).concat(ad["Any Other Addition 2"] ? [[AL["Any Other Addition 2"], ad["Any Other Addition 2"]]] : [])).concat(s.extra);
      var rows = Math.max(base.length, earn.length, dedR.length), tr = "", cell = function (x, z) { return x ? "<td>" + e(x[0]) + "</td><td class=n>" + (x[1] == null ? (z ? "0" : "") : n0(x[1])) + "</td>" : "<td></td><td></td>"; };
      for (var i = 0; i < rows; i++) tr += "<tr>" + cell(base[i]) + cell(earn[i]) + cell(dedR[i], dedR[i] && dedR[i][2]) + "</tr>";
      var lop = s.old ? null : (d.absent || 0) + (d.lwp || 0) + (d.half || 0) / 2 + (d.lateCut || 0), pay = s.old ? d.paid : d.payable != null ? d.payable : d.inMonth - lop;
      /* the company payslip's employee details, in its order */
      var gone = function (k, v) { return MK[k] && !/[a-z0-9]/i.test(String(v == null ? "" : v).replace(/^(na|n\/a)$/i, "")) ? "Missing" : v; };
      var info = [["Employee Name", em.name, "Employee Code", em.code], ["Date of Joining", dmy(em.doj), "Pay Slip Date", it.payDt ? dmy(it.payDt) : (s.reg ? "" : dmy(today) + (s.old ? "" : " (running)"))],
        ["UAN No.", gone("uan", em.uan), "PAN No.", gone("pan", em.pan)], ["ESI No.", gone("esi", em.esic), "Present Days", s.old || d.present == null ? "" : dd(d.present)], ["Days in Month", s.old ? "" : d.inMonth, "PH", s.old ? "" : d.hol],
        ["LOP", s.old ? "" : dd(lop), "Weekly Off", s.old ? "" : d.wo], ["Coff Days", s.old || !d.coff ? "" : dd(d.coff), "Payable Days", pay ? dd(pay) + (!s.old && d.ahead ? " (till today)" : "") + (!s.old && d.leave ? " (incl. " + dd(d.leave) + " leave)" : "") : ""]];
      var v = function (x) { return x === "Missing" ? '<td class="miss">\u26A0 Missing</td>' : "<td>" + e(x == null ? "" : x) + "</td>"; };
      return '<div class="slip"><div class="hd">' + (logo ? '<div class="lg"><img src="' + e(logo) + '" alt=""></div>' : "") + '<div class="co"><b>' + e(String(o.co || "").toUpperCase()) + "</b>" + (pl.addr ? "<small>" + e(pl.addr) + "</small>" : "") + (pl.name ? "<small>" + e(pl.name) + "</small>" : "") + '</div><div class="mo"><small>PAYSLIP FOR THE MONTH OF</small><b>' + e(mo) + "</b></div></div>" +
        '<div class="sec">Employee details</div><table class="info">' + info.map(function (x) { return "<tr><td>" + x[0] + "</td>" + v(x[1]) + "<td>" + x[2] + "</td>" + v(x[3]) + "</tr>"; }).join("") + "</table>" +
        (d.notMarked && !MK.days ? '<div class="warn">' + d.notMarked + " day" + (d.notMarked > 1 ? "s" : "") + " not marked yet: counted as paid until HR marks them.</div>" : "") +
        '<div class="sec">Base salary, earnings &amp; deductions</div><table class="pay"><colgroup><col style="width:21%"><col style="width:12%"><col style="width:21%"><col style="width:12%"><col style="width:22%"><col style="width:12%"></colgroup><tr class=th><td colspan=2>BASE SALARY</td><td colspan=2>EARNINGS</td><td colspan=2>DEDUCTIONS</td></tr>' + tr +
        "<tr class=tot><td>Gross Salary</td><td class=n>" + n0(s.full) + "</td><td>Gross Earnings</td><td class=n>" + n0(s.gross) + "</td><td>Total Deductions</td><td class=n>" + n0(s.dedSum) + "</td></tr></table>" +
        (s.lost && s.lost.length ? '<div class="lop">Loss of pay this month: ' + s.lost.map(function (x) { return e(x[0]) + " (" + r(x[1]) + ")"; }).join(", ") + "</div>" : "") +
        (s.miss && s.miss.length ? '<div class="mis"><b>\u26A0 Missing or not final yet</b>' + s.miss.map(function (x) { return "<div>" + e(x[1]) + "</div>"; }).join("") + "</div>" : "") +
        '<div class="net"><span>NET PAY</span><b>' + r(s.net) + '</b></div><div class="wd">Rupees ' + e(words(s.net).replace(/(^|[ -])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); })) + " Only</div>" +
        '<div class="bx"><div><span>Loan Balance</span><b>' + r(s.advLeft || 0) + "</b></div><div><span>" + (s.old ? "Gross Salary For The Month" : "Fixed Cost to Company Per Month") + "</span><b>" + r(s.old ? s.full : s.ctc || s.full) + "</b></div></div>" +
        (s.old || s.reg ? '<div class="note">From the salary register HR uploaded for this month.</div>' : "") +
        '<div class="ft">This is a computer-made payslip and needs no signature. For any question, speak to HR.</div></div>';
    };
    return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Payslip</title><style>' +
      "*{box-sizing:border-box}body{font:12.5px/1.4 system-ui,'Segoe UI',Roboto,Arial,sans-serif;color:#18222b;margin:0;padding:12px;background:#fff}" +
      ".slip{max-width:780px;margin:0 auto 18px;border:1.5px solid #1d3346;border-radius:10px;padding:0 0 14px;overflow:hidden;page-break-after:always}.slip:last-child{page-break-after:auto}" +
      ".hd{display:flex;align-items:stretch;border-bottom:3px solid #c8641e}.lg{width:96px;display:flex;align-items:center;justify-content:center;border-right:1px solid #d6dde3;padding:8px}.lg img{width:72px;height:72px;object-fit:contain}" +
      ".co{flex:1;padding:12px 16px;display:flex;flex-direction:column;justify-content:center}.co b{font:700 24px/1.1 Georgia,'Times New Roman',serif;letter-spacing:.5px;color:#1d3346}.co small{font-size:11.5px;color:#4a5864;margin-top:3px}" +
      ".mo{background:#0b6e8a;color:#fff;padding:12px 16px;text-align:right;display:flex;flex-direction:column;justify-content:center;min-width:170px}.mo small{font-size:10px;letter-spacing:1.2px;opacity:.85}.mo b{font-size:22px;margin-top:2px}" +
      ".sec{margin:14px 16px 6px;font-size:11px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:#0b6e8a;display:flex;align-items:center;gap:8px}.sec:after{content:'';flex:1;height:1px;background:#d6dde3}" +
      "table{width:calc(100% - 32px);margin:0 16px;border-collapse:collapse}td{border:1px solid #d6dde3;padding:5px 8px;vertical-align:top}.n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}" +
      ".info td{width:25%}.info td:nth-child(odd){background:#f3f6f8;color:#4a5864;font-weight:600}.info td:nth-child(even){font-weight:700}" +
      ".pay{table-layout:fixed}.pay .th td{background:#1d3346;color:#fff;font-weight:700;font-size:11px;letter-spacing:.8px}.pay .tot td{background:#e3f3ea;font-weight:800;border-top:2px solid #1d3346}" +
      ".miss{color:#b35a00!important;background:#fff4e5}.mis{margin:10px 16px 0;padding:8px 12px;border:1px solid #f0b46b;background:#fff8ee;border-radius:8px;font-size:11.5px;color:#8a4500}.mis b{display:block;margin-bottom:2px}" +
      ".lop{margin:6px 16px 0;font-size:11.5px;color:#a33a1e}.warn{margin:6px 16px 0;font-size:11.5px;color:#a35200}" +
      ".net{margin:14px 16px 0;background:#1d3346;color:#fff;border-radius:8px;display:flex;justify-content:space-between;align-items:center;padding:10px 16px}.net span{font-weight:800;letter-spacing:1px}.net b{font-size:22px}" +
      ".wd{margin:6px 16px 0;font-weight:700;font-size:12px}.bx{display:flex;gap:14px;margin:14px 16px 0}.bx div{flex:1;border:1px solid #d6dde3;border-radius:8px;padding:8px 12px;display:flex;justify-content:space-between;align-items:center;background:#f8fafb}.bx span{font-weight:700;color:#4a5864}.bx b{font-size:15px}.bx small{font-weight:400;color:#4a5864}" +
      ".note{margin:8px 16px 0;font-size:11.5px;color:#4a5864}.ft{margin:12px 16px 0;font-size:10.5px;color:#7b8b93;text-align:center}" +
      "@media(max-width:560px){body{padding:6px;font-size:11px}.lg{width:64px}.lg img{width:48px;height:48px}.co{padding:8px 10px}.co b{font-size:17px}.mo{min-width:0;padding:8px 10px}.mo b{font-size:16px}.mo small{font-size:8px}td{padding:4px 5px}table{width:calc(100% - 16px);margin:0 8px}.sec,.net,.wd,.bx,.lop,.note,.ft,.warn,.mis{margin-left:8px;margin-right:8px}.bx{flex-direction:column;gap:8px}.net b{font-size:18px}}" +
      "@media print{body{padding:0}.bar{display:none}.slip{border-radius:0}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}.bar{max-width:780px;margin:0 auto 10px;text-align:right}.bar button{font:inherit;padding:8px 14px}" +
      "</style></head><body>" + (o.print ? "" : '<div class="bar"><button onclick="print()">🖨️ Print / Save as PDF</button></div>') + items.map(one).join("") + (o.print ? "<script>print()<\/script>" : "") + "</body></html>";
  }
  // salary paid in an old month, as HR imported it ({ days, gross, pf, esic, pt, adv, other, ded, net, pout, ... }), shaped like slip() for slipDoc.
  // A salary register with the company payslip's columns (Actual Basic/HRA/Duty, Leave With Wages, OT Amount, Payout, Canteen, TDS, other
  // additions/deductions, Total P/WO/HO/LOP, Fixed CTC, Loan Balance) prints in the full company layout, payout included (owner 2026-12-06).
  // o (optional): { rate: monthly salary in force, ctc, set } to show the base breakup when the register has no Basic/HRA/Duty columns.
  function oldSlip(p, m, o) {
    if (!p || !(+p.net > 0 || +p.gross > 0)) return null; o = o || {}; var N = function (k) { return Math.round(+p[k] || 0); }, ded = [];
    var full = !!(p.eb != null || p.bb != null || +o.rate > 0 || p.lww != null || p.ot != null);
    [["PF", p.pf], ["ESIC", p.esic], ["Professional tax", p.pt], ["Canteen", p.can], ["Salary advance recovered", p.adv], ["TDS", p.tds], ["Any Other Deduction 1", (+p.d1 || 0) + (+p.other || 0)], ["Any Other Deduction 2", p.d2]].forEach(function (x) { if (+x[1] > 0) ded.push([x[0], Math.round(+x[1])]); });
    var part = ded.reduce(function (t, x) { return t + x[1]; }, 0), dedSum = p.ded != null && p.ded !== "" ? Math.round(+p.ded || 0) : part;
    if (dedSum > part) ded.push([full ? "Any Other Deduction 2" : ded.length ? "Other deductions" : "Deductions", dedSum - part]);
    var net = +p.net > 0 ? Math.round(+p.net) : Math.max(0, Math.round(+p.gross || 0) - dedSum), gross = +p.gross > 0 ? Math.round(+p.gross) : net + dedSum;
    var adds = [["Payout", N("pout")]].filter(function (x) { return x[1] > 0; });
    if (!full) return { old: true, month: m, type: "", rate: 0, full: gross, lost: [], lostSum: 0, pay: gross - N("pout"), adds: adds, extra: [], gross: gross, ded: ded, dedSum: dedSum, net: net, advLeft: N("lb"), days: { paid: +p.days || 0 } };
    var set = settings(o.set), lww = N("lww"), ot = N("ot");
    adds = [["Leave With Wages", lww], ["Payout", N("pout")], ["Any Other Addition 1", N("add1")], ["Any Other Addition 2", N("add2")]].filter(function (x) { return x[1] > 0; });
    var rest = gross - adds.reduce(function (t, x) { return t + x[1]; }, 0) - ot, earn = p.eb != null ? [N("eb"), N("eh"), N("ed")] : split(Math.max(0, rest), set);
    var fullAmt = p.bb != null ? N("bb") + N("bh") + N("bd") : Math.round(+p.rate || +o.rate || 0), base = p.bb != null ? [N("bb"), N("bh"), N("bd")] : split(fullAmt, set);
    var nd = +p.dim > 0 ? +p.dim : dim(m), wo = p.wos != null ? +p.wos : +p.wo || 0, ho = p.hos != null ? +p.hos : +p.ho || 0;
    return { reg: true, month: m, type: "", rate: fullAmt, full: fullAmt, base: base, earn: earn, adds: adds, ot: ot ? { amt: ot, mins: 0 } : null, ctc: N("fctc") || Math.round(+o.ctc || 0), lost: [], lostSum: 0, pay: earn[0] + earn[1] + earn[2], extra: [], gross: gross, ded: ded, dedSum: dedSum, net: net, advLeft: N("lb"),
      days: { inMonth: nd, present: p.pres != null ? +p.pres : null, hol: ho, wo: wo, absent: p.lop != null ? +p.lop : Math.max(0, nd - (+p.days || 0)), payable: +p.days || 0, paid: +p.days || 0 } };
  }
  var KZ_CATS = ["Safety", "Quality", "Productivity", "Cost saving", "5S / workplace", "Machine / tool", "Other"];
  var ST_LABEL = { P: "Present", HD: "Half day", A: "Absent", L: "Leave", LWP: "Unpaid leave", WO: "Weekly off", H: "Holiday", NM: "Not marked", NA: "Not on rolls", coming: "" };
  var KIND_LABEL = { leave: "Leave", short: "Short leave", gate: "Gate pass" };
  var H = { DEF: DEF, LEAVE_TYPES: LEAVE_TYPES, ST_LABEL: ST_LABEL, KIND_LABEL: KIND_LABEL, settings: settings, forEmp: forEmp, ownRules: ownRules, OWN: OWN, addMon: addMon, advPlan: advPlan, advDue: advDue, slip: slip, oldSlip: oldSlip, coBal: coBal, coDayMins: coDayMins, otRateOf: otRateOf, otKind: otKind, otmOf: otmOf, otOwn: otOwn, otCoOn: otCoOn, anyCo: anyCo, slipDoc: slipDoc, words: words, kzWaiting: kzWaiting, KZ_CATS: KZ_CATS, shiftOf: shiftOf, pkey: pkey, dur: dur, dim: dim, dow: dow, days: days, addDays: addDays, toMin: toMin, hm: hm, code: code, leaveDays: leaveDays, isOff: isOff, woOn: woOn, month: month, balance: balance, waitingOn: waitingOn, approve: approve, callDue: callDue, needCall: needCall };
  G.HRC = H;
  H.otCheck = otCheck; H.otInShift = otInShift; H.otShiftMsg = otShiftMsg; H.isOff = isOff; H.shiftPlan = shiftPlan; H.shiftOn = shiftOn; H.shiftById = shiftById; H.groupOf = groupOf; H.hasPlan = hasPlan; H.pairPunches = pairPunches; H.nightOf = nightOf; H.ampm = function (t) { var m = toMin(t); if (m == null) return ""; var h = Math.floor(m / 60), r = m % 60; return (h % 12 || 12) + ":" + pad(r) + (h < 12 ? " AM" : " PM"); }; H.otApplied = otApplied; H.otAbs = otAbs; H.otClash = otClash; H.otClashMsg = otClashMsg; H.wbOn = wbOn; H.otMonth = otMonth; H.KIND_LABEL.ot = "Overtime";
})(typeof window !== "undefined" ? window : globalThis);

(function (G) {
  /* punches from the biometric machine (the read-only "bio" record of that employee and month: { d: { "05": { in, out, p } } })
     laid under the attendance record. A day HR entered by hand or imported always wins; the machine fills the days that have nothing.
     Every day keeps the machine's punch times (bio) so HR can see them. */
  G.HRC.withBio = function (rec, bio) {
    var bd = bio && bio.d; if (!bd) return rec;
    var ad = (rec && rec.d) || {}, d = {};
    Object.keys(bd).forEach(function (k) { var b = bd[k]; if (b && b.in) d[k] = { st: "", in: b.in, out: b.out || "", src: "bio", bio: b.p || [b.in] }; });
    Object.keys(ad).forEach(function (k) { var a = ad[k]; if (!a) return; d[k] = bd[k] && bd[k].in ? Object.assign({}, a, { bio: bd[k].p || [bd[k].in] }) : a; });
    return Object.assign({}, rec || {}, { d: d });
  };
})(typeof window !== "undefined" ? window : globalThis);

(function (G) {
  "use strict";
  /* Monthly payout (owner's model, 2026-12-03), worked out the same way as each plant's Google Sheets.
     The pot: contribution = sale − COGS; salary budget = contribution × budget % (Director sets it each month, 25 to 30);
       left = budget − fixed CTC (earned salary without payout) − inflation 8 % of CTC, never below 0; CPP = 20 % of left, IPP = 40 % (the company keeps 40 %).
     Attendance points (both plants), on days short = payout days − actual days: worked extra 4, under 2 short 2, under 3 short 1, under 4 short 0.5, else 0.
       Money not earned for absence is shared back by these points.
     Plant 1 style ("p1"): 63 % of the pot goes to operators (production log) by their share of the month's production points;
       an operator marked supervisor keeps 50 % and the cut goes in equal shares to the other supervisors of their department.
       The other 37 % goes to everyone else by weightage; under the payout days they get their share × pay days ÷ payout days
       (as the November 2026 sheet: share × Total Pay Days ÷ Total Days for Payout; the older sheet's "pay days × payout days in rupees"
       paid ₹437 for 19 of 23 days), the rest is shared back by attendance points.
     Plant 2 style ("p2"): value of one weightage = CPP ÷ total weightage + IPP ÷ total weightage.
       VMC and CAM: the group's entitlement (weightage × value) is split by each person's share of the month's hours (machine or programming log),
       less 10 % of their gap to the top earner; what is left is shared back by attendance points.
       Everyone else: weightage × value × actual days ÷ payout days, plus their attendance points' share. */
  var PDEF = { pct: 25, pmin: 25, pmax: 30, infl: 8, cpp: 20, ipp: 40, dir: 63, supCut: 50, gap: 10 };
  var r = Math.round, num = function (v) { v = +v; return isFinite(v) ? v : 0; };
  function poutSet(s, plant) {
    var o = {}, k; for (k in PDEF) o[k] = PDEF[k]; if (s && typeof s === "object") for (k in PDEF) if (s[k] !== undefined && s[k] !== null && s[k] !== "" && isFinite(+s[k])) o[k] = Math.max(0, +s[k]);
    if (o.pmax < o.pmin) o.pmax = o.pmin; o.rule = s && (s.rule === "p1" || s.rule === "p2") ? s.rule : (plant || "P1") === "P1" ? "p1" : "p2";
    o.exact = !!(s && (s.exact === 1 || s.exact === true)); /* owner 2026-12-06: payout stays within the pot (sheet way, capped); exact: 1 = the sheet uncapped */ o.live = !!(s && s.live); o.est = !!(s && s.est); o.from = s && /^\d{4}-\d{2}$/.test(s.from || "") ? s.from : ""; return o;
  }
  var pslab = function (short) { return short < 0 ? 4 : short < 2 ? 2 : short < 3 ? 1 : short < 4 ? 0.5 : 0; };
  /* the pot from the month's figures { sale, cogs, pct, ctc } */
  function potOf(i, s) {
    var pct = i.pct === "" || i.pct == null ? s.pct : num(i.pct); pct = Math.min(s.pmax, Math.max(s.pmin, pct));
    var sale = num(i.sale), cogs = num(i.cogs), ctc = num(i.ctc), contrib = sale - cogs, budget = contrib * pct / 100, infl = ctc * s.infl / 100, left = Math.max(0, budget - ctc - infl);
    /* IPP as the sheet: (budget − CTC − inflation − CPP) ÷ 2, worked from the rounded CPP (same as 40 % but rounds like the sheet) */
    var cpp = r(left * s.cpp / 100), ipp = s.cpp < 100 ? r((left - cpp) * s.ipp / (100 - s.cpp)) : 0;
    /* break-even (owner 2026-12-06 "from what amount of sales actual payout starts"): the sale at which budget = CTC + inflation,
       i.e. COGS + (CTC + inflation) ÷ budget %; every ₹1 of sale above it adds budget % × (CPP % + IPP %) to the pot */
    var be = pct > 0 ? r(cogs + (ctc + infl) * 100 / pct) : 0, perL = pct * (s.cpp + s.ipp) / 100;
    return { sale: sale, cogs: cogs, ratio: sale ? cogs / sale * 100 : 0, contrib: contrib, pct: pct, budget: r(budget), ctc: ctc, infl: r(infl), left: r(left), cpp: cpp, ipp: ipp, pot: cpp + ipp, be: be, perL: perL };
  }
  var dkey = function (d) { return String(d || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); };
  /* i: { sale, cogs, pct, ctc, tw, people: [{ id, w, by: "" | "prod" | "vmc" | "cam", sup, dept, tot, act, pay, score }] }
     → { pot, val, part, rows: { id: { amt, pts, score, how } }, total } */
  function payout(i, set, plant) {
    var s = poutSet(set, plant), P = (i.people || []).map(function (p) { return { id: p.id, w: num(p.w), by: p.by || "", sup: !!p.sup, dept: dkey(p.dept), tot: num(p.tot), act: num(p.act), pay: num(p.pay), score: num(p.score) }; });
    var T = potOf(i, s); if (i.potFix) { T.cpp = r(num(i.potFix.cpp)); T.ipp = r(num(i.potFix.ipp)); T.pot = T.cpp + T.ipp; } /* potFix: a pot given as it is (back-tests) */
    var pot = T.pot, rows = {}, out = { pot: T, set: s, rows: rows, val: 0, part: 0, total: 0 };
    P.forEach(function (p) { rows[p.id] = { amt: 0, pts: 0, score: p.score, how: "" }; });
    var short = function (p) { return p.tot > 0 ? pslab(p.tot - p.act) : 0; };
    if (s.rule === "p1") {
      /* i.unnamed: points of log lines with no operator's name; they count in the total as in the sheet ("Operator" row), so that money is not paid to anyone */
      /* operators: marked Production, or anyone not marked otherwise who has production points (the sheet pays everyone in the production report) */
      var direct = r(pot * s.dir / 100), ops = P.filter(function (p) { return p.by === "prod" || (p.by === "" && p.score > 0); }), tsc = ops.reduce(function (a, p) { return a + (p.score > 0 ? p.score : 0); }, 0) + (num(i.unnamed) > 0 ? num(i.unnamed) : 0);
      var sups = {}; P.forEach(function (p) { if (p.sup) (sups[p.dept] = sups[p.dept] || []).push(p); });
      var gets = {};
      ops.forEach(function (p) { var m = p.score > 0 && tsc ? r(p.score / tsc * direct) : 0, keep = m, oth = (sups[p.dept] || []).filter(function (x) { return x.id !== p.id; });
        // an operator who is also a supervisor keeps 50 %; the cut goes in equal shares to the other supervisors of the department (none: no cut)
        if (p.sup && m && oth.length) { keep = m * (100 - s.supCut) / 100; oth.forEach(function (x) { gets[x.id] = (gets[x.id] || 0) + (m - keep) / oth.length; }); }
        rows[p.id].amt = keep; rows[p.id].how = p.score > 0 ? "production share" + (keep !== m ? ", " + s.supCut + "% to supervisors" : "") : "no production points"; });
      out.unpaid = tsc && num(i.unnamed) > 0 ? r(num(i.unnamed) / tsc * direct) : 0; out.unnamed = num(i.unnamed) > 0 ? num(i.unnamed) : 0;
      Object.keys(gets).forEach(function (id) { var q = rows[id]; q.amt += gets[id]; q.supx = r(gets[id]); q.how += (q.how ? "; " : "") + "supervision share"; });
      /* indirect staff share by weightage; a supervisor who also runs machines (production + supervisor + a weightage) gets this share too, as the sheet paid (owner 2026-12-03) */
      var ind = P.filter(function (p) { return (p.by !== "prod" || p.sup) && p.w > 0; }), tw = ind.reduce(function (a, p) { return a + p.w; }, 0), part = tw ? r((pot - direct) / tw) : 0;
      /* default (owner 2026-12-06 "should stay within the pot"): share × pay days ÷ payout days, never above the full share, and the money cut for absence
         is shared back by attendance points, so the total is the pot. s.exact: the sheet uncapped (over 100 % when pay days > payout days; (paid − shares) ÷ points) */
      var S = 0, U = 0, Y = 0, X = ind.map(function (p) { var e = p.w * part, g = !p.tot ? e : s.exact ? r(e * p.pay / p.tot) : p.pay >= p.tot ? e : e * p.pay / p.tot, y = short(p); S += e; U += g; Y += y; return [p, g, y]; });
      var z = Y ? r((s.exact ? U - S : S - U) / Y) : 0;
      X.forEach(function (x) { var q = rows[x[0].id]; q.amt += x[1] + x[2] * z; q.pts = x[2]; q.how += (q.how ? "; " : "") + "weightage" + (x[0].tot && x[0].pay < x[0].tot ? ", under payout days" : ""); });
      out.part = part; out.direct = direct; out.z = z;
    } else {
      var tw2 = num(i.tw) > 0 ? num(i.tw) : P.reduce(function (a, p) { return a + (p.w > 0 ? p.w : 0); }, 0);
      var val = tw2 ? r(T.cpp / tw2) + r(T.ipp / tw2) : 0; out.val = val; out.tw = tw2;
      /* i.hrs (owner 2026-12-06): VMC and CAM staff are first paid the regular way (weightage × days); the Director switches a group to machine hours
         in the final step, once the production and efficiency data are in. No i.hrs (back-tests): hours as before */
      var useH = function (g) { return !i.hrs || !!i.hrs[g]; };
      ["vmc", "cam"].forEach(function (g) {
        if (!useH(g)) return;
        var mem = P.filter(function (p) { return p.by === g; }), eff = mem.filter(function (p) { return p.score > 0; }); if (!eff.length) { mem.forEach(function (p) { rows[p.id].how = "no " + g.toUpperCase() + " hours"; }); return; }
        var pool = mem.reduce(function (a, p) { return a + p.w; }, 0) * val, tsc = eff.reduce(function (a, p) { return a + p.score; }, 0);
        var Pk = eff.map(function (p) { return r(p.score / tsc * pool); }), mx = Math.max.apply(null, Pk), R = Pk.map(function (v) { return v - s.gap / 100 * (mx - v); }), Z = eff.map(short);
        var sR = R.reduce(function (a, v) { return a + v; }, 0), sZ = Z.reduce(function (a, v) { return a + v; }, 0);
        var a = sZ ? r(((g === "vmc" ? pool : eff.reduce(function (t, p) { return t + p.w * val; }, 0)) - sR) / sZ) : 0;
        eff.forEach(function (p, k) { var q = rows[p.id]; q.amt = g === "vmc" ? (R[k] < 1 ? 0 : r(R[k] + Z[k] * a)) : Math.max(0, r(R[k] + Z[k] * a)); q.pts = Z[k]; q.how = g.toUpperCase() + " hours share"; });
        mem.forEach(function (p) { if (!(p.score > 0)) rows[p.id].how = "no " + g.toUpperCase() + " hours"; });
      });
      var oth = P.filter(function (p) { return !((p.by === "vmc" || p.by === "cam") && useH(p.by)) && p.w > 0; }), sF = 0, sG = 0, sY = 0;
      var O = oth.map(function (p) { var f = r(p.w * val), g = p.tot ? r(f * p.act / p.tot) : f, y = short(p); sF += f; sG += g; sY += y; return [p, g, y]; });
      var a2 = sY ? r((sF - sG) / sY) : 0;
      O.forEach(function (x) { var q = rows[x[0].id]; q.amt = r(x[1] + x[2] * a2); q.pts = x[2]; q.how = "weightage × days" + (x[0].by === "vmc" || x[0].by === "cam" ? " (" + x[0].by.toUpperCase() + " hours not used yet)" : ""); });
      out.z = a2;
    }
    Object.keys(rows).forEach(function (k) { rows[k].amt = r(rows[k].amt); out.total += rows[k].amt; });
    return out;
  }
  /* daily production log points (one line of a day sheet). Gundrill (P1): (straight × 1.2 + angular × 4) × settings factor (rejection ₹ is not cut, owner 2026-12-03),
     settings factor (the line's own Setting DOD when the sheet typed one, else by the number of settings): under 6 settings 1, under 12 2, under 18 3, under 25 4, under 30 5, else 6.
     VMC (P2): (programme + setting + 2D hours) × the machine's factor (0.85 or 1). CAM programming (P2): hours × job difficulty (1 to 4). */
  var setF = function (n) { n = num(n); return n < 6 ? 1 : n < 12 ? 2 : n < 18 ? 3 : n < 25 ? 4 : n < 30 ? 5 : 6; };
  function plogPts(kind, x, macDod) {
    x = x || {};
    if (kind === "gd") return (num(x.str) * 1.2 + num(x.ang) * 4) * (num(x.sdod) > 0 ? num(x.sdod) : setF(x.set)); // rejection ₹ is kept on the line but not cut (owner 2026-12-03)
    if (kind === "vmc") { var f = num(x.dod) || num(macDod) || 1; return (num(x.prog) + num(x.sett) + num(x.d2)) * f; }
    if (kind === "cam") return num(x.hrs) * (num(x.dod) || 1);
    return 0;
  }
  /* Plant 1 gundrill line figures, as the "Final Daily Production Report" Data sheet works them out (owner 2026-12-06): an 11-hour shift,
     running hrs = 11 − settings × 0.17 − down time, availability % = (11 − down time) ÷ 11, productivity % = running hrs × setting DOD ÷ 11,
     OEE % = weightage ÷ (weightage + rejection ₹) × availability × productivity. Rejection is shown only, never cut from the points (owner 2026-12-03, again 2026-12-06) */
  function plogKpi(x) {
    x = x || {}; var dod = num(x.sdod) > 0 ? num(x.sdod) : setF(x.set), dt = num(x.dt1) + num(x.dt2) + num(x.dt3), run = 11 - num(x.set) * 0.17 - dt;
    var av = Math.round(100 * (11 - dt) / 11), pr = Math.round(100 * run * dod / 11), w = (num(x.str) * 1.2 + num(x.ang) * 4) * dod;
    return { dod: dod, dt: dt, run: Math.round(run * 100) / 100, av: av, pr: pr, oee: w ? Math.round(100 * (w / (w + num(x.rej))) * (av * pr / 10000)) : 0, w: w };
  }
  var PLOG_DT = ["Machine Breakdown", "No Manpower", "No Material", "No Orders", "Power Shutdown", "Program issue"]; // Program issue added (owner 2026-12-13)
  var PLOG_KINDS = { gd: "Gundrill production", vmc: "VMC machine hours", cam: "CAM programming" };
  /* month score per operator from the day sheets: days [{ kind, plant, date, rows: [{ op, opn, ... }] }], who(row) → employee id or "" */
  function plogScores(days, m, plant, who, macDod) {
    var sc = {}, bad = {}, bp = {}, n = 0; /* bp: points of lines with no name or a name not on the Employee master, by kind */
    (days || []).forEach(function (d) { if (!d || String(d.date || "").slice(0, 7) !== m || (d.plant || "P1") !== (plant || "P1")) return;
      (d.rows || []).forEach(function (x) { var id = who ? who(x, d) : x.op, pt = plogPts(d.kind, x, macDod ? macDod(x.mac) : 0); n++;
        if (!id) { var k = String(x.opn || "(no name)"); bad[k] = (bad[k] || 0) + 1; bp[d.kind] = (bp[d.kind] || 0) + pt; return; }
        var o = sc[id] || (sc[id] = { gd: 0, vmc: 0, cam: 0, rows: 0 }); o[d.kind] += pt; o.rows++; }); });
    return { by: sc, bad: bad, bp: bp, rows: n };
  }
  /* MY ZT pages per employee (Employee master > MY ZT pages; Admin, Director or HR with emp.edit): emp.mypg = { key: 1 | 0 }.
     A key not set follows the default: every page on, except Payout, which stays off until it is turned on for someone
     (owner 2026-12-03: payout ERP-only until the back-tests are agreed). Home (attendance) and More always show. */
  var MYPG = [["pay", "Salary", "💰"], ["pout", "Payout", "🎯"], ["leave", "Leave and short leave", "🌴"], ["gate", "Gate pass", "🚪"], ["ot", "Overtime", "⏱️"],
    ["adv", "Advance", "💵"], ["kz", "Kaizen", "💡"], ["mnt", "Machine problems", "🛠️"], ["fb", "Feedback", "✉️"], ["rank", "Rank and score", "🏆"], ["steps", "Steps", "👟"], ["mjob", "My machine jobs", "⚙️"]];
  var MYPG_OFF = { pout: 1 };
  function myPgDef(k) { return !MYPG_OFF[k]; }
  function myPgOn(emp, k) { var v = emp && emp.mypg && typeof emp.mypg === "object" ? emp.mypg[k] : undefined; return v === 1 || v === true || v === "1" ? true : v === 0 || v === false || v === "0" ? false : myPgDef(k); }
  function myPages(emp) { var o = {}; MYPG.forEach(function (x) { o[x[0]] = myPgOn(emp, x[0]); }); return o; }
  /* set one page for an employee; a value equal to the default is dropped so the record stays small */
  function myPgSet(emp, k, on) { var m = Object.assign({}, (emp && emp.mypg) || {}); if (!!on === myPgDef(k)) delete m[k]; else m[k] = on ? 1 : 0; return Object.keys(m).length ? m : null; }
  G.HRC.MYPG = MYPG; G.HRC.myPgOn = myPgOn; G.HRC.myPages = myPages; G.HRC.myPgSet = myPgSet; G.HRC.myPgDef = myPgDef;
  G.HRC.PDEF = PDEF; G.HRC.poutSet = poutSet; G.HRC.pslab = pslab; G.HRC.potOf = potOf; G.HRC.payout = payout;
  G.HRC.setF = setF; G.HRC.plogPts = plogPts; G.HRC.plogKpi = plogKpi; G.HRC.PLOG_DT = PLOG_DT; G.HRC.plogScores = plogScores; G.HRC.PLOG_KINDS = PLOG_KINDS;
})(typeof window !== "undefined" ? window : globalThis);

(function (G) {
  /* ---------- salary slip from ERP data only (owner 2026-12-05) ----------
     trainee: Employment type "Trainee / apprentice" pays no PF, ESIC or PT (as the payroll workbook, from hrset.wbFrom).
     canteen: Employee master "Canteen" Yes = canteen amount expected every month.
     poutState: "off" HR > Payout live switch off (or before its from month), "wait" month not approved by the Director, "ok" approved.
     payDt: the date salary was paid, HR enters it per plant and month (hrset.payDt["P1|2026-12"]); after it the slip is final (no missing marks). */
  var yes = function (v) { return /^(y|yes|1|true)$/i.test(String(v == null ? "" : v).trim()); };
  var has = function (v) { v = String(v == null ? "" : v).trim(); return v !== "" && !/^(na|n\/a|nil|none|-|0)$/i.test(v); };
  function isTrainee(e) { return /trainee|apprentice/i.test(String((e && e.etype) || "")); }
  function canYes(e) { return yes(e && e.can); }
  function poutState(set, rec, m) { if (!set || !set.live || (set.from && m < set.from)) return "off"; return rec && rec.ok && rec.ok.per ? "ok" : "wait"; }
  function payDtOf(set, plant, m) { var p = set && set.payDt; var v = p && p[(plant || "P1") + "|" + m]; return /^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v : ""; }
  /* Slip readiness: one employee's gaps for the month. x = { emp, sal (salFor result or null), R (HRC.month), sl (slip), adj, pstate }
     returns [[key, level]]: "red" stops the slip (no salary), "amber" a figure or detail missing, "info" worth a look */
  var READY = [["nosal", "No salary set", "red"], ["nomark", "Days not punched or marked", "amber"], ["otwait", "Overtime approved, final time not entered", "amber"],
    ["nocan", "Canteen not entered (canteen Yes)", "amber"], ["pout", "Payout not approved this month", "amber"], ["uan", "No UAN", "amber"], ["pan", "No PAN", "amber"],
    ["bank", "No bank account or IFSC", "amber"], ["esi", "ESIC deducted, no ESI number", "amber"], ["mob", "No mobile (no MY ZT login)", "info"], ["nopf", "PF not ticked (not trainee)", "info"]];
  function slipReady(x) {
    var e = x.emp || {}, out = [], R = x.R, sl = x.sl;
    if (!x.sal && !(sl && sl.old)) out.push("nosal");
    if (R && R.sum && R.sum.notMarked) out.push("nomark");
    if (R && R.ot && R.ot.wait > 0) out.push("otwait");
    if (canYes(e) && !(x.adj && +x.adj.can > 0)) out.push("nocan");
    if (x.pstate === "wait") out.push("pout");
    if (!isTrainee(e) && !x.pfOut && !has(e.uan)) out.push("uan");
    if (!has(e.pan)) out.push("pan");
    if (!has(e.bank) || !has(e.ifsc)) out.push("bank");
    if (!x.esiOut && sl && (sl.ded || []).some(function (d) { return /^ESIC/.test(d[0]); }) && !has(e.esic)) out.push("esi");
    if (!has(e.mobile)) out.push("mob");
    if (!isTrainee(e) && !x.pfOut && x.pf === false) out.push("nopf");
    return out;
  }
  G.HRC.isTrainee = isTrainee; G.HRC.canYes = canYes; G.HRC.poutState = poutState; G.HRC.payDtOf = payDtOf; G.HRC.slipReady = slipReady; G.HRC.READY = READY;
})(typeof window !== "undefined" ? window : globalThis);
