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
     - late: coming in after shift start + grace minutes is a late mark; minutes late are counted from shift start.
     - extra working: staying past shift end by at least `otMin` minutes counts the minutes past shift end; on a weekly off
       or holiday the whole time worked (in to out) is extra. Shown only; it does not change pay yet.
     - every `lateCut` late marks cut half a day (0 = no cut).
       An approved short leave on that day excuses the late mark, for up to `shortFree` short leaves a month.
     - absent without information: absent on a working day with no leave application for it (waiting, approved or turned down).
     - a past working day with nothing marked is "not marked": neither earned nor lost until HR fills it. */
(function (G) {
  "use strict";
  var DEF = { shift: "09:00", end: "17:30", otMin: 30, hours: null, grace: 10, wo: [0], lateCut: 3, shortFree: 2, halfHrs: 0 };
  var PAID_LEAVE = { L: 1, CL: 1, SL: 1, EL: 1, PL: 1, ML: 1, CO: 1 };
  var LEAVE_TYPES = [["CL", "Casual leave"], ["SL", "Sick leave"], ["EL", "Earned / privilege leave"], ["LWP", "Leave without pay"]];
  var pad = function (n) { return String(n).padStart(2, "0"); };
  function settings(s) { var o = {}, k; for (k in DEF) o[k] = DEF[k]; if (s && typeof s === "object") for (k in s) if (s[k] !== undefined && s[k] !== null && s[k] !== "") o[k] = s[k]; o.grace = +o.grace || 0; o.lateCut = Math.max(0, +o.lateCut || 0); o.shortFree = Math.max(0, +o.shortFree || 0); if (!Array.isArray(o.wo)) o.wo = [0]; o.otMin = Math.max(0, +o.otMin || 0); if (!o.hours || typeof o.hours !== "object") o.hours = {}; return o; }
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
  function days(m) { var n = dim(m), a = []; for (var i = 1; i <= n; i++) a.push(m + "-" + pad(i)); return a; }
  function toMin(t) { var m = /^(\d{1,2})[:.](\d{2})/.exec(String(t || "").trim()); return m ? +m[1] * 60 + +m[2] : null; }
  function hm(min) { return pad(Math.floor(min / 60)) + ":" + pad(min % 60); }
  /* a code typed in a register or an import, made into one of ours ("" = not understood) */
  function code(v) {
    var s = String(v == null ? "" : v).trim().toUpperCase().replace(/\s+/g, "");
    if (!s) return "";
    var map = { P: "P", PR: "P", PRESENT: "P", "1": "P", X: "P", "✓": "P", OD: "OD", ONDUTY: "OD", HD: "HD", "½": "HD", "P/2": "HD", "0.5": "HD", HALF: "HD", HALFDAY: "HD", A: "A", AB: "A", ABSENT: "A", "0": "A",
      WO: "WO", W: "WO", OFF: "WO", WEEKLYOFF: "WO", SUN: "WO", H: "H", PH: "H", HOL: "H", HOLIDAY: "H", L: "L", LEAVE: "L", CL: "CL", SL: "SL", EL: "EL", PL: "EL", ML: "ML", CO: "CO", COFF: "CO", LWP: "LWP", LOP: "LWP", UL: "LWP" };
    return map[s] || "";
  }
  /* the leave or pass that covers this date for the employee (approved only) */
  /* minutes from in to out (out past midnight = next day); 0 if either is missing */
  function workMin(a, b) { var i = toMin(a), o = toMin(b); if (i == null || o == null) return 0; if (o < i) o += 1440; return o - i; }
  function covers(lv, d) { return lv && lv.status === "Approved" && lv.from && d >= lv.from && d <= (lv.to || lv.from); }
  /* working days a leave takes from the balance: weekly offs and holidays inside it are not counted; half day = 0.5 */
  function leaveDays(from, to, half, set, hols) {
    set = settings(set); if (!from) return 0; to = to && to >= from ? to : from;
    if (half && from === to) return isOff(from, set, hols) ? 0 : 0.5;
    var n = 0; for (var d = from; d <= to; d = addDays(d, 1)) if (!isOff(d, set, hols)) n++;
    return n;
  }
  function isHol(d, hols) { if (!hols) return false; if (typeof hols.has === "function") return hols.has(d); return Array.isArray(hols) ? hols.some(function (h) { return (h && h.date) === d || h === d; }) : !!hols[d]; }
  function isOff(d, set, hols) { return set.wo.indexOf(dow(d)) >= 0 || isHol(d, hols); }

  /* one employee, one month.
     emp: { code, doj, dol, shift }  rec: attendance record { d: { "01": { st, in, out } } } (or null)
     leaves: this employee's applications (any status; only Approved count)  hols: holiday dates  sal: { type: "Monthly"|"Daily", rate }
     upto: last date to count (today); later days are "coming" */
  function month(m, o) {
    o = o || {}; var set = settings(o.set), emp = o.emp || {}, rec = (o.rec && o.rec.d) || {}, hols = o.hols || [], upto = o.upto || "9999-12-31";
    var L = (o.leaves || []).filter(function (x) { return x && x.status === "Approved"; });
    // any leave application sent for the day (waiting, approved or turned down) means the employee told someone
    var ASK = (o.leaves || []).filter(function (x) { return x && x.kind !== "gate" && x.status !== "Cancelled" && x.from; });
    var sal = o.sal && +o.sal.rate > 0 ? { type: o.sal.type === "Daily" ? "Daily" : "Monthly", rate: +o.sal.rate } : null;
    var SH = shiftOf(emp, set), shift = toMin(SH.s), shEnd = toMin(SH.e), N = dim(m), D = days(m), out = [], shortUsed = 0, lateN = 0;
    var sum = { present: 0, half: 0, absent: 0, leave: 0, lwp: 0, late: 0, lateExcused: 0, awi: 0, lateMin: 0, otMin: 0, otDays: 0, wo: 0, hol: 0, notMarked: 0, coming: 0, workDays: 0, short: 0, gate: 0, lateCutDays: 0 };
    D.forEach(function (d) {
      var r = rec[d.slice(8)] || null, st = r ? code(r.st) || (r.in ? "P" : "") : "", off = isOff(d, set, hols), hol = isHol(d, hols);
      var x = { date: d, st: "", pres: 0, paidLv: 0, unpaid: 0, off: false, late: 0, lv: "", note: "", in: r && r.in || "", out: r && r.out || "" };
      if ((emp.doj && d < emp.doj) || (emp.dol && d > emp.dol)) { x.st = "NA"; x.note = "Not on the rolls"; out.push(x); return; }
      if (!off) sum.workDays++;
      var lv = null, sh = null, gp = null;
      L.forEach(function (a) { if (!covers(a, d)) return; if (a.kind === "short") sh = a; else if (a.kind === "gate") gp = a; else lv = a; });
      if (sh) sum.short++;
      if (gp) sum.gate++;
      if (d > upto) { x.st = "coming"; x.off = off; if (!off) sum.coming++; out.push(x); return; }
      // attendance as marked
      if (st === "P" || st === "OD") x.pres = 1;
      else if (st === "HD") x.pres = 0.5;
      else if (PAID_LEAVE[st]) { x.paidLv = 1; x.lv = st; }
      else if (st === "LWP") { x.unpaid = 1; x.lv = "LWP"; }
      // an approved leave application decides the leave part of the day
      if (lv) {
        var part = lv.half && lv.from === (lv.to || lv.from) ? 0.5 : 1, rest = Math.min(x.pres, 1 - part);
        x.lv = lv.type || "L"; x.pres = rest; if (lv.type === "LWP") { x.unpaid = part; x.paidLv = 0; } else { x.paidLv = part; x.unpaid = 0; }
      }
      if (!st && !lv) {
        if (off) { x.st = hol ? "H" : "WO"; x.off = true; if (hol) sum.hol++; else sum.wo++; out.push(x); return; }
        x.st = "NM"; sum.notMarked++; out.push(x); return;
      }
      // nothing worked and no leave on a weekly off or holiday (a register may say A there): just an off day
      if (off && !lv && !x.pres && !x.paidLv && !x.unpaid) st = hol ? "H" : "WO";
      if (st === "WO" || st === "H") { x.st = st; x.off = true; if (st === "H") sum.hol++; else sum.wo++; out.push(x); return; }
      if (off && !lv && x.pres) { x.st = "P"; x.off = true; x.note = hol ? "Worked on a holiday" : "Worked on weekly off"; if (hol) sum.hol++; else sum.wo++;
        var wm = workMin(x.in, x.out); if (wm > 0) { x.otMin = wm; sum.otMin += wm; sum.otDays++; } out.push(x); return; }
      var absent = Math.max(0, 1 - x.pres - x.paidLv - x.unpaid);
      if (st === "A" && !lv) absent = 1;
      x.abs = absent;
      // absent without information: a full day absent and no leave application for it
      if (st === "A" && !lv && !ASK.some(function (a) { return d >= a.from && d <= (a.to || a.from); })) { x.awi = 1; sum.awi++; x.note = "Absent without information"; }
      x.st = lv ? (x.unpaid ? "LWP" : "L") : st === "A" ? "A" : st === "HD" ? "HD" : x.paidLv ? "L" : x.unpaid ? "LWP" : x.pres >= 1 ? "P" : x.pres > 0 ? "HD" : "A";
      sum.present += x.pres >= 1 ? 1 : 0; sum.half += x.pres > 0 && x.pres < 1 ? 1 : 0; sum.absent += x.pres > 0 && x.pres < 1 && !x.paidLv && !x.unpaid ? 0 : absent; sum.leave += x.paidLv; sum.lwp += x.unpaid;
      // late mark
      var tin = toMin(x.in);
      if (x.pres > 0 && tin != null && shift != null && tin > shift + set.grace) {
        x.lateMin = tin - shift; sum.lateMin += x.lateMin;
        if (sh && shortUsed < set.shortFree) { shortUsed++; sum.lateExcused++; x.note = "Late, covered by short leave"; }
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
    // money
    var money = null;
    if (sal) {
      var per = sal.type === "Daily" ? sal.rate : sal.rate / N, full = sal.type === "Daily" ? sal.rate * sum.workDays : sal.rate, earned = 0, lost = 0, pend = 0, comingAmt = 0;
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
          var la = per * (x.abs || 0), lu = per * x.unpaid;
          if (x.st === "HD" || (x.pres > 0 && x.pres < 1 && !x.paidLv && !x.unpaid)) cut.half += la; else cut.absent += la;
          cut.lwp += lu; l = la + lu;
        }
        if (x.lateCut) { var lc = Math.min(e, per * x.lateCut); e -= lc; l += lc; cut.late += lc; }
        x.earn = e; x.loss = l; earned += e; lost += l;
      });
      if (sal.type === "Daily") full = earned + lost + pend + comingAmt;
      money = { type: sal.type, rate: sal.rate, perDay: per, full: full, earned: earned, lost: lost, notMarked: pend, coming: comingAmt, willGet: full - lost, cut: cut };
    }
    return { month: m, days: out, sum: sum, money: money, set: set, shift: SH };
  }
  /* leave balance for a year: opening (lvbal record) less approved leave taken in that year; pending shown apart */
  function balance(year, open, leaves, set, hols) {
    var o = {}; LEAVE_TYPES.forEach(function (t) { if (t[0] !== "LWP") o[t[0]] = { open: +(open && open[t[0]]) || 0, used: 0, pend: 0 }; });
    (leaves || []).forEach(function (a) {
      if (!a || a.kind === "short" || a.kind === "gate" || !o[a.type] || String(a.from || "").slice(0, 4) !== String(year)) return;
      var n = a.days != null ? +a.days : leaveDays(a.from, a.to, a.half, set, hols);
      if (a.status === "Approved") o[a.type].used += n; else if (a.status === "Pending") o[a.type].pend += n;
    });
    Object.keys(o).forEach(function (k) { o[k].left = o[k].open - o[k].used; });
    return o;
  }
  /* who still has to approve an application: HOD (if the employee's department has one) and HR; a gate pass needs either one */
  function waitingOn(a) {
    if (!a || a.status !== "Pending") return [];
    if (a.kind === "gate") return a.hodOk || a.hrOk ? [] : ["HOD or HR"];
    var w = []; if (a.hod && !a.hodOk) w.push("HOD"); if (!a.hrOk) w.push("HR"); return w;
  }
  function approve(a, as, by, at) {
    if (!a || a.status !== "Pending") return a;
    if (as === "HOD") a.hodOk = { by: by, at: at }; else a.hrOk = { by: by, at: at };
    if (!waitingOn(a).length) a.status = "Approved";
    a.log = (a.log || []).concat([{ st: "Approved by " + as, by: by, at: at }]);
    return a;
  }
  var ST_LABEL = { P: "Present", HD: "Half day", A: "Absent", L: "Leave", LWP: "Unpaid leave", WO: "Weekly off", H: "Holiday", NM: "Not marked", NA: "Not on rolls", coming: "" };
  var KIND_LABEL = { leave: "Leave", short: "Short leave", gate: "Gate pass" };
  var H = { DEF: DEF, LEAVE_TYPES: LEAVE_TYPES, ST_LABEL: ST_LABEL, KIND_LABEL: KIND_LABEL, settings: settings, shiftOf: shiftOf, pkey: pkey, dur: dur, dim: dim, dow: dow, days: days, addDays: addDays, toMin: toMin, hm: hm, code: code, leaveDays: leaveDays, isOff: isOff, month: month, balance: balance, waitingOn: waitingOn, approve: approve };
  G.HRC = H;
})(typeof window !== "undefined" ? window : globalThis);
