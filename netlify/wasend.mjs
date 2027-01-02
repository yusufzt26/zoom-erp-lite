// WhatsApp, database side: people who agreed, sending through Meta's Cloud API, the log, replies and delivery updates (webhook),
// and customer messages prepared from a saved sales order / tax invoice that wait for the owner's yes. Rules: netlify/whatsapp.mjs.
// Nothing is sent while WhatsApp is switched off (WHATSAPP_ON and the keys on Netlify). A failed send is logged and shown, never tried again by itself.
import { TEMPLATES, waCfg, waMissing, waReady, normPhone, sendWhy, templateBody, textBody, graphUrl, fillText, sigOk, parseHook, isStop, isTalkAccounts,
  statusAfter, draftFor, custKey, invNos, billKey, TOPICS } from "./whatsapp.mjs";

const J = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const STOP_REPLY = "You will not get any more WhatsApp messages from Zoom Technologies. To hear from us again, please tell your contact at Zoom Technologies.";
export const PERSON_COLS = "id,phone,name,kind,ref,topics,agreed_on,agreed_how,chan,stopped_at,last_in,added_by,added_at,updated_at";

export function waService(q, opt = {}) {
  const now = opt.now || (() => Date.now());
  const env = opt.env || process.env;

  async function person(to) {
    const s = String(to ?? "").trim(); if (!s) return null;
    if (/^\d{1,9}$/.test(s)) { const r = await q(`SELECT ${PERSON_COLS} FROM wa_people WHERE id=$1`, [+s]); if (r[0]) return r[0]; }
    const ph = normPhone(s); if (ph) { const r = await q(`SELECT ${PERSON_COLS} FROM wa_people WHERE phone=$1`, [ph]); return r[0] || null; }
    const r = await q(`SELECT ${PERSON_COLS} FROM wa_people WHERE lower(name)=lower($1) OR lower(coalesce(ref,''))=lower($1) ORDER BY id`, [s]);
    return r.length === 1 ? r[0] : r.length > 1 ? { many: r } : null;
  }
  const iso = () => new Date(now()).toISOString();
  const recent = (phone) => q("SELECT tpl,text,status,at FROM wa_log WHERE phone=$1 AND at > $2::timestamptz - interval '26 hours' ORDER BY at DESC LIMIT 200", [phone, iso()]);

  // payment reminders: every invoice in it must still be unpaid in the Tally copy (accounts PC), read again just before sending
  async function stillDue(nos) {
    const want = invNos(nos).map(billKey).filter(Boolean); if (!want.length) return "Name the invoice in the reminder";
    const rows = await q("SELECT data->>'bill' AS bill, (data->>'due')::numeric AS due FROM records WHERE coll='tally' AND NOT deleted AND data->>'t'='b' AND data->>'kind'='cust'");
    const due = new Map(); for (const r of rows) { const k = billKey(r.bill); due.set(k, (due.get(k) || 0) + (+r.due || 0)); }
    const paid = want.filter((k) => !(due.get(k) > 0.5));
    return paid.length ? `Not sent: ${invNos(nos).filter((x) => paid.includes(billKey(x))).join(", ")} is paid or not in the Tally copy` : "";
  }

  async function meta(body) {
    const c = waCfg(env);
    const r = await fetch(graphUrl(c), { method: "POST", headers: { authorization: "Bearer " + c.token, "content-type": "application/json" }, body: JSON.stringify(body) });
    let j = {}; try { j = await r.json(); } catch {}
    if (!r.ok || !(j.messages && j.messages[0] && j.messages[0].id)) { const e = j.error || {}; throw new Error([e.code, e.message || "HTTP " + r.status, e.error_data && e.error_data.details].filter(Boolean).join(" · ").slice(0, 300)); }
    return String(j.messages[0].id);
  }

  // one message to one person. msg: { tpl, vals } (an approved format) or { text } (only within 24 h of their last message)
  // logId: a prepared draft in wa_log that this send completes. Returns { sent, id, why, to }
  async function send(to, msg, by, logId = null, ref = {}) {
    if (!waReady(env)) return { sent: false, why: "WhatsApp is switched off. Still to be set on Netlify: " + waMissing(env).join(", ") };
    const p = typeof to === "object" && to && to.phone ? to : await person(to);
    if (p && p.many) return { sent: false, why: "More than one person matches: " + p.many.map((x) => `${x.name} (id ${x.id})`).join(", ") + ". Use the id." };
    const ms = now(); const why = sendWhy(p, msg, ms, p ? await recent(p.phone) : []);
    if (why) return { sent: false, why, to: p ? p.name : String(to) };
    if (msg.tpl && TEMPLATES[msg.tpl].pay) { const w = await stillDue(msg.vals[TEMPLATES[msg.tpl].inv]); if (w) return { sent: false, why: w, to: p.name }; }
    const text = msg.tpl ? fillText(msg.tpl, msg.vals) : String(msg.text).trim();
    const body = msg.tpl ? templateBody(p.phone, msg.tpl, msg.vals) : textBody(p.phone, text);
    let id = null, err = "";
    try { id = await meta(body); } catch (e) { err = (e && e.message) || "failed"; }
    const st = id ? "sent" : "failed", args = [id, p.phone, p.id, msg.tpl || "", JSON.stringify(msg.vals || null), text, String(by || "").slice(0, 80), st, err || null, iso()];
    if (logId) await q("UPDATE wa_log SET msg_id=$1,phone=$2,person_id=$3,tpl=$4,vals=$5,text=$6,by_name=$7,status=$8,error=$9,at=$10,status_at=$10 WHERE id=$11", [...args, logId]);
    else await q("INSERT INTO wa_log(msg_id,phone,person_id,tpl,vals,text,by_name,status,error,at,status_at,ref_coll,ref_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10,$11,$12)", [...args, ref.coll || null, ref.id || null]);
    return id ? { sent: true, id, to: p.name } : { sent: false, why: "Meta refused it: " + err + ". Not tried again.", to: p.name };
  }

  // a department: one copy to each person of it who is in the WhatsApp list; the rest are reported with the reason.
  // members: [{ name, code, mobile }] from the users and employee master. vals[0] is replaced by each person's own name.
  async function team(members, msg, by) {
    const all = await q(`SELECT ${PERSON_COLS} FROM wa_people WHERE kind='staff'`);
    const byRef = new Map(), byPh = new Map(); for (const p of all) { if (p.ref) byRef.set(String(p.ref).toLowerCase(), p); byPh.set(p.phone, p); byRef.set(String(p.name).toLowerCase(), byRef.get(String(p.name).toLowerCase()) || p); }
    const out = [], seen = new Set();
    for (const m of members) {
      const p = byPh.get(normPhone(m.mobile)) || byRef.get(String(m.code || "").toLowerCase()) || byRef.get(String(m.name || "").toLowerCase());
      if (!p) { out.push({ name: m.name, sent: false, why: "Not in the WhatsApp list (no agreement recorded)" }); continue; }
      if (seen.has(p.id)) continue; seen.add(p.id);
      if (p.chan === "tg") { out.push({ name: p.name, sent: false, why: "Set to Telegram only" }); continue; }
      const one = msg.tpl ? { tpl: msg.tpl, vals: [p.name, ...msg.vals.slice(1)] } : msg;
      const r = await send(p, one, by); out.push({ name: p.name, sent: r.sent, why: r.why || "" });
    }
    return { sent: out.filter((x) => x.sent).length, left_out: out.filter((x) => !x.sent).length, results: out };
  }

  // ---------- Meta's webhook: /api/whatsapp/hook ----------
  // GET = Meta's first check; POST = messages and delivery updates, signed with the app secret. onAccounts(person, text) raises the ERP alert.
  async function hook(req, onAccounts) {
    const c = waCfg(env), url = new URL(req.url);
    if (req.method === "GET") {
      if (c.verify && url.searchParams.get("hub.mode") === "subscribe" && url.searchParams.get("hub.verify_token") === c.verify) return new Response(url.searchParams.get("hub.challenge") || "", { status: 200, headers: { "content-type": "text/plain" } });
      return new Response("Forbidden", { status: 403 });
    }
    const raw = await req.text();
    if (!sigOk(raw, req.headers.get("x-hub-signature-256") || "", c.secret)) return J({ ok: false }, 401);
    let b; try { b = JSON.parse(raw); } catch { return J({ ok: true }); }
    const { msgs, statuses } = parseHook(b);
    for (const m of msgs) {
      const ph = normPhone(m.from) || m.from;
      const ins = await q("INSERT INTO wa_inbox(msg_id,phone,name,text,button,ctx,at) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (msg_id) DO NOTHING RETURNING id", [m.id, ph, m.name, m.text, m.button, m.ctx, m.at]);
      if (!ins[0]) continue; // Meta sent it again: saved once
      const p = (await q(`UPDATE wa_people SET last_in=GREATEST(coalesce(last_in,'epoch'),$2::timestamptz) WHERE phone=$1 RETURNING ${PERSON_COLS}`, [ph, m.at]))[0];
      const said = m.button || m.text;
      if (p && isStop(said) && !p.stopped_at) {
        await q("UPDATE wa_people SET stopped_at=$2,updated_at=NOW() WHERE id=$1", [p.id, iso()]);
        // one confirmation (they just wrote, so free text is allowed), then nothing more
        if (waReady(env)) { let id = null, err = ""; try { id = await meta(textBody(ph, STOP_REPLY)); } catch (e) { err = e.message; }
          await q("INSERT INTO wa_log(msg_id,phone,person_id,tpl,text,by_name,status,error,at,status_at) VALUES($1,$2,$3,'',$4,'STOP reply',$5,$6,$7,$7)", [id, ph, p.id, STOP_REPLY, id ? "sent" : "failed", err || null, iso()]); }
      } else if (isTalkAccounts(said) && onAccounts) await onAccounts(p, m).catch((e) => console.error("wa accounts", e && e.message));
    }
    for (const s of statuses) {
      const r = (await q("SELECT status FROM wa_log WHERE msg_id=$1", [s.id]))[0]; if (!r) continue;
      const st = statusAfter(r.status, s.status);
      if (st !== r.status || s.error) await q("UPDATE wa_log SET status=$2,status_at=$3,error=coalesce($4,error) WHERE msg_id=$1", [s.id, st, s.at, s.error || null]);
    }
    return J({ ok: true });
  }

  // ---------- customer messages prepared from a new sales order / tax invoice (sent only after the owner's yes) ----------
  async function prepare(coll, id, data, by) {
    if (!data || !data.cust) return 0;
    const k = custKey(data.cust); if (!k) return 0;
    const P = (await q(`SELECT ${PERSON_COLS} FROM wa_people WHERE kind='customer' AND stopped_at IS NULL AND agreed_on IS NOT NULL`)).filter((p) => custKey(p.ref) === k);
    let n = 0;
    for (const p of P) {
      const d = draftFor(coll, data, p); if (!d) continue;
      if (TEMPLATES[d.tpl].topics.some((t) => !(p.topics || []).includes(t))) continue;
      const dup = await q("SELECT 1 FROM wa_log WHERE ref_coll=$1 AND ref_id=$2 AND phone=$3 AND tpl=$4 LIMIT 1", [coll, String(id), p.phone, d.tpl]); if (dup[0]) continue;
      await q("INSERT INTO wa_log(phone,person_id,tpl,vals,text,by_name,status,ref_coll,ref_id,at) VALUES($1,$2,$3,$4,$5,$6,'draft',$7,$8,$9)", [p.phone, p.id, d.tpl, JSON.stringify(d.vals), fillText(d.tpl, d.vals), String(by || "").slice(0, 80), coll, String(id), iso()]);
      n++;
    }
    return n;
  }
  // the owner's yes on a prepared message: values filled again from the record as it is now; a dispatch message waits until the material has left
  async function approve(logId, by) {
    const d = (await q("SELECT * FROM wa_log WHERE id=$1 AND status='draft'", [+logId || 0]))[0]; if (!d) return { sent: false, why: "This prepared message is not waiting any more" };
    const p = (await q(`SELECT ${PERSON_COLS} FROM wa_people WHERE id=$1`, [d.person_id]))[0]; if (!p) return { sent: false, why: "The person was removed from the WhatsApp list" };
    let vals = d.vals;
    if (d.ref_coll) {
      const r = (await q("SELECT data FROM records WHERE coll=$1 AND id=$2 AND NOT deleted", [d.ref_coll, d.ref_id]))[0];
      if (!r) return { sent: false, why: "The sales order or invoice was deleted" };
      const f = draftFor(d.ref_coll, r.data, p); if (!f) return { sent: false, why: "The sales order or invoice was cancelled" };
      if (f.wait) return { sent: false, why: "The material has not left yet: add the vehicle, e-way bill or sales challan on the invoice first" };
      vals = f.vals;
    }
    return send(p, { tpl: d.tpl, vals }, by, d.id);
  }
  const drop = (logId, by) => q("UPDATE wa_log SET status='dropped',by_name=$2,status_at=NOW() WHERE id=$1 AND status='draft' RETURNING id", [+logId || 0, String(by || "").slice(0, 80)]);

  return { person, send, team, hook, prepare, approve, drop, stillDue };
}

// a wa_people row from the Admin's form; throws the reason in plain words
export function personIn(b) {
  const phone = normPhone(b.phone); if (!phone) throw new Error("Type a 10-digit Indian mobile number");
  const name = String(b.name || "").trim().slice(0, 80); if (!name) throw new Error("Type the person's name");
  const kind = b.kind === "customer" ? "customer" : "staff";
  const topics = [...new Set((Array.isArray(b.topics) ? b.topics : []).map(String).filter((k) => TOPICS[k] && (kind === "staff" ? k === "work" : k !== "work")))];
  const agreed_on = /^\d{4}-\d{2}-\d{2}$/.test(String(b.agreed_on || "")) ? String(b.agreed_on) : null;
  if (agreed_on && !topics.length) throw new Error("Tick what they agreed to");
  if (kind === "customer" && !String(b.ref || "").trim()) throw new Error("Pick the customer this person is from");
  return { phone, name, kind, ref: String(b.ref || "").trim().slice(0, 120), topics, agreed_on, agreed_how: agreed_on ? String(b.agreed_how || "").trim().slice(0, 200) || "Not said" : null,
    chan: ["wa", "tg", "both"].includes(b.chan) ? b.chan : "wa" };
}
