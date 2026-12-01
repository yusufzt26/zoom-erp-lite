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
  var DEF = { shift: "09:00", end: "17:30", otMin: 30, hours: null, pfRate: 12, pfCeil: 15000, pfBasic: 50, esicRate: 0.75, esicLimit: 21000, ptOn: false, grace: 10, wo: [0], lateCut: 3, shortFree: 2, halfHrs: 0 };
  var PAID_LEAVE = { L: 1, CL: 1, SL: 1, EL: 1, PL: 1, ML: 1, CO: 1 };
  var LEAVE_TYPES = [["CL", "Casual leave"], ["SL", "Sick leave"], ["EL", "Earned / privilege leave"], ["LWP", "Leave without pay"]];
  var pad = function (n) { return String(n).padStart(2, "0"); };
  function settings(s) { var o = {}, k; for (k in DEF) o[k] = DEF[k]; if (s && typeof s === "object") for (k in s) if (s[k] !== undefined && s[k] !== null && s[k] !== "") o[k] = s[k]; o.grace = +o.grace || 0; o.lateCut = Math.max(0, +o.lateCut || 0); o.shortFree = Math.max(0, +o.shortFree || 0); if (!Array.isArray(o.wo)) o.wo = [0]; o.otMin = Math.max(0, +o.otMin || 0); ["pfRate", "pfCeil", "pfBasic", "esicRate", "esicLimit"].forEach(function (k) { o[k] = Math.max(0, +o[k] || 0); }); o.ptOn = o.ptOn === true || o.ptOn === "true"; if (!o.hours || typeof o.hours !== "object") o.hours = {}; return o; }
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
  /* weekly off days on a date: the latest change on or before that date (set.wop: [{plant, from, wo}], plant "" = all plants; a plant's own change wins on the same date), else the usual weekly off */
  function woOn(set, d, plant) {
    var best = null; (set && set.wop || []).forEach(function (x) { if (!x || !x.from || x.from > d || (x.plant && x.plant !== plant) || !Array.isArray(x.wo)) return;
      if (!best || x.from > best.from || (x.from === best.from && x.plant && !best.plant)) best = x; });
    return best ? best.wo : (set && set.wo) || [0];
  }
  function isOff(d, set, hols, plant) { return woOn(set, d, plant).indexOf(dow(d)) >= 0 || isHol(d, hols); }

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
    var sum = { present: 0, half: 0, absent: 0, leave: 0, lwp: 0, late: 0, lateExcused: 0, awi: 0, lateMin: 0, otMin: 0, otDays: 0, wo: 0, hol: 0, notMarked: 0, coming: 0, workDays: 0, short: 0, gate: 0, lateCutDays: 0, offShifts: 0 };
    D.forEach(function (d) {
      var r = rec[d.slice(8)] || null, st = r ? code(r.st) || (r.in ? "P" : "") : "", off = isOff(d, set, hols, emp.plant), hol = isHol(d, hols);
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
      // a register's 2WP / 2HP: two shifts worked on the off day (kept as sh: 2 on the day)
      if (off && !lv && x.pres) { x.st = "P"; x.off = true; x.shifts = r && +r.sh === 2 ? 2 : 1; sum.offShifts += x.shifts; x.note = (x.shifts === 2 ? "2 shifts worked on " : "Worked on ") + (hol ? "a holiday" : "weekly off"); if (hol) sum.hol++; else sum.wo++;
        var wm = workMin(x.in, x.out); if (wm > 0) { x.otMin = wm; sum.otMin += wm; sum.otDays++; } out.push(x); return; }
      var absent = Math.max(0, 1 - x.pres - x.paidLv - x.unpaid);
      if (st === "A" && !lv) absent = 1;
      x.abs = absent;
      // absent without information: a full day absent and no leave application for it
      if (st === "A" && !lv && !ASK.some(function (a) { return d >= a.from && d <= (a.to || a.from); })) { x.awi = 1; sum.awi++; x.note = "Absent without information"; }
      x.st = lv ? (x.unpaid ? "LWP" : "L") : st === "A" ? "A" : st === "HD" ? "HD" : x.paidLv ? "L" : x.unpaid ? "LWP" : x.pres >= 1 ? "P" : x.pres > 0 ? "HD" : "A";
      sum.present += x.pres >= 1 ? 1 : 0; sum.half += x.pres > 0 && x.pres < 1 ? 1 : 0; sum.absent += x.pres > 0 && x.pres < 1 && !x.paidLv && !x.unpaid ? 0 : absent; sum.leave += x.paidLv; sum.lwp += x.unpaid;
      // late mark
      var tin = toMin(x.in), lr = r && r.late, lm = 0;
      // late minutes from the in time; an old register with no in time may carry the late minutes (or just a late mark: true)
      if (tin != null && shift != null) lm = tin > shift + set.grace ? tin - shift : 0; else if (lr === true || +lr > 0) lm = lr === true ? -1 : +lr;
      if (x.pres > 0 && lm) {
        x.lateMin = Math.max(0, lm); sum.lateMin += x.lateMin;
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
  function balance(year, open, leaves, set, hols, plant) {
    var o = {}; LEAVE_TYPES.forEach(function (t) { if (t[0] !== "LWP") o[t[0]] = { open: +(open && open[t[0]]) || 0, used: 0, pend: 0 }; });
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
    var w = []; if (a.hod && !a.hodOk) w.push("HOD"); if (!a.hrOk) w.push("HR"); return w;
  }
  function approve(a, as, by, at) {
    if (!a || a.status !== "Pending") return a;
    if (as === "HOD") a.hodOk = { by: by, at: at }; else a.hrOk = { by: by, at: at };
    if (!waitingOn(a).length) a.status = "Approved";
    a.log = (a.log || []).concat([{ st: "Approved by " + as, by: by, at: at }]);
    return a;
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
  function slip(R, o) {
    o = o || {}; var M = R && R.money; if (!M) return null; var set = settings(R.set);
    var pay = Math.round(M.full - M.lost), extra = (o.extra || []).filter(function (x) { return x && +x[1] > 0; }), gross = pay + extra.reduce(function (t, x) { return t + Math.round(+x[1]); }, 0);
    var ded = [], c = M.cut || {};
    var pfWage = Math.min(Math.round(pay * set.pfBasic / 100), set.pfCeil || Infinity);
    if (o.pf && set.pfRate) ded.push(["PF (" + set.pfRate + "% of ₹" + pfWage + ")", Math.round(pfWage * set.pfRate / 100)]);
    if (o.esic && set.esicRate && M.type === "Monthly" ? M.rate <= set.esicLimit : o.esic && set.esicRate && gross <= set.esicLimit) ded.push(["ESIC (" + set.esicRate + "%)", Math.ceil(gross * set.esicRate / 100)]);
    if (o.pt && set.ptOn) { var fem = /^f/i.test(o.gender || ""), pt = fem ? (gross > 25000 ? 200 : 0) : gross > 10000 ? 200 : gross > 7500 ? 175 : 0; if (pt && R.month.slice(5) === "02" && pt === 200) pt = 300; if (pt) ded.push(["Professional tax", pt]); }
    var A = advDue(o.advs, R.month); if (A.due) ded.push(["Salary advance recovered", A.due]);
    var dsum = ded.reduce(function (t, x) { return t + x[1]; }, 0);
    var S = R.sum, lost = [[S.absent, "Absent", c.absent], [S.half, "Half day", c.half], [S.lwp, "Unpaid leave", c.lwp], [S.lateCutDays * 2, "Late punching cut (half days)", c.late]].filter(function (x) { return x[2] > 0.5; }).map(function (x) { return [x[1] + " " + x[0], Math.round(x[2])]; });
    return { month: R.month, type: M.type, rate: M.rate, full: Math.round(M.full), lost: lost, lostSum: Math.round(M.lost), pay: pay, extra: extra, gross: gross, ded: ded, dedSum: dsum, net: gross - dsum, advLeft: A.left,
      days: { inMonth: dim(R.month), work: S.workDays, present: S.present + S.half / 2, leave: S.leave, lwp: S.lwp, absent: S.absent, wo: S.wo, hol: S.hol, notMarked: S.notMarked, late: S.late, lateMin: S.lateMin, otMin: S.otMin } };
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
  /* printable salary slips (one per page): items [{ sl: slip(), emp: { code, name, dept, desig, doj, uan, esic }, plant: { name, addr } }] */
  function slipDoc(items, o) {
    o = o || {}; var e = function (x) { return String(x == null ? "" : x).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
    var r = function (n) { return "₹ " + Math.round(+n || 0).toLocaleString("en-IN"); }, MN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    var dmy = function (d) { var p = String(d || "").split("-"); return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : ""; };
    var one = function (it) {
      var s = it.sl, em = it.emp || {}, pl = it.plant || {}, mo = MN[+s.month.slice(5) - 1] + " " + s.month.slice(0, 4), d = s.days;
      var earn = [[s.old ? "Salary paid for the month" + (s.days.paid ? " (" + s.days.paid + " days paid)" : "") : "Salary for the month (" + (s.type === "Daily" ? r(s.rate) + " a day" : r(s.rate) + " a month") + ")", s.full]].concat(s.lost.map(function (x) { return ["Less: " + x[0], -x[1]]; })).concat(s.extra);
      var rows = Math.max(earn.length, s.ded.length, 1), tr = "";
      for (var i = 0; i < rows; i++) { var a = earn[i], b = s.ded[i]; tr += "<tr><td>" + (a ? e(a[0]) : "") + "</td><td class=n>" + (a ? (a[1] < 0 ? "− " + r(-a[1]) : r(a[1])) : "") + "</td><td>" + (b ? e(b[0]) : "") + "</td><td class=n>" + (b ? r(b[1]) : "") + "</td></tr>"; }
      return '<div class="slip"><div class="hd"><div><b class="co">' + e(o.co || "") + "</b><br>" + e(pl.name || "") + (pl.addr ? "<br><small>" + e(pl.addr) + "</small>" : "") + '</div><div class="t">SALARY SLIP<br><b>' + e(mo) + "</b></div></div>" +
        '<table class="info"><tr><td>Employee</td><td><b>' + e(em.name) + "</b> (" + e(em.code) + ")</td><td>Department</td><td>" + e(em.dept || "") + "</td></tr><tr><td>Designation</td><td>" + e(em.desig || "") + "</td><td>Date of joining</td><td>" + e(dmy(em.doj)) + "</td></tr>" +
        (em.uan || em.esic ? "<tr><td>PF UAN</td><td>" + e(em.uan || "") + "</td><td>ESIC No.</td><td>" + e(em.esic || "") + "</td></tr>" : "") + "</table>" +
        (s.old ? '<div class="note">From the old salary records entered by HR.</div>' : '<table class="days"><tr><th>Days in month</th><th>Working days</th><th>Present</th><th>Paid leave</th><th>Unpaid leave</th><th>Absent</th><th>Weekly off + holidays</th><th>Late marks</th></tr><tr><td>' + d.inMonth + "</td><td>" + d.work + "</td><td>" + d.present + "</td><td>" + d.leave + "</td><td>" + d.lwp + "</td><td>" + d.absent + "</td><td>" + (d.wo + d.hol) + "</td><td>" + d.late + "</td></tr></table>" +
        (d.notMarked ? '<div class="warn">' + d.notMarked + " day" + (d.notMarked > 1 ? "s" : "") + " not marked yet: paid until HR marks them.</div>" : "")) +
        '<table class="pay"><tr><th>Earnings</th><th class=n>Amount</th><th>Deductions</th><th class=n>Amount</th></tr>' + tr +
        "<tr class=tot><td>Gross earnings</td><td class=n>" + r(s.gross) + "</td><td>Total deductions</td><td class=n>" + r(s.dedSum) + "</td></tr></table>" +
        '<div class="net">Net pay: <b>' + r(s.net) + "</b><br><small>Rupees " + e(words(s.net)) + " only</small></div>" +
        (s.advLeft > 0 ? '<div class="note">Salary advance still to recover after this month: ' + r(s.advLeft) + "</div>" : "") +
        '<div class="ft">This is a computer-made slip from the ERP and needs no signature. Questions: HR.</div></div>';
    };
    return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Salary slip</title><style>body{font:13px/1.45 system-ui,"Segoe UI",sans-serif;color:#111;margin:0;padding:10px;background:#fff}.slip{max-width:760px;margin:0 auto 18px;border:1px solid #333;padding:14px;page-break-after:always}.slip:last-child{page-break-after:auto}.hd{display:flex;justify-content:space-between;gap:10px;border-bottom:2px solid #1d3346;padding-bottom:8px;margin-bottom:8px}.co{font-size:18px;color:#1d3346}.t{text-align:right;font-size:12px;letter-spacing:1px}.t b{font-size:16px;letter-spacing:0}table{width:100%;border-collapse:collapse;margin:6px 0}td,th{border:1px solid #bbb;padding:4px 6px;text-align:left;vertical-align:top}th{background:#eef2f5;font-size:12px}.info td:nth-child(odd){color:#555;width:18%}.days td,.days th{text-align:center;font-size:12px}.n{text-align:right;white-space:nowrap}.tot td{font-weight:700;background:#f6f8fa}.net{font-size:16px;border:2px solid #1d3346;padding:8px;margin-top:8px;text-align:center}.net b{font-size:20px}.warn{color:#a35200;font-size:12px}.note{font-size:12px;color:#444;margin-top:6px}.ft{font-size:11px;color:#777;margin-top:10px}@media print{body{padding:0}.slip{border:1px solid #333}.bar{display:none}}.bar{max-width:760px;margin:0 auto 10px;text-align:right}.bar button{font:inherit;padding:8px 14px}</style></head><body>' +
      (o.print ? "" : '<div class="bar"><button onclick="print()">🖨️ Print / Save as PDF</button></div>') + items.map(one).join("") + (o.print ? "<script>print()<\/script>" : "") + "</body></html>";
  }
  // salary paid in an old month, as HR imported it ({ days, gross, pf, esic, pt, adv, other, ded, net }), shaped like slip() for slipDoc
  function oldSlip(p, m) {
    if (!p || !(+p.net > 0 || +p.gross > 0)) return null; var ded = [];
    [["PF", p.pf], ["ESIC", p.esic], ["Professional tax", p.pt], ["Salary advance recovered", p.adv], ["Other deductions", p.other]].forEach(function (x) { if (+x[1] > 0) ded.push([x[0], Math.round(+x[1])]); });
    var part = ded.reduce(function (t, x) { return t + x[1]; }, 0), dedSum = p.ded != null && p.ded !== "" ? Math.round(+p.ded || 0) : part;
    if (dedSum > part) ded.push([ded.length ? "Other deductions" : "Deductions", dedSum - part]);
    var net = +p.net > 0 ? Math.round(+p.net) : Math.max(0, Math.round(+p.gross || 0) - dedSum), gross = +p.gross > 0 ? Math.round(+p.gross) : net + dedSum;
    return { old: true, month: m, type: "", rate: 0, full: gross, lost: [], lostSum: 0, pay: gross, extra: [], gross: gross, ded: ded, dedSum: dedSum, net: net, advLeft: 0, days: { paid: +p.days || 0 } };
  }
  var KZ_CATS = ["Safety", "Quality", "Productivity", "Cost saving", "5S / workplace", "Machine / tool", "Other"];
  var ST_LABEL = { P: "Present", HD: "Half day", A: "Absent", L: "Leave", LWP: "Unpaid leave", WO: "Weekly off", H: "Holiday", NM: "Not marked", NA: "Not on rolls", coming: "" };
  var KIND_LABEL = { leave: "Leave", short: "Short leave", gate: "Gate pass" };
  var H = { DEF: DEF, LEAVE_TYPES: LEAVE_TYPES, ST_LABEL: ST_LABEL, KIND_LABEL: KIND_LABEL, settings: settings, addMon: addMon, advPlan: advPlan, advDue: advDue, slip: slip, oldSlip: oldSlip, slipDoc: slipDoc, words: words, kzWaiting: kzWaiting, KZ_CATS: KZ_CATS, shiftOf: shiftOf, pkey: pkey, dur: dur, dim: dim, dow: dow, days: days, addDays: addDays, toMin: toMin, hm: hm, code: code, leaveDays: leaveDays, isOff: isOff, woOn: woOn, month: month, balance: balance, waitingOn: waitingOn, approve: approve };
  G.HRC = H;
})(typeof window !== "undefined" ? window : globalThis);
