// Freeze recorder (owner 2027-01-01: "erp getting strucked, for 3 to 5 seconds, and continuing automatically" ... "every users pc is freezing").
// Each ERP browser notes every pause over 1 second (how long, which screen, which script ran, from the browser's Long Animation Frame
// timing) and sends them here now and then. One record per login per day in coll "frz", outside /api/sync (NOSYNC in api.mjs),
// so nobody's browser carries them. The Admin / Director read the last 7 days in Users & rights > Alerts > ERP pauses.
// Pure helpers are exported for test/frz.test.mjs; frzApi() is called from netlify/functions/api.mjs.

export const FRZ_DAY_MAX = 200, FRZ_SEND_MAX = 50, FRZ_DAYS = 7;
const s = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f]+/g, " ").slice(0, n);
const n0 = (v, mx) => { const x = Math.round(+v || 0); return x < 0 ? 0 : x > mx ? mx : x; };

// one pause as the browser sent it, cut down to known fields and sizes
export function cleanFrz(x) {
  if (!x || typeof x !== "object") return null;
  const ms = n0(x.ms, 600000); if (ms < 1000) return null;
  const at = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(String(x.at || "")) ? String(x.at) : new Date().toISOString();
  const sc = (Array.isArray(x.sc) ? x.sc : []).slice(0, 5).map((y) => ({ f: s(y && y.f, 60), i: s(y && y.i, 80), ms: n0(y && y.ms, 600000), fl: n0(y && y.fl, 600000), c: n0(y && y.c, 100000000) }));
  return { at, ms, v: s(x.v, 12).replace(/[^a-z0-9]/gi, ""), tab: s(x.tab, 12).replace(/[^a-z0-9]/gi, ""), vis: x.vis === "hidden" ? "hidden" : "visible",
    st: n0(x.st, 600000), js: n0(x.js, 600000), dom: n0(x.dom, 10000000), heap: n0(x.heap, 100000), sc, app: s(x.app, 14) };
}
export const frzId = (who, day) => s(who, 60).replace(/[^A-Za-z0-9 ._-]/g, "_") + "|" + day;

export function frzApi({ q, json, body, todayIST }) {
  return async function frz(me, boss, m, req, url) {
    if (m === "POST") {
      const b = await body(req), L = (Array.isArray(b && b.items) ? b.items : []).slice(0, FRZ_SEND_MAX).map(cleanFrz).filter(Boolean);
      if (!L.length) return json({ ok: true, n: 0 });
      const day = todayIST(), id = frzId(me, day);
      const old = (await q("SELECT data FROM records WHERE coll='frz' AND id=$1 AND NOT deleted", [id]))[0];
      const items = ((old && old.data && old.data.items) || []).concat(L).slice(-FRZ_DAY_MAX);
      const ua = s(req.headers.get("user-agent"), 160);
      await q("INSERT INTO records(coll,id,data,deleted,rev,created_rev,updated_by) VALUES('frz',$1,$2,FALSE,nextval('rev_seq'),currval('rev_seq'),$3) ON CONFLICT (coll,id) DO UPDATE SET data=EXCLUDED.data,deleted=FALSE,rev=EXCLUDED.rev,updated_at=NOW(),updated_by=EXCLUDED.updated_by",
        [id, JSON.stringify({ who: s(me, 60), day, ua, items }), s(me, 60)]);
      return json({ ok: true, n: L.length });
    }
    if (!boss) return json({ error: "Only the Admin or Director can read ERP pauses" }, 403);
    const from = new Date(Date.parse(todayIST() + "T00:00:00Z") - (FRZ_DAYS - 1) * 864e5).toISOString().slice(0, 10);
    const rows = await q("SELECT data FROM records WHERE coll='frz' AND NOT deleted AND data->>'day'>=$1 ORDER BY data->>'day' DESC LIMIT 500", [from]);
    return json({ from, rows: rows.map((r) => r.data).filter(Boolean) });
  };
}
