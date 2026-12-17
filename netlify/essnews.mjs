// MY ZT alerts ("like WhatsApp"): what is new for one employee since the last look, worked out from their own MY ZT data.
// No extra writes anywhere else: every check compares the employee's items now with a snapshot { key: signature } kept per channel
// ("app" = the Android app's background check, "web" = phone pop-ups from the MY ZT website). The first look on a channel only
// takes the snapshot, so turning alerts on never floods the phone with old news.

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dd = (d) => { const [y, m, x] = String(d || "").slice(0, 10).split("-"); return x ? `${+x} ${MON[+m - 1]}` : ""; };
const mon = (m) => { const [y, x] = String(m || "").split("-"); return x ? `${MON[+x - 1]} ${y}` : ""; };
const rs = (n) => "₹" + Math.round(+n || 0).toLocaleString("en-IN");
const addDays = (d, n) => { const t = new Date(d + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const cut = (s, n = 120) => { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };

// items: [{ key, sig, notify, title, body, t }]; t = MY ZT tab the alert opens (home, pay, apply, kz, mnt, more)
export function newsItems(D, today, hour = 12) {
  const I = [], add = (o) => I.push(o);
  const KL = { leave: "Leave", short: "Short leave", gate: "Gate pass" };
  for (const a of D.leaves || []) {
    if (!a || a.no == null) continue; const k = KL[a.kind] || "Leave";
    const when = a.kind === "leave" ? (a.to && a.to !== a.from ? `${dd(a.from)} to ${dd(a.to)}` : dd(a.from)) : `${dd(a.from)}${a.tFrom ? ", " + a.tFrom + (a.tTo ? "–" + a.tTo : "") : ""}`;
    const ok = a.status === "Approved", no = a.status === "Rejected";
    add({ key: "lv:" + a.no, sig: a.status, notify: ok || no, t: "apply",
      title: `${k} LV-${a.no} ${ok ? "approved ✅" : "not approved ❌"}`, body: when + (no && a.note ? ` · ${cut(a.note, 80)}` : "") });
  }
  for (const a of D.advs || []) {
    if (!a || a.no == null) continue;
    const st = a.status, msg = { Approved: ["approved ✅", "Accounts will pay it to you."], Closed: ["paid 💰", "The advance is paid. It comes back from your salary."], Rejected: ["not approved ❌", a.note ? cut(a.note, 80) : ""] }[st];
    add({ key: "adv:" + a.no, sig: st, notify: !!msg, t: "pay", title: `Advance ADV-${a.no} ${msg ? msg[0] : ""}`.trim(), body: `${rs(a.amt)}${msg && msg[1] ? " · " + msg[1] : ""}` });
  }
  // named as guarantor on another employee's advance (owner 2026-12-17): told once, when it is asked
  for (const g of D.gfor || []) {
    if (!g || g.no == null) continue;
    add({ key: "gfor:" + g.no, sig: "1", notify: true, t: "news", title: `🤝 You are guarantor for ${cut(g.name, 40)}'s advance`,
      body: `ADV-${g.no} · ${rs(g.amt)}${g.emp ? " · " + g.emp : ""}. If they leave without paying back, the company may ask you.` });
  }
  for (const k of D.kz || []) {
    if (!k || k.no == null) continue; const rw = (k.fin && +k.fin.reward) || 0;
    const ok = k.status === "Approved", no = k.status === "Rejected";
    add({ key: "kz:" + k.no, sig: k.status + "|" + rw, notify: ok || no, t: "kz",
      title: `Kaizen KZ-${k.no} ${ok ? "approved 🎉" : "not approved"}`, body: ok ? (rw ? `Reward ${rs(rw)} on your salary. ` : "") + "5 more points for your score." : cut(k.title || k.idea || "", 80) });
  }
  for (const r of D.mreqs || []) {
    if (!r || r.no == null) continue; const done = r.status === "Done" || r.status === "Closed";
    add({ key: "mr:" + r.no, sig: r.status, notify: done, t: "mnt", title: `Machine report MR-${r.no} done 🛠️`, body: cut([r.what, r.action].filter(Boolean).join(" · "), 120) });
  }
  const tmr = addDays(today, 1);
  for (const c of D.capas || []) {
    if (!c || c.no == null) continue; const due = c.dueOn || c.due || "";
    add({ key: "capa:" + c.no, sig: c.status + "|" + (c.back || ""), notify: c.status === "Allotted", t: "home",
      title: c.back ? `QC sent back your RCA for CAPA-${c.no}` : `RCA to write: CAPA-${c.no} 📋`, body: c.back ? cut(c.back, 100) : cut(c.prob, 80) + (due ? ` · needed by ${dd(due)}` : "") });
    if (c.status === "Allotted" && due && due <= tmr)
      add({ key: "capadue:" + c.no + ":" + due, sig: due < today ? "over" : due === today ? "today" : "tmr", notify: true, t: "home",
        title: due < today ? `RCA for CAPA-${c.no} is overdue ⚠️` : `RCA for CAPA-${c.no} is due ${due === today ? "today" : "tomorrow"}`, body: "Write it in MY ZT to keep your RCA points." });
  }
  for (const n of D.notices || []) {
    if (!n) continue; const id = n.id || n.at || n.title;
    add({ key: "ntc:" + id, sig: "1", notify: true, t: "news", title: `📢 ${cut(n.title || "Notice from HR", 60)}`, body: cut(n.text, 140) });
  }
  for (const p of D.paidList || []) {
    if (!p || !p.m) continue;
    add({ key: "slip:" + p.m, sig: "1", notify: true, t: "pay", title: `Salary slip for ${mon(p.m)} is ready 💰`, body: "Open MY ZT to see or download it." });
  }
  // every Friday from 10 am (India time): the expected payout of the month, once a Friday
  const p = D.pest, dow = new Date(today + "T00:00:00Z").getUTCDay();
  if (p && dow === 5 && hour >= 10 && (p.now || p.pace || p.tgt))
    add({ key: "pest:" + today, sig: "1", notify: true, t: "pout", title: `🎯 Your payout this month so far: ${rs(p.now)}`,
      body: [p.pace ? `At this pace ${rs(p.pace)}` : "", p.tgt ? `if we reach the target ${rs(p.tgt)}` : ""].filter(Boolean).join(" · ") + ". Estimate, keep it going! 💪" });
  return I;
}

// prev: last snapshot (null on the first look). Returns the new snapshot and the alerts to show, newest kinds first, at most 8.
export function newsDiff(prev, items) {
  const snap = {}; for (const i of items) snap[i.key] = i.sig;
  if (!prev || typeof prev !== "object") return { snap, out: [] };
  const out = items.filter((i) => i.notify && prev[i.key] !== i.sig).slice(0, 8).map(({ key, title, body, t }) => ({ id: key, title, body, t }));
  return { snap, out };
}
