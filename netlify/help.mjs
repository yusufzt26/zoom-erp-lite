// Help (ERP and MY ZT): the answers themselves live in public/help.js and are searched in the browser.
// The server only keeps two small lists, both outside /api/sync (NOSYNC in api.mjs), so nobody's browser carries them:
//   helpq   questions people searched for and did not find ("Couldn't find it?"), for the Admin to read
//   helpadd answers the Admin adds later, in the same shape as public/help.js, searched together with the built-in ones
// Pure helpers are exported for test/help.test.mjs; helpApi() is called from netlify/functions/api.mjs and netlify/ess.mjs.

export const Q_MAX = 200, OPEN_MAX = 500, ANS_MAX = 300;
const s = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
export const qKey = (t) => s(t, Q_MAX).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// a question typed by a user: 3 to 200 characters, and which app / screen it came from
export function cleanQ(b, who, app) {
  const text = s(b && b.q, Q_MAX); if (text.replace(/[^a-z0-9]/gi, "").length < 3) return { error: "Type a few words about what you were looking for" };
  return { q: text, key: qKey(text), app: app === "my" ? "my" : "erp", view: s(b && b.view, 20).replace(/[^a-z]/g, ""), who: s(who, 80) };
}

// an answer the Admin adds: title, words to find it, steps; optionally a screen to open
const SEL_RE = /^[#.\[\]=a-zA-Z0-9_-]{0,60}$/;
export function cleanAns(b) {
  const t = s(b && b.t, 160); const steps = (Array.isArray(b && b.s) ? b.s : String((b && b.s) || "").split(/\n+/)).map((x) => s(String(x).replace(/^\s*\d+[.)]\s*/, ""), 400)).filter(Boolean).slice(0, 12);
  if (t.length < 4) return { error: "Write the question (title) of the answer" };
  if (!steps.length) return { error: "Write at least one step" };
  const app = ["erp", "my", "both"].includes(b.app) ? b.app : "erp";
  const g = Array.isArray(b.go) ? b.go : null;
  const go = g && /^[a-z]{2,10}$/.test(String(g[0] || "")) ? [String(g[0]), SEL_RE.test(String(g[1] || "")) ? String(g[1] || "") : "", s(g[2], 40) || "Open this screen"] : null;
  const id = /^a[0-9a-z]{4,20}$/.test(String(b.id || "")) ? String(b.id) : "";
  return { a: { id, app, sec: s(b.sec, 40) || "Added by Admin", t, k: s(b.k, 300), s: steps, next: s(b.next, 400), ...(go ? { go } : {}), added: true } };
}

export function helpApi({ q, HIST, json, body }) {
  const ins = (coll, id, data, by) => q(HIST("INSERT INTO records(coll,id,data,deleted,rev,created_rev,updated_by) VALUES($1,$2,$3,FALSE,nextval('rev_seq'),currval('rev_seq'),$4) ON CONFLICT (coll,id) DO UPDATE SET data=EXCLUDED.data,deleted=FALSE,rev=EXCLUDED.rev,updated_at=NOW(),updated_by=EXCLUDED.updated_by"), [coll, id, JSON.stringify(data), by]);
  const del = (coll, id, by) => q(HIST("UPDATE records SET data=NULL,deleted=TRUE,rev=nextval('rev_seq'),updated_at=NOW(),updated_by=$3 WHERE coll=$1 AND id=$2 AND NOT deleted"), [coll, id, by]);
  const rid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const answers = async (app) => (await q("SELECT id,data FROM records WHERE coll='helpadd' AND NOT deleted ORDER BY created_rev LIMIT $1", [ANS_MAX])).map((r) => ({ ...r.data, id: r.id })).filter((a) => !app || a.app === app || a.app === "both");

  // log a question nobody's answer matched; the same open question asked again only counts up
  async function ask(b, who, app) {
    const c = cleanQ(b, who, app); if (c.error) return json({ error: c.error }, 400);
    const now = new Date().toISOString();
    const same = await q("SELECT id,data FROM records WHERE coll='helpq' AND NOT deleted AND data->>'key'=$1 AND data->>'status'='open' LIMIT 1", [c.key]);
    if (same[0]) {
      const d = same[0].data; const by = Array.isArray(d.by) ? d.by : []; if (!by.includes(c.who) && by.length < 20) by.push(c.who);
      await ins("helpq", same[0].id, { ...d, n: (+d.n || 1) + 1, by, last: now }, c.who); return json({ ok: true });
    }
    const n = await q("SELECT count(*)::int AS n FROM records WHERE coll='helpq' AND NOT deleted AND data->>'status'='open'");
    if (n[0].n >= OPEN_MAX) return json({ ok: true }); // the list is full: the Admin has plenty to read already
    await ins("helpq", rid("q"), { q: c.q, key: c.key, app: c.app, view: c.view, by: [c.who], n: 1, at: now, last: now, status: "open" }, c.who);
    return json({ ok: true });
  }

  // ERP: GET answers added by the Admin (and, for the Admin, the questions); POST ask / answer / close / delete
  async function erp(me, admin, m, req) {
    if (m === "GET") {
      const out = { add: await answers() };
      if (admin) out.qs = (await q("SELECT id,data FROM records WHERE coll='helpq' AND NOT deleted ORDER BY (data->>'last') DESC LIMIT 300")).map((r) => ({ ...r.data, id: r.id }));
      return json(out);
    }
    const b = (await body(req)) || {}; const act = String(b.action || "ask");
    if (act === "ask") return ask(b, me, "erp");
    if (!admin) return json({ error: "Only the Admin can change help answers" }, 403);
    if (act === "answer") {
      const c = cleanAns(b.answer || {}); if (c.error) return json({ error: c.error }, 400);
      const id = c.a.id || rid("a"); const a = { ...c.a, id, by: me, at: new Date().toISOString() };
      await ins("helpadd", id, a, me);
      for (const qid of (Array.isArray(b.close) ? b.close : []).slice(0, 20)) {
        const r = await q("SELECT data FROM records WHERE coll='helpq' AND id=$1 AND NOT deleted", [String(qid)]);
        if (r[0]) await ins("helpq", String(qid), { ...r[0].data, status: "answered", ans: id, doneBy: me, doneAt: a.at }, me);
      }
      return json({ ok: true, answer: a });
    }
    if (act === "close" || act === "reopen") {
      const r = await q("SELECT data FROM records WHERE coll='helpq' AND id=$1 AND NOT deleted", [String(b.id || "")]); if (!r[0]) return json({ error: "Not found" }, 404);
      await ins("helpq", String(b.id), { ...r[0].data, status: act === "close" ? "done" : "open", doneBy: me, doneAt: new Date().toISOString() }, me); return json({ ok: true });
    }
    if (act === "delq") { await del("helpq", String(b.id || ""), me); return json({ ok: true }); }
    if (act === "delans") { await del("helpadd", String(b.id || ""), me); return json({ ok: true }); }
    return json({ error: "Bad request" }, 400);
  }

  // MY ZT: GET the added answers meant for the phone app; POST a question nobody's answer matched
  async function emp(e, m, req) {
    if (m === "GET") return json({ add: await answers("my") });
    return ask((await body(req)) || {}, "MY ZT: " + (e.name || "") + (e.code ? " (" + e.code + ")" : ""), "my");
  }
  return { erp, emp };
}
