// Tally sync (read-only copy of Tally on the accounts PC).
// The sync program sends what Tally shows now; this turns it into records of the "tally" collection
// and works out which records changed, so only real changes are written (and kept in record_history).
import { createHash } from "node:crypto";

const S = (v, n = 200) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const N = (v) => { const x = Number(v); return isFinite(x) ? Math.round(x * 100) / 100 : 0; };
const D = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? String(v) : "");
const h = (...a) => createHash("sha1").update(a.join("\u0001")).digest("hex").slice(0, 24);

// same JSON for the same content, whatever the key order (Postgres jsonb reorders keys)
export function stable(v) {
  if (Array.isArray(v)) return "[" + v.map(stable).join(",") + "]";
  if (v && typeof v === "object") return "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + stable(v[k])).join(",") + "}";
  return JSON.stringify(v ?? null);
}

export const LIMITS = { companies: 10, bills: 30000, ledgers: 20000, vch: 30000, pur: 120, groups: 3000, acc: 20000 };

// payload from the sync program -> { status, recs: Map(id -> data), okCos: Set(company), purCos: Set(company whose purchases were read), accCos: Set(company whose final accounts were read) }
// Final accounts (sync program 1.2, about once an hour): "g" groups, "a" every ledger's balance (debit positive: op/cl this year, pop/pcl last year), "x" the period and closing stock.
// Purchases ("p" records) are monthly totals of Tally purchase vouchers ("pur") and debit notes ("dn"); amt with GST, net before GST.
export function tallyRecords(b, keyLabel, now = new Date()) {
  const cos = Array.isArray(b && b.companies) ? b.companies.slice(0, LIMITS.companies) : [];
  const recs = new Map(); const okCos = new Set(); const purCos = new Set(); const accCos = new Set(); const sum = [];
  for (const c of cos) {
    const co = S(c && c.name); if (!co) continue;
    const ok = !!c.ok; const st = { name: co, ok, error: ok ? "" : S(c.error, 300) || "Could not read this company", bills: 0, ledgers: 0, vch: 0, pur: 0, purOk: false, purErr: "", accOk: false, accErr: "", acc: 0, cust: 0, sup: 0, flip: !!c.flip };
    if (ok) {
      okCos.add(co);
      for (const x of (Array.isArray(c.ledgers) ? c.ledgers : []).slice(0, LIMITS.ledgers)) {
        const name = S(x && x.n); const kind = x && (x.k === "cust" || x.k === "sup") ? x.k : ""; if (!name || !kind) continue;
        const id = "l:" + h(co, name);
        recs.set(id, { id, t: "l", co, name, kind, group: S(x.g, 120), gstin: S(x.gst, 20).toUpperCase(), due: N(x.due), bw: !!x.bw });
        st.ledgers++;
      }
      const bills = new Map();
      for (const x of (Array.isArray(c.bills) ? c.bills : []).slice(0, LIMITS.bills)) {
        const ledger = S(x && x.l); const kind = x && (x.k === "cust" || x.k === "sup") ? x.k : ""; if (!ledger || !kind) continue;
        const bill = S(x.ref, 120), date = D(x.d);
        const id = "b:" + h(co, kind, ledger, bill, date);
        const o = bills.get(id);
        if (o) { o.due = N(o.due + N(x.due)); continue; } // same bill twice in Tally's list: add them up
        bills.set(id, { id, t: "b", co, kind, ledger, bill, date, dueOn: D(x.dueOn), due: N(x.due) });
      }
      for (const [id, o] of bills) { recs.set(id, o); st.bills++; st[o.kind] = N(st[o.kind] + o.due); }
      for (const x of (Array.isArray(c.vch) ? c.vch : []).slice(0, LIMITS.vch)) {
        const g = S(x && x.g, 120), type = x && (x.t === "rcpt" || x.t === "pay") ? x.t : ""; if (!type) continue;
        const date = D(x.d), no = S(x.no, 60), ledger = S(x.l);
        const id = "v:" + h(co, g || [type, date, no, ledger].join("|"));
        recs.set(id, { id, t: "v", co, type, vtype: S(x.vt, 60), date, no, ledger, amt: N(x.amt), narr: S(x.nar, 200) });
        st.vch++;
      }
      if (c.purOk && Array.isArray(c.pur)) {
        purCos.add(co); st.purOk = true;
        for (const x of c.pur.slice(0, LIMITS.pur)) {
          const m = /^\d{4}-\d{2}$/.test(String(x && x.m || "")) ? x.m : "", type = x && (x.t === "pur" || x.t === "dn") ? x.t : ""; if (!m || !type) continue;
          const id = "p:" + h(co, type, m);
          recs.set(id, { id, t: "p", co, type, m, amt: N(x.amt), net: N(x.net), n: Math.max(0, Math.round(+x.n || 0)) });
          if (type === "pur") st.pur = N(st.pur + N(x.amt));
        }
      } else st.purErr = S(c.purErr, 300);
      const a = c.acc && typeof c.acc === "object" ? c.acc : null;
      if (a && Array.isArray(a.ledgers) && Array.isArray(a.groups)) {
        accCos.add(co); st.accOk = true;
        for (const x of a.groups.slice(0, LIMITS.groups)) {
          const name = S(x && x.n); if (!name) continue;
          const id = "g:" + h(co, name);
          recs.set(id, { id, t: "g", co, name, parent: S(x.p), res: S(x.r, 60), rev: !!x.rev, gp: !!x.gp, dr: !!x.dr });
        }
        for (const x of a.ledgers.slice(0, LIMITS.acc)) {
          const name = S(x && x.n); if (!name) continue;
          const id = "a:" + h(co, name);
          recs.set(id, { id, t: "a", co, name, group: S(x.g), op: N(x.op), cl: N(x.cl), pop: N(x.pop), pcl: N(x.pcl) });
          st.acc++;
        }
        const k = a.stock && typeof a.stock === "object" ? a.stock : {};
        const id = "x:" + h(co);
        recs.set(id, { id, t: "x", co, fyFrom: D(a.fyFrom), asOn: D(a.asOn), prevFrom: D(a.prevFrom), prevTo: D(a.prevTo),
          stock: { items: Math.max(0, Math.round(+k.items || 0)), cl: N(k.cl), pcl: N(k.pcl), ppcl: N(k.ppcl) }, stockErr: S(a.stockErr, 300) });
      } else st.accErr = S(c.accErr, 300);
    }
    sum.push(st);
  }
  const status = { id: "status", t: "s", at: now.toISOString(), agentAt: S(b && b.at, 40), pc: S(b && b.pc, 80), user: S(b && b.user, 80), v: S(b && b.v, 20), key: S(keyLabel, 80),
    from: D(b && b.from), purFrom: D(b && b.purFrom), tally: S(b && b.tally, 120), error: S(b && b.error, 300), companies: sum };
  return { status, recs, okCos, purCos, accCos };
}

// existing rows [{id,data}] + new records -> rows to write and ids to delete.
// Records of a company that could not be read this time are left as they were; so are its purchase totals when
// its purchases were not read (an older sync program, or Tally refused that part), and its final-accounts figures
// between the hourly reads.
const ACC_T = new Set(["g", "a", "x"]);
export function tallyDiff(existing, recs, okCos, purCos = new Set(), accCos = new Set()) {
  const have = new Map(existing.map((r) => [r.id, r.data]));
  const write = []; const del = [];
  for (const [id, d] of recs) { const o = have.get(id); if (!o || stable(o) !== stable(d)) write.push({ id, data: d }); }
  for (const [id, d] of have) {
    if (id === "status" || recs.has(id)) continue;
    if (d && okCos.has(d.co) && (d.t !== "p" || purCos.has(d.co)) && (!ACC_T.has(d.t) || accCos.has(d.co))) del.push(id);
  }
  return { write, del };
}

// Party ledgers (sync program 1.3, about once an hour): every voucher line of each customer / supplier ledger from 1 April
// of last financial year, sent in parts to /api/tally/ledgers. Kept in the "tallyled" collection, which is NOT sent to
// every browser (NOSYNC): Accounts > Party ledger asks for one party at a time (/api/tally/ledger).
// Row per party: { id, co, name, kind, from, to, op, cl, n, e: [[date, no, vtype, dr, by, narr], ...] } (debit positive).
// Row per company "ls:<co>": { t: "ls", co, from, to, at, parties, entries, off } (what was read and when).
export const LED_LIMITS = { parties: 5000, entries: 200000, perParty: 50000 };
export function ledgerRows(b, now = new Date()) {
  const co = S(b && b.co); if (!co) return null;
  const from = D(b.from), to = D(b.to);
  const rows = new Map(); let entries = 0;
  for (const p of (Array.isArray(b.parties) ? b.parties : []).slice(0, LED_LIMITS.parties)) {
    const name = S(p && p.n); const kind = p && (p.k === "cust" || p.k === "sup") ? p.k : ""; if (!name || !kind) continue;
    const e = [];
    for (const x of (Array.isArray(p.e) ? p.e : []).slice(0, LED_LIMITS.perParty)) {
      const d = D(x && x.d), dr = N(x && x.dr); if (!d || !dr) continue;
      e.push([d, S(x.no, 60), S(x.vt, 60), dr, S(x.by, 120), S(x.nar, 120)]);
    }
    e.sort((a, c) => (a[0] < c[0] ? -1 : a[0] > c[0] ? 1 : 0));
    entries += e.length; if (entries > LED_LIMITS.entries) break;
    const id = "e:" + h(co, name);
    rows.set(id, { id, co, name, kind, from, to, op: N(p.op), cl: N(p.cl), n: e.length, e });
  }
  const keep = b.last && Array.isArray(b.keep) ? new Set(b.keep.map((n) => "e:" + h(co, S(n)))) : null;
  const st = { id: "ls:" + h(co), t: "ls", co, from, to, at: now.toISOString(), off: Math.max(0, Math.round(+b.off || 0)), parties: keep ? keep.size : 0 };
  return { co, rows, keep, st };
}

// one party's ledger between two dates (dates inside what Tally sent): opening, rows with running balance, closing.
// op is the balance on `from` of the data (debit positive); entries before the asked start are added into the opening.
export function ledgerView(row, from, to) {
  const f = D(from) || row.from, t = D(to) || row.to;
  let open = N(row.op); const rows = [];
  for (const [d, no, vt, dr, by, nar] of row.e || []) {
    if (d < f) { open = N(open + dr); continue; }
    if (t && d > t) continue;
    rows.push({ d, no, vt, dr, by, nar });
  }
  let bal = open; for (const r of rows) { bal = N(bal + r.dr); r.bal = bal; }
  const tot = (row.e || []).reduce((a, x) => N(a + x[3]), N(row.op));
  return { name: row.name, kind: row.kind, co: row.co, dataFrom: row.from, dataTo: row.to, from: f < row.from ? row.from : f, to: t, open, rows, close: bal,
    dr: N(rows.reduce((a, r) => a + (r.dr > 0 ? r.dr : 0), 0)), cr: N(rows.reduce((a, r) => a + (r.dr < 0 ? -r.dr : 0), 0)),
    tallyClose: N(row.cl), adds: Math.abs(tot - N(row.cl)) < 1 };
}
