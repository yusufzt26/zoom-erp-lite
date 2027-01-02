// Zoom PO Desk API: login, shared data sync and user logins.
import { getDatabase } from "@netlify/database";
import { scryptSync, randomBytes, randomInt, timingSafeEqual, createHash } from "node:crypto";
import nodemailer from "nodemailer";
import Anthropic from "@anthropic-ai/sdk";
import { gstCall, gstStatus } from "../gst/gsp.mjs";
import "../../public/hr-calc.js"; // HRC.otClash: the same overtime twice (sets globalThis.HRC)
const HRC = globalThis.HRC;
import { allotPartyCodes } from "../codes.mjs";
import { planMerge } from "../plan-merge.mjs";
import { tallyRecords, tallyDiff, ledgerRows, ledgerView, stable } from "../tally.mjs";
import { gsRecords, gsDiff, gsScript, GS_MAX } from "../gsheet.mjs";
import { ALERTS, eligible, wants, alertsFor, linkCode, maskToken, tokenOk, tg, userHas, telegramOn, drTimeAlerts } from "../telegram.mjs";
import { tgService } from "../tgsend.mjs";
import { waService, personIn, PERSON_COLS } from "../wasend.mjs";
import { waOn, waMissing, waReady, waCfg, TEMPLATES as WA_TPL, TOPICS as WA_TOPICS, HOW as WA_HOW, customerHours as waHours, windowOpen as waWin } from "../whatsapp.mjs";
import { pushService } from "../pushsend.mjs";
import { subOk, deviceName, pushPayload } from "../push.mjs";
import { guessService, smtpCandidates, savesSent, sealer, cleanSend, fromLine, smtpWhy, EMAIL_RE, SERVICE_LIST } from "../mail.mjs";
import { promises as dns } from "node:dns";
import { mastersCache } from "../mcache.mjs";
import { markWrite, wakeState, appQuiet } from "../wake.mjs";
import { bioApi, bioKeyApi } from "../bio.mjs";
import { pcaApi } from "../pcact.mjs";
import { helpApi } from "../help.mjs";
import { REMIND_COLLS, remindAlerts, remindCheck } from "../remind.mjs";
import { doOwner } from "../claude-do.mjs";
import { frzApi } from "../frz.mjs";
import { essApi, saleHit, hrHas, hrHasIn, acctIn, todayIST, imgOk, MRIMG_RE, mrImgId, FBIMG_RE, isShopPc } from "../ess.mjs";

const COLLS = new Set(["reqs", "saved", "grns", "pays", "rgps", "slips", "deletedPOs", "suppliers", "rates", "bins", "masters", "costing", "items", "customers", "deals", "fups", "sorders", "dchallans", "invoices", "jobs", "dnotes", "cnotes", "obills", "bank", "jwins", "tallymap", "tallyout", "cash", "emps", "macs", "mreqs", "pms", "capa", "att", "leaves", "lvbal", "hols", "hrset", "sal", "adv", "kz", "kzimg", "fb", "ntc", "pcr", "pout", "plog", "plans", "plset", "stask", "wkd", "opj", "drev", "cdraft"]);
// salary rates: sent to and saved by HR / Admin / Director only (sal.view / sal.edit), never to everyone's browser
// collections only some people may read or change (by right, in the record's plant). adv: the employee's HOD also sees it and may approve it.
// kzimg: kaizen photos are never sent in /api/sync (too big); the page fetches each one from /api/kzimg.
// mrimg: maintenance request photos, the same way (/api/mrimg); written only through /api/mrimg and the phone app, never through sync.
const PRIVATE = { sal: { view: "sal.view", edit: "sal.edit", msg: "Only HR or the Admin can change salaries" }, adv: { view: "adv.view", edit: "adv.edit", hod: true, msg: "Only HR, the Admin or the employee's HOD can change a salary advance" }, fb: { view: "fb.view", edit: "fb.edit", msg: "Only HR, the Director or the Admin can see feedback" },
  // payout: only the Admin and the Director see and change it (owner 2026-12-30 "HIDE PAYOUT MODEL FOR HR AND KEEP THE VIEW ONLY FOR ADMINS";
  // HR of the plant viewed it 2026-12-03..30). HR (sal.view / sal.edit) gets a cut-down copy for payslips only: poutLite.
  pout: { view: "pout.none", edit: "pout.none", dir: true, msg: "Only the Admin or the Director can change or approve the payout" } };
// what HR's browser gets of a payout record, so payslips carry the approved payout: the live switch and its first month ("set-<plant>"),
// and each approved month's final amount per person ("<plant>-<month>" ok.per {eid:{a}}). No rules, figures, pot, weightage, estimate or ± reasons.
export function estLite(r) { const d = r.data || {}, m = String(d.m || (/(\d{4}-\d{2})$/.exec(String(r.id || "")) || [])[1] || ""); return { plant: d.plant || (/^est-(P\d+)/.exec(String(r.id || "")) || [])[1] || "P1", m, hit: saleHit({ ...d, m }, m) }; }
export function poutLite(r) {
  const id = String(r.id || ""), d = r.data; if (!d || r.deleted) return null;
  let m = /^set-(.+)$/.exec(id); if (m) return { plant: d.plant || m[1], live: !!d.live, ...(d.from ? { from: d.from } : {}) };
  m = /^(.+)-(\d{4}-\d{2})$/.exec(id); if (!m || /^est-/.test(id)) return null;
  const o = { plant: d.plant || m[1] }; if (d.ok && d.ok.per && typeof d.ok.per === "object") { const per = {};
    for (const [k, v] of Object.entries(d.ok.per)) per[k] = { a: Math.max(0, Math.round(+(v && v.a) || 0)) }; o.ok = { per }; }
  return o;
}
// HR records (employees, cash book, attendance, leave, salary, advances, kaizen, feedback, notices, holidays): only the Admin may delete them
// Daily production log: entry is a user right per log (gundrill / VMC / CAM) and per plant (owner 2026-12-03: "we can assign it to any user", "diffrent for both plant").
// Older rights (production create/edit, salary edit) still allow it. Someone still on their job's default rights (no rights ticked) is not checked here, as before.
const PLOG_R = { gd: "plgd", vmc: "plvmc", cam: "plcam" };
export function plogWriteOK(u, rec, id) {
  if (!u) return false; if (u.role === "Admin") return true;
  const explicit = (Array.isArray(u.rights) && u.rights.includes("v2")) || (u.prights && typeof u.prights === "object" && Object.values(u.prights).some(Array.isArray));
  if (!explicit) return true;
  const parts = String(id || "").split("|"), k = (rec && rec.kind) || parts[0], pl = (rec && rec.plant) || parts[1] || "P1", r = PLOG_R[k];
  return [r && r + ".create", r && r + ".edit", "prod.create", "prod.edit", "sal.edit"].filter(Boolean).some((x) => hrHasIn(u, x, pl));
}
// payout settings (record "set-<plant>": the live switch, the month it starts, the MY ZT estimate, the rule figures, fixed expenses): only the Director or the Admin
// may change them. HR of both plants only views them (owner 2026-12-27: "PAYOUT DETAILS SHOULD BE ONLY VIEW FOR BOTH PLANT HR, EVEN IN THE RULES PAGE";
// until then HR of the plant could, owner 2026-12-05). Month figures and approvals were always Director / Admin.
export function poutSetOK(u, c) {
  if (!u || !c || c.deleted) return false; const m = /^set-(.+)$/.exec(String(c.id || "")); if (!m) return false;
  if (c.data && c.data.plant && c.data.plant !== m[1]) return false;
  return u.role === "Admin" || u.role === "Director";
}
// employee payout details (weightage, worked out by, supervisor, CAM sheet, MY ZT Payout page): only the Admin or the Director change them
// (owner 2026-12-29). For anyone else the saved employee keeps the stored values (none on a new employee); the rest of the save goes through.
export const EMP_POUT = ["pw", "pby", "psup", "pcam"];
export function empPoutKeep(old, neu) {
  if (!neu || typeof neu !== "object") return neu; const o = old && typeof old === "object" ? old : {}, n = { ...neu };
  for (const k of EMP_POUT) { if (o[k] === undefined) delete n[k]; else n[k] = o[k]; }
  const op = o.mypg && typeof o.mypg === "object" ? o.mypg.pout : undefined, m = n.mypg && typeof n.mypg === "object" ? { ...n.mypg } : null;
  if (op === undefined) { if (m) delete m.pout; } else if (m) m.pout = op;
  if (m) { if (Object.keys(m).length) n.mypg = m; else delete n.mypg; } else if (op !== undefined) n.mypg = { pout: op };
  return n;
}
const PLOG_MSG = "You do not have the right to enter this production log in this plant";
const HR_NODEL = new Set(["cash", "emps", "att", "leaves", "lvbal", "hols", "hrset", "sal", "adv", "kz", "fb", "ntc", "pcr", "pout"]);
// cash book: Open until settled; a closed entry may be changed or reopened by the Admin only (owner 2026-12-10)
export const cashIsOpen = (d) => !!d && d.st === "Open";
const canonJSON = (v) => Array.isArray(v) ? "[" + v.map(canonJSON).join(",") + "]" : v && typeof v === "object" ? "{" + Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => JSON.stringify(k) + ":" + canonJSON(v[k])).join(",") + "}" : JSON.stringify(v ?? null);
export const sameJSON = (a, b) => canonJSON(a) === canonJSON(b);
const CASH_LOCK_MSG = "This cash entry is closed. Only the Admin can change or reopen it";
// overtime (leaves kind "ot", owner 2026-12-27): only HR (lv.edit in its plant), the Admin or the Director may correct its date, times, reason or final time,
// or delete it (status "Deleted", kept with who/when/why); nobody may once that month's salary slips are released (hrset.payDt["P1|YYYY-MM"])
const OT_FIX = ["from", "to", "tFrom", "tTo", "mins", "reason", "fin", "eid"];
const OT_FIX_MSG = "Only HR or the Admin can correct or delete an overtime";
const OT_PAID_MSG = "Salary for that month is already paid (slips released): this overtime can no longer be changed";
export const otPaid = (set, plant, m) => { const v = set && set.payDt && set.payDt[(plant || "P1") + "|" + m]; return /^\d{4}-\d{2}-\d{2}$/.test(v || ""); };
/* why this overtime save is refused, or "" (o = stored record or null, n = the record sent, u = the user's profile, boss = Admin or Director) */
export function otRefuse(o, n, set, u, boss, hasIn) {
  if (!n || !(n.kind === "ot" || (o && o.kind === "ot"))) return "";
  const ch = !o || OT_FIX.some((k) => !sameJSON(o[k] ?? null, n[k] ?? null)) || (n.status === "Deleted" && o.status !== "Deleted") || (o.status === "Deleted" && n.status !== "Deleted");
  if (!ch) return "";
  const pl = (o && o.plant) || n.plant || "P1";
  if ([o && o.from, n.from].filter(Boolean).some((d) => otPaid(set, pl, String(d).slice(0, 7)))) return OT_PAID_MSG;
  if (o && !boss && !hasIn(u, "lv.edit", pl)) return OT_FIX_MSG;
  return "";
}
// the same overtime entered twice (owner 2026-12-29: LV-339 / LV-340 both paid): a new overtime, or one whose date / time / person changes or that
// becomes pending / approved again, is refused when it overlaps another pending or approved overtime of the same employee (HRC.otClash).
// Another time on the same day is allowed. Rows of the same save count too; the day before and after are read for night overtime.
const OT_KEYS = ["eid", "from", "tFrom", "tTo"];
export function otDupList(L, ex) {
  return L.filter((c) => { const n = c.data, o = ex.get(String(c.id)); if (!n || n.kind !== "ot" || !(n.status === "Pending" || n.status === "Approved")) return false;
    return !o || o.kind !== "ot" || !(o.status === "Pending" || o.status === "Approved") || OT_KEYS.some((k) => !sameJSON(o[k] ?? null, n[k] ?? null)); });
}
export function otDupWhy(c, others) { const x = HRC.otClash({ ...c.data, no: c.data.no ?? c.id }, others); return x ? HRC.otClashMsg(x, c.data.name) : ""; }
async function otDupCheck(L, ex, lock) {
  const T = otDupList(L, ex).filter((c) => !lock.has(String(c.id))); if (!T.length) return;
  const ds = T.map((c) => String(c.data.from || "")).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort(); if (!ds.length) return;
  const ids = new Set(L.map((c) => String(c.id))), eids = [...new Set(T.map((c) => String(c.data.eid || "")))];
  const db = (await q("SELECT id,data FROM records WHERE coll='leaves' AND NOT deleted AND data->>'kind'='ot' AND data->>'status' IN ('Pending','Approved') AND data->>'eid'=ANY($1) AND data->>'from'>=$2 AND data->>'from'<=$3",
    [eids, HRC.addDays(ds[0], -1), HRC.addDays(ds[ds.length - 1], 1)])).filter((x) => !ids.has(String(x.id))).map((x) => x.data);
  const batch = L.map((c) => c.data);
  for (const c of T) { const why = otDupWhy(c, db.concat(batch.filter((d) => d !== c.data))); if (why) lock.set(String(c.id), why); }
}
// machine parameter files (Maintenance > Machines > ⚙ Parameters) may also be a PDF or an Excel / CSV file, up to about 3 MB, kept in mrimg like breakdown photos
const pdfOk = (v) => typeof v === "string" && /^data:(application\/pdf|application\/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet|application\/vnd\.ms-excel(\.sheet\.macroEnabled\.12)?|text\/csv);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length <= 4100000;
// bump to make every browser reload all data once instead of using its copy on the device
const SYNC_VER = "1";
const NOSYNC = ["kzimg", "mrimg", "fbimg", "steps", "essnews", "helpq", "helpadd", "tallyled", "frz"]; // tallyled: Tally party ledgers (every entry), read one party at a time by Accounts > Party ledger (/api/tally/ledger); helpq / helpadd: Help questions and Admin-added answers (/api/help); steps: an employee's own walking steps, read only by their MY ZT app; essnews: MY ZT alert snapshots
const SESSION_DAYS = 30;
let db;
const pool = () => (db = db || getDatabase(process.env.ZPO_DB_URL ? { connectionString: process.env.ZPO_DB_URL } : {})).pool;
const q = async (text, params = []) => (await pool().query(text, params)).rows;
// every write to records also goes into record_history, so the data can be put back to any earlier date and time
const HIST = (sql) => `WITH w AS (${sql} RETURNING coll,id,data,deleted,rev,created_rev,updated_by), h AS (INSERT INTO record_history(coll,id,data,deleted,rev,changed_by) SELECT coll,id,data,deleted,rev,updated_by FROM w) SELECT coll,id,rev,created_rev FROM w`;
// a plan saved from base rev c.base while the server already holds a later rev: merged with what changed since (netlify/plan-merge.mjs).
// The write only goes in if the server row is still the one merged with (rev check); else it merges again with the newer one (4th try writes).
// Answer: merged = the page must take `data` (it holds what others changed too). c.data becomes the saved data (the alerts read it).
async function planSave(c, id, me) {
  for (let i = 0; i < 4; i++) {
    const cur = (await q("SELECT rev,data FROM records WHERE coll='plans' AND id=$1 AND NOT deleted", [id]))[0];
    let data = c.data, merged = false;
    if (cur && Number(cur.rev) !== Number(c.base)) {
      const b = (await q("SELECT data FROM record_history WHERE coll='plans' AND id=$1 AND rev=$2 AND NOT deleted", [id, Number(c.base)]))[0];
      if (b && b.data) { data = planMerge(b.data, cur.data, c.data); merged = JSON.stringify(data) !== JSON.stringify(c.data); }
    }
    const r = cur
      ? await q(HIST("UPDATE records SET data=$3,deleted=FALSE,rev=nextval('rev_seq'),updated_at=NOW(),updated_by=$4 WHERE coll='plans' AND id=$1 AND (rev=$2 OR $5) AND NOT deleted"), [id, cur.rev, JSON.stringify(data), me, i === 3])
      : await q(HIST(`INSERT INTO records(coll,id,data,deleted,rev,created_rev,updated_by) VALUES('plans',$1,$2,FALSE,nextval('rev_seq'),currval('rev_seq'),$3)
          ON CONFLICT (coll,id) DO UPDATE SET data=EXCLUDED.data,deleted=FALSE,rev=EXCLUDED.rev,updated_at=NOW(),updated_by=EXCLUDED.updated_by WHERE records.deleted`), [id, JSON.stringify(data), me]);
    if (r[0]) { c.data = data; return { coll: "plans", id, rev: Number(r[0].rev), created_rev: Number(r[0].created_rev), ...(merged ? { merged: true, data } : {}) }; }
  }
  return { coll: "plans", id, error: "The plan was deleted while it was being saved" };
}
const CODE_PRE = { sup: "S", cust: "C" };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const hashPass = (p) => { const salt = randomBytes(16); return "s1$" + salt.toString("hex") + "$" + scryptSync(p, salt, 32).toString("hex"); };
const checkPass = (p, h) => { const [, s, k] = String(h).split("$"); if (!s || !k) return false; const a = scryptSync(p, Buffer.from(s, "hex"), 32), b = Buffer.from(k, "hex"); return a.length === b.length && timingSafeEqual(a, b); };
const sha = (t) => createHash("sha256").update(t).digest("hex");
const normName = (n) => String(n || "").trim().replace(/\s+/g, " ");

// kept in memory and read again only when it changed (netlify/mcache.mjs): it used to be read 3-4 times on every check
const mastersDoc = mastersCache((t, p) => q(t, p));
// a purchase request may be deleted by its requester or their department head while no PO has been made from it (the admin may delete any time)
async function canDelReq(me, id) {
  const r = await q("SELECT data FROM records WHERE coll='reqs' AND id=$1 AND NOT deleted", [id]); const d = r[0] && r[0].data;
  if (!d) return true;
  const m = await mastersDoc(); const dept = ((m && m.depts) || []).find((x) => x && x.name === d.dept); const u = ((m && m.users) || []).find((x) => x && x.name === me);
  const head = d.checker === me || (!!d.checker2 && d.checker2 === me) || (dept && dept.hod === me) || (!(dept && dept.hod) && u && ["Department head", "Checker", "HOD"].includes(u.role) && u.dept === d.dept);
  if (d.by !== me && !head) return false;
  if (d.poNo) return false;
  const no = String(d.no ?? id);
  const p = await q("SELECT 1 FROM records WHERE coll='saved' AND NOT deleted AND COALESCE(data->>'status','')<>'Rejected' AND (data->>'reqNo'=$1 OR (jsonb_typeof(data->'reqNos')='array' AND data->'reqNos' @> jsonb_build_array($1::text))) LIMIT 1", [no]);
  return !p.length;
}
async function profile(name) { const m = await mastersDoc(); const u = m && (m.users || []).find((x) => x.name === name); return u || null; }
const ADMIN_RIGHT = "page.users";
async function isAdmin(name) { const u = await profile(name); if (u && (u.role === "Admin" || (Array.isArray(u.rights) && u.rights.includes(ADMIN_RIGHT)))) return true; return (await ownerName()) === name && !(await hasAdmin()); }
// The person who did first-time setup (the oldest login) is the owner. If the users list ever has no Admin left, the owner gets Admin back.
async function ownerName() { const r = await q("SELECT name FROM logins WHERE active ORDER BY created_at, name LIMIT 1"); return r[0] ? r[0].name : null; }
const anyAdmin = (m) => !!m && Array.isArray(m.users) && m.users.some((x) => x && (x.role === "Admin" || (Array.isArray(x.rights) && x.rights.includes(ADMIN_RIGHT))));
async function hasAdmin() { return anyAdmin(await mastersDoc()); }
function withAdmin(m, name) { const md = m && typeof m === "object" ? { ...m } : { users: [], depts: [], projects: [] }; const users = Array.isArray(md.users) ? md.users.filter(Boolean) : []; const i = users.findIndex((x) => x.name === name);
  if (i >= 0) users[i] = { ...users[i], role: "Admin" }; else users.unshift({ name, dept: "", role: "Admin" }); md.users = users; return md; }
async function repairAdmin(me) { const cur = await mastersDoc(); if (anyAdmin(cur) || (await ownerName()) !== me) return;
  await q(HIST("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES('masters','_',$1,nextval('rev_seq'),currval('rev_seq'),$2) ON CONFLICT (coll,id) DO UPDATE SET data=EXCLUDED.data,deleted=FALSE,rev=EXCLUDED.rev,updated_at=NOW(),updated_by=EXCLUDED.updated_by"), [JSON.stringify(withAdmin(cur, me)), me]); }

const MOULD_ROLES = ["Sales", "Approver", "Purchaser", "Admin"];
function canMould(u) { const r = Array.isArray(u.rights) ? u.rights : null; if (r && r.includes("v2")) return ["sales.view", "sales.create", "sales.edit"].some((k) => r.includes(k)); return MOULD_ROLES.includes(u.role) || (!!r && r.includes("page.sales")); }
// e-invoice / e-way bill API: people who may create or edit tax invoices or credit notes
const GST_KEYS = ["inv.create", "inv.edit", "cn.create", "cn.edit"];
function canGst(u) { const r = Array.isArray(u.rights) ? u.rights : null; if (r && r.includes("v2")) return GST_KEYS.some((k) => r.includes(k)); return ["Sales", "Accounts", "Admin"].includes(u.role) || (!!r && r.includes("sales.edit")); }
const PROJ_ROLES = ["Sales", "Admin"];
function canProjects(u) { const r = Array.isArray(u.rights) ? u.rights : null; if (r && r.includes("v2")) return ["proj.create", "proj.edit", "proj.delete", "mast.edit"].some((k) => r.includes(k)); return PROJ_ROLES.includes(u.role) || (!!r && (r.includes("page.mast") || r.includes("sales.edit"))); }

// customer drilling rates (Masters gdRates): the Director or anyone with sales.edit in a plant, as gdCustEd / gdRateEdit in the app
export function canGdRates(u) { return !!u && (u.role === "Admin" || u.role === "Director" || ["P1", "P2"].some((pl) => hrHasIn(u, "sales.edit", pl))); }

async function auth(req) {
  const h = req.headers.get("authorization") || ""; const t = h.startsWith("Bearer ") ? h.slice(7) : "";
  if (!t) return null;
  const r = await q("SELECT s.name FROM sessions s JOIN logins l ON l.name=s.name WHERE s.token_hash=$1 AND s.expires_at>NOW() AND l.active", [sha(t)]);
  return r[0] ? r[0].name : null;
}
async function newSession(name) { const t = randomBytes(32).toString("base64url"); await q("INSERT INTO sessions(token_hash,name,expires_at) VALUES($1,$2,NOW()+($3||' days')::interval)", [sha(t), name, String(SESSION_DAYS)]); return t; }

// Document reader: fills a GRN from a supplier invoice, or a sales order from a customer PO. Needs the Netlify env var ANTHROPIC_API_KEY.
const S = { type: "string" }, N = { type: "number" };
const obj = (props) => ({ type: "object", additionalProperties: false, required: Object.keys(props), properties: props });
const SCAN = {
  grn: {
    schema: obj({ supplier_name: S, supplier_gstin: S, invoice_no: S, invoice_date: S, challan_no: S, challan_date: S, po_no: S, vehicle_no: S, transporter: S, eway_bill_no: S, grand_total: N,
      lines: { type: "array", items: obj({ description: S, hsn: S, qty: N, unit: S, rate: N, po_line: { type: "integer" } }) } }),
    prompt: (b, list) => `This is a supplier's tax invoice or delivery challan for material we (the buyer) are receiving against our purchase order ${b.ref} from ${b.party}.
Read it and fill every field you can find. Use an empty string for text you cannot find and 0 for numbers you cannot find; never guess.
- Dates as YYYY-MM-DD (Indian documents are day/month/year).
- supplier_gstin is the seller's GSTIN, not ours (ours: ${b.own}).
- challan_no is the seller's delivery challan / DC number if printed; po_no is our PO number as printed on the invoice.
- vehicle_no is the vehicle registration (e.g. MH14AB1234); transporter is the transport name or mode.
- lines: one per item row with the quantity shipped (not the amount), unit as printed, and rate per unit before tax.
- po_line: the number of the matching line from our PO below, or -1 if none matches. Match on what the item is, even if worded differently. Use each PO line at most once.
Our PO lines (number: description | ordered qty unit):
${list}` },
  so: {
    schema: obj({ customer_name: S, customer_gstin: S, po_no: S, po_date: S, delivery_date: S, gst_percent: N, payment_terms: S, contact_person: S, grand_total: N,
      lines: { type: "array", items: obj({ description: S, hsn: S, qty: N, unit: S, rate: N }) } }),
    prompt: (b) => `This is a purchase order that a customer sent to us (${b.us}, the supplier). We will make a sales order from it.
Read it and fill every field you can find. Use an empty string for text you cannot find and 0 for numbers you cannot find; never guess.
- customer_name / customer_gstin are the BUYER who issued the PO, not us (our GSTINs: ${b.own}).
- Dates as YYYY-MM-DD (Indian documents are day/month/year). delivery_date is the required delivery / schedule date if one is given.
- gst_percent is the total GST rate on the items (CGST+SGST, or IGST), e.g. 18.
- lines: one per item row with the full item description (include drawing / part numbers and sizes printed with it), HSN/SAC, ordered quantity, unit, and rate per unit before tax.` },  jw: {
    schema: obj({ customer_name: S, customer_gstin: S, challan_no: S, challan_date: S, po_no: S, vehicle_no: S,
      lines: { type: "array", items: obj({ description: S, qty: N, unit: S, process: S }) } }),
    prompt: (b) => `This is a delivery challan that a customer sent to us (${b.us}) with their own material for job work. We will record it as job work inward.
Read it and fill every field you can find. Use an empty string for text you cannot find and 0 for numbers you cannot find; never guess.
- customer_name / customer_gstin are the SENDER of the material (the customer), not us (our GSTINs: ${b.own}).
- challan_no / challan_date are the customer's own challan number and date. Dates as YYYY-MM-DD (Indian documents are day/month/year).
- po_no is the customer's purchase order or work order number if printed. vehicle_no is the vehicle registration if printed.
- lines: one per item row with the full description (include part / drawing numbers and sizes), quantity, unit, and process: the job work asked for on that line (wire cut, EDM, grinding, hardening...) if written, else an empty string.` },
};
// Old-data import: any printed report (party list, item list, outstanding, bank statement) read as a table with the columns the app asks for.
function tableKind(b) {
  const cols = (Array.isArray(b.cols) ? b.cols : []).slice(0, 12).map((c) => String(c ?? "").replace(/[^\w %./()&-]/g, "").slice(0, 40)).filter(Boolean);
  if (!cols.length) return null;
  const row = {}; cols.forEach((_, i) => { row["c" + i] = S; });
  return {
    schema: obj({ rows: { type: "array", items: obj(row) } }),
    prompt: () => `This is a report printed from an old accounting / ERP system. Read the table in it and return every data row (all pages), with these columns:
${cols.map((c, i) => `c${i} = ${c}`).join("\n")}
Rules: copy values exactly as printed (numbers without currency symbols, dates as printed). Use an empty string when a column is not in the report. Skip headings, page headers, subtotals and grand totals. Never invent rows.`,
  };
}
async function scanDoc(b) {
  if (!process.env.ANTHROPIC_API_KEY) return { status: 501, body: { error: "Document reading is not set up yet (ANTHROPIC_API_KEY missing on Netlify)", noKey: true } };
  const K = b.kind === "table" ? tableKind(b) : SCAN[b.kind]; if (!K) return { status: 400, body: { error: "Bad request" } };
  const media = String(b.media || ""), data = b.data, isPdf = media === "application/pdf";
  if (!isPdf && !/^image\/(jpeg|png|webp|gif)$/.test(media)) return { status: 400, body: { error: "Use a PDF or a photo (JPG/PNG)" } };
  if (typeof data !== "string" || !data || data.length > 5_500_000) return { status: 400, body: { error: "File is too large. Use a PDF under 4 MB or a photo." } };
  const clip = (v, n) => String(v ?? "").slice(0, n);
  const list = (Array.isArray(b.poLines) ? b.poLines : []).slice(0, 200).map((l, i) => `${i}: ${clip(l.desc, 200)} | ${clip(l.qty, 20)} ${clip(l.unit, 20)}`).join("\n") || "(none)";
  const ctx = { ref: clip(b.ref, 40), party: clip(b.party, 120), us: clip(b.us, 120), own: (Array.isArray(b.ownGstins) ? b.ownGstins : []).map((g) => clip(g, 15)).join(", ") || "unknown" };
  const client = new Anthropic();
  const res = await client.beta.messages.create({
    model: "claude-opus-5-5", max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
    output_config: { effort: "low", format: { type: "json_schema", schema: K.schema } },
    messages: [{ role: "user", content: [
      isPdf ? { type: "document", source: { type: "base64", media_type: "application/pdf", data } } : { type: "image", source: { type: "base64", media_type: media, data } },
      { type: "text", text: K.prompt(ctx, list) }] }],
  });
  const t = res.stop_reason !== "refusal" && res.content.find((x) => x.type === "text");
  try { return { status: 200, body: { ok: true, via: "ai", fields: JSON.parse(t ? t.text : "") } }; }
  catch { return { status: 422, body: { error: "Could not read this document. Fill the form by hand." } }; }
}

async function body(req) { try { return await req.json(); } catch { return {}; } }

// ---------- Restore to an earlier date (Admin and Director) ----------
const COLL_WORDS = { drev: "design reviews", reqs: "purchase requests", saved: "POs", grns: "GRNs", pays: "payments", rgps: "returnable challans", slips: "issue slips", deletedPOs: "deleted-PO log", suppliers: "suppliers", rates: "rates", bins: "stock bins", masters: "masters and settings", costing: "rates and costing", items: "items", customers: "customers", deals: "RFQs and quotations", fups: "follow-ups", sorders: "sales orders", dchallans: "sales challans", invoices: "sales invoices", jobs: "jobs", dnotes: "debit notes", cnotes: "credit notes", obills: "opening bills", bank: "bank statement lines", jwins: "job work inward" , tallymap: "Tally ledger links", tallyout: "sent-to-Tally marks", cash: "cash book", emps: "employees", capa: "QC CAPAs", plans: "project plans", plset: "planning masters", stask: "special tasks", wkd: "week's dispatch lists", opj: "machine jobs for MY ZT", cdraft: "drafts made by Claude"};
async function canRestore(me) { if (await isAdmin(me)) return true; const u = await profile(me); return !!u && ["Director", "Approver"].includes(u.role); }
const topRev = async (c = { query: (t, p) => pool().query(t, p) }) => Number((await c.query("SELECT COALESCE(MAX(rev),0)::bigint AS r FROM records")).rows[0].r);
async function startRev() { const r = await q("SELECT rev FROM restore_points WHERE kind='start' ORDER BY pid LIMIT 1"); return r[0] ? Number(r[0].rev) : 0; }
// a big save (an import, a bulk delete, a backup restore) gets a restore point just before it, at most one per person every 3 minutes
async function autoPoint(me, list) {
  const dels = list.filter((c) => c.deleted).length; if (list.length < 20 && dels < 3) return;
  const recent = await q("SELECT 1 FROM restore_points WHERE kind='auto' AND by_name=$1 AND at>NOW()-interval '3 minutes' LIMIT 1", [me]); if (recent[0]) return;
  const cnt = {}; list.forEach((c) => { const w = COLL_WORDS[c.coll]; if (w) cnt[w] = (cnt[w] || 0) + 1; });
  const what = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([w, n]) => n + " " + w).join(", ");
  await q("INSERT INTO restore_points(rev,kind,label,by_name) VALUES($1,'auto',$2,$3)", [await topRev(), `Before ${me} ${dels >= list.length / 2 ? "deleted" : "saved"} ${what}${list.length >= 500 ? " (and more)" : ""}`.slice(0, 300), me]);
}
// state as of rev R compared with today: one row per record that would change
const DIFF = `WITH past AS (SELECT DISTINCT ON (coll,id) coll,id,data,deleted FROM record_history WHERE rev<=$1 AND coll=ANY($2) ORDER BY coll,id,rev DESC)
  SELECT r.coll, r.id, p.data AS pdata, COALESCE(p.deleted, TRUE) AS pdel, r.deleted AS cdel
  FROM records r LEFT JOIN past p ON p.coll=r.coll AND p.id=r.id
  WHERE r.coll=ANY($2) AND ((p.coll IS NULL AND NOT r.deleted) OR (p.coll IS NOT NULL AND (p.deleted<>r.deleted OR (NOT p.deleted AND p.data IS DISTINCT FROM r.data))))`;
function diffCounts(rows) { const by = {}; rows.forEach((x) => { const o = by[x.coll] || (by[x.coll] = { coll: x.coll, words: COLL_WORDS[x.coll] || x.coll, back: 0, removed: 0, changed: 0 }); if (x.cdel && !x.pdel) o.back++; else if (x.pdel && !x.cdel) o.removed++; else o.changed++; }); return Object.values(by).sort((a, b) => (b.back + b.removed + b.changed) - (a.back + a.removed + a.changed)); }
async function resolveRev(b) {
  if (b.point != null) { const r = await q("SELECT rev,at,label FROM restore_points WHERE pid=$1", [Number(b.point) || 0]); if (!r[0]) throw Object.assign(new Error("That restore point is not there any more"), { status: 404 }); return { rev: Number(r[0].rev), at: r[0].at, label: r[0].label }; }
  const t = new Date(String(b.at || "")); if (isNaN(t)) throw Object.assign(new Error("Pick a date and time"), { status: 400 });
  if (t > new Date()) throw Object.assign(new Error("That time is in the future"), { status: 400 });
  const r = await q("SELECT COALESCE(MAX(rev),0)::bigint AS r FROM record_history WHERE changed_at<=$1", [t.toISOString()]); return { rev: Number(r[0].r), at: t.toISOString(), label: "" };
}
async function restoreApi(me, m, url, req) {
  if (!(await canRestore(me))) return json({ error: "Only Admin and Director can restore data to an earlier date" }, 403);
  if (m === "GET") {
    const points = await q("SELECT pid,at,rev,kind,label,by_name FROM restore_points ORDER BY at DESC LIMIT 300");
    // end of each day (India time), last 120 days
    const days = await q(`SELECT to_char(changed_at AT TIME ZONE 'Asia/Kolkata','YYYY-MM-DD') AS day, MAX(rev)::bigint AS rev, MAX(changed_at) AS last, COUNT(*)::int AS n
      FROM record_history WHERE changed_at>NOW()-interval '120 days' AND rev>=$1 GROUP BY 1 ORDER BY 1 DESC`, [await startRev()]);
    const st = await q("SELECT at,rev FROM restore_points WHERE kind='start' ORDER BY pid LIMIT 1");
    return json({ points: points.map((p) => ({ ...p, rev: Number(p.rev), pid: Number(p.pid) })), days: days.map((d) => ({ ...d, rev: Number(d.rev) })), start: st[0] ? st[0].at : null, colls: COLL_WORDS });
  }
  const b = await body(req); const action = String(b.action || "");
  if (action === "point") {
    const label = String(b.label || "").trim().slice(0, 200) || "Restore point made by hand";
    const r = await q("INSERT INTO restore_points(rev,kind,label,by_name) VALUES($1,'manual',$2,$3) RETURNING pid,at", [await topRev(), label, me]);
    return json({ ok: true, pid: Number(r[0].pid), at: r[0].at });
  }
  if (action !== "preview" && action !== "run") return json({ error: "Unknown action" }, 400);
  const target = await resolveRev(b); const sr = await startRev();
  if (target.rev < sr) return json({ error: "Restore history starts on " + new Date((await q("SELECT at FROM restore_points WHERE kind='start' ORDER BY pid LIMIT 1"))[0].at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) + ". Pick a later time." }, 400);
  const colls = (Array.isArray(b.colls) && b.colls.length ? b.colls.map(String) : Object.keys(COLL_WORDS)).filter((c) => COLL_WORDS[c]);
  if (!colls.length) return json({ error: "Pick at least one area to restore" }, 400);
  if (action === "preview") {
    const rows = await q(DIFF.replace("SELECT r.coll, r.id, p.data AS pdata,", "SELECT r.coll, r.id,"), [target.rev, colls]);
    return json({ rev: target.rev, at: target.at, changes: diffCounts(rows), total: rows.length });
  }
  // run: one transaction under a lock. First a restore point of today's data (so this restore can be undone), then put back the old versions.
  const c = await pool().connect();
  try {
    await c.query("BEGIN"); await c.query("SELECT pg_advisory_xact_lock(hashtext('restore'))");
    const when = new Date(target.at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
    const undo = (await c.query("INSERT INTO restore_points(rev,kind,label,by_name) VALUES($1,'before-restore',$2,$3) RETURNING pid", [await topRev(c), `Before ${me} restored data to ${when}`.slice(0, 300), me])).rows[0];
    const rows = (await c.query(DIFF, [target.rev, colls])).rows;
    const plain = rows.filter((x) => x.coll !== "masters"); const ms = rows.find((x) => x.coll === "masters");
    if (plain.length) await c.query(`WITH d AS (SELECT * FROM jsonb_to_recordset($1::jsonb) AS x(coll text,id text,pdata jsonb,pdel boolean)),
      u AS (UPDATE records r SET data=CASE WHEN d.pdel THEN NULL ELSE d.pdata END, deleted=d.pdel, rev=nextval('rev_seq'), updated_at=NOW(), updated_by=$2 FROM d WHERE r.coll=d.coll AND r.id=d.id RETURNING r.coll,r.id,r.data,r.deleted,r.rev,r.updated_by)
      INSERT INTO record_history(coll,id,data,deleted,rev,changed_by) SELECT coll,id,data,deleted,rev,updated_by FROM u`, [JSON.stringify(plain.map((x) => ({ coll: x.coll, id: x.id, pdata: x.pdata, pdel: x.pdel }))), me + " (restore)"]);
    if (ms && !ms.pdel && ms.id === "_") {
      // masters and settings go back, but users, rights and logins stay as they are today, so nobody is locked out
      const cur = (await c.query("SELECT data FROM records WHERE coll='masters' AND id='_'")).rows[0]; const now = cur && cur.data ? cur.data : {};
      let md = { ...(ms.pdata || {}), users: Array.isArray(now.users) ? now.users : (ms.pdata || {}).users || [] }; if (!anyAdmin(md)) md = withAdmin(md, me);
      await c.query(HIST("UPDATE records SET data=$1, deleted=FALSE, rev=nextval('rev_seq'), updated_at=NOW(), updated_by=$2 WHERE coll='masters' AND id='_'"), [JSON.stringify(md), me + " (restore)"]);
    }
    await c.query("COMMIT");
    return json({ ok: true, undo: Number(undo.pid), changes: diffCounts(rows), total: rows.length });
  } catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; } finally { c.release(); }
}


// ---------- Tally sync (read-only copy of Tally, sent by the sync program on the accounts PC) ----------
async function syncKey(req, kind = "tally") {
  const k = String(req.headers.get("x-sync-key") || "").trim(); if (!k || k.length > 200) return null;
  const r = await q("UPDATE sync_keys SET last_used_at=NOW(), last_pc=$2 WHERE key_hash=$1 AND NOT revoked AND kind=$3 RETURNING id,label", [sha(k), String(req.headers.get("x-sync-pc") || "").slice(0, 80), kind]);
  return r[0] || null;
}
async function tallyPush(b, label) {
  const { status, recs, okCos, purCos, accCos } = tallyRecords(b, label);
  const c = await pool().connect();
  try {
    await c.query("BEGIN"); await c.query("SELECT pg_advisory_xact_lock(hashtext('tally'))");
    const ex = (await c.query("SELECT id,data FROM records WHERE coll='tally' AND NOT deleted")).rows;
    const { write, del } = tallyDiff(ex, recs, okCos, purCos, accCos);
    const by = "Tally sync" + (status.pc ? " (" + status.pc + ")" : "");
    for (let i = 0; i < write.length; i += 2000) {
      await c.query(HIST(`INSERT INTO records(coll,id,data,deleted,rev,created_rev,updated_by)
        SELECT 'tally',x.id,x.data,FALSE,nextval('rev_seq'),currval('rev_seq'),$2 FROM jsonb_to_recordset($1::jsonb) AS x(id text,data jsonb)
        ON CONFLICT (coll,id) DO UPDATE SET data=EXCLUDED.data,deleted=FALSE,rev=EXCLUDED.rev,updated_at=NOW(),updated_by=EXCLUDED.updated_by`), [JSON.stringify(write.slice(i, i + 2000)), by]);
    }
    for (let i = 0; i < del.length; i += 2000) {
      await c.query(HIST("UPDATE records SET data=NULL,deleted=TRUE,rev=nextval('rev_seq'),updated_at=NOW(),updated_by=$2 WHERE coll='tally' AND id=ANY($1::text[])"), [del.slice(i, i + 2000), by]);
    }
    status.changed = write.length; status.removed = del.length;
    await c.query(HIST(`INSERT INTO records(coll,id,data,deleted,rev,created_rev,updated_by) VALUES('tally','status',$1,FALSE,nextval('rev_seq'),currval('rev_seq'),$2)
      ON CONFLICT (coll,id) DO UPDATE SET data=EXCLUDED.data,deleted=FALSE,rev=EXCLUDED.rev,updated_at=NOW(),updated_by=EXCLUDED.updated_by`), [JSON.stringify(status), by]);
    await c.query("COMMIT");
    return { ok: true, changed: write.length, removed: del.length, at: status.at };
  } catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; } finally { c.release(); }
}
// Party ledgers from the sync program (1.3), one part at a time; the last part of a company names every party, so ledgers gone from Tally are removed
async function tallyLedgersPush(b, label) {
  const L = ledgerRows(b); if (!L) return json({ error: "Bad request" }, 400);
  const c = await pool().connect();
  try {
    await c.query("BEGIN"); await c.query("SELECT pg_advisory_xact_lock(hashtext('tallyled'))");
    const ex = new Map((await c.query("SELECT id,data FROM records WHERE coll='tallyled' AND NOT deleted AND data->>'co'=$1", [L.co])).rows.map((r) => [r.id, r.data]));
    const write = []; for (const [id, d] of L.rows) { const o = ex.get(id); if (!o || stable(o) !== stable(d)) write.push({ id, data: d }); }
    const del = L.keep ? [...ex.keys()].filter((id) => id.startsWith("e:") && !L.keep.has(id)) : [];
    const by = "Tally sync" + (label ? " (" + label + ")" : "");
    for (let i = 0; i < write.length; i += 500) {
      await c.query(HIST(`INSERT INTO records(coll,id,data,deleted,rev,created_rev,updated_by)
        SELECT 'tallyled',x.id,x.data,FALSE,nextval('rev_seq'),currval('rev_seq'),$2 FROM jsonb_to_recordset($1::jsonb) AS x(id text,data jsonb)
        ON CONFLICT (coll,id) DO UPDATE SET data=EXCLUDED.data,deleted=FALSE,rev=EXCLUDED.rev,updated_at=NOW(),updated_by=EXCLUDED.updated_by`), [JSON.stringify(write.slice(i, i + 500)), by]);
    }
    if (del.length) await c.query(HIST("UPDATE records SET data=NULL,deleted=TRUE,rev=nextval('rev_seq'),updated_at=NOW(),updated_by=$2 WHERE coll='tallyled' AND id=ANY($1::text[])"), [del, by]);
    if (L.keep) {
      const n = (await c.query("SELECT COUNT(*)::int n, COALESCE(SUM((data->>'n')::int),0)::int e FROM records WHERE coll='tallyled' AND NOT deleted AND id LIKE 'e:%' AND data->>'co'=$1", [L.co])).rows[0];
      Object.assign(L.st, { parties: n.n, entries: n.e });
      await c.query(`INSERT INTO records(coll,id,data,deleted,rev,created_rev,updated_by) VALUES('tallyled',$1,$2,FALSE,nextval('rev_seq'),currval('rev_seq'),$3)
        ON CONFLICT (coll,id) DO UPDATE SET data=EXCLUDED.data,deleted=FALSE,rev=EXCLUDED.rev,updated_at=NOW(),updated_by=EXCLUDED.updated_by`, [L.st.id, JSON.stringify(L.st), by]);
    }
    await c.query("COMMIT");
    return json({ ok: true, changed: write.length, removed: del.length });
  } catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; } finally { c.release(); }
}
// Accounts > Party ledger: who may read it (Accounts page, final accounts, Admin, Director)
const LED_KEYS = ["acct.view", "fin.view"];
function canLedger(u) { const r = Array.isArray(u.rights) ? u.rights : null; if (["Admin", "Director"].includes(u.role)) return true; if (r && r.includes("v2")) return LED_KEYS.some((k) => r.includes(k)); return u.role === "Accounts" || (!!r && (r.includes("page.acct") || r.includes("fin.view"))); }
async function tallyLedgerApi(me, url) {
  const u = await profile(me); if (!(u && canLedger(u)) && !(await isAdmin(me))) return json({ error: "You do not have the right to see party ledgers" }, 403);
  const id = String(url.searchParams.get("id") || "");
  if (url.searchParams.get("sum")) { // Dashboard > Cash flow: each party's debits and credits by voucher type between two dates, summed in the database (no entries sent)
    const D = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? String(v) : "");
    const f = D(url.searchParams.get("from")) || "1900-01-01", t = D(url.searchParams.get("to")) || "2999-12-31", cut = D(url.searchParams.get("cut")) || "1900-01-01"; // pre = before cut (days the ERP has no invoices for)
    const rows = await q(`SELECT r.data->>'co' co,r.data->>'name' name,r.data->>'kind' kind,x->>2 vt,(x->>0)<$3 pre,
        COALESCE(SUM(CASE WHEN (x->>3)::numeric>0 THEN (x->>3)::numeric ELSE 0 END),0) dr,COALESCE(SUM(CASE WHEN (x->>3)::numeric<0 THEN -(x->>3)::numeric ELSE 0 END),0) cr
      FROM records r, jsonb_array_elements(CASE WHEN jsonb_typeof(r.data->'e')='array' THEN r.data->'e' ELSE '[]'::jsonb END) x
      WHERE r.coll='tallyled' AND NOT r.deleted AND r.id LIKE 'e:%' AND x->>0>=$1 AND x->>0<=$2 GROUP BY 1,2,3,4,5`, [f, t, cut]);
    const st = (await q("SELECT data FROM records WHERE coll='tallyled' AND NOT deleted AND id LIKE 'ls:%'")).map((r) => r.data);
    return json({ from: f, to: t, rows: rows.map((r) => [r.co, r.name, r.kind, r.vt || "", Number(r.dr), Number(r.cr), r.pre ? 1 : 0]), status: st });
  }
  if (!id) { // the list of parties, without their entries, and when each company was last read
    const rows = await q("SELECT id,data->>'co' co,data->>'name' name,data->>'kind' kind,(data->>'n')::int n,(data->>'cl')::numeric cl FROM records WHERE coll='tallyled' AND NOT deleted AND id LIKE 'e:%' ORDER BY data->>'name'");
    const st = (await q("SELECT data FROM records WHERE coll='tallyled' AND NOT deleted AND id LIKE 'ls:%'")).map((r) => r.data);
    return json({ parties: rows.map((r) => ({ id: r.id, co: r.co, name: r.name, kind: r.kind, n: r.n, cl: Number(r.cl) })), status: st });
  }
  if (!/^e:[0-9a-f]{24}$/.test(id)) return json({ error: "Not found" }, 404);
  const r = await q("SELECT data FROM records WHERE coll='tallyled' AND id=$1 AND NOT deleted", [id]);
  if (!r[0]) return json({ error: "This party is not in the Tally copy any more" }, 404);
  return json(ledgerView(r[0].data, url.searchParams.get("from"), url.searchParams.get("to")));
}
async function tallyKeyApi(me, m, req) {
  if (!(await isAdmin(me))) return json({ error: "Only the Admin can make or stop Tally sync keys" }, 403);
  const list = async () => (await q("SELECT id,label,created_by,created_at,last_used_at,last_pc,revoked FROM sync_keys WHERE kind='tally' ORDER BY id DESC LIMIT 50")).map((r) => ({ ...r, id: Number(r.id) }));
  if (m === "GET") return json({ keys: await list() });
  const b = await body(req); const action = String(b.action || "");
  if (action === "new") {
    const n = await q("SELECT COUNT(*)::int AS n FROM sync_keys WHERE NOT revoked AND kind='tally'"); if (n[0].n >= 5) return json({ error: "There are already 5 working keys. Stop one you do not use first." }, 400);
    const label = String(b.label || "").trim().slice(0, 80) || "Accounts PC";
    const secret = randomBytes(24).toString("base64url");
    await q("INSERT INTO sync_keys(key_hash,label,created_by) VALUES($1,$2,$3)", [sha(secret), label, me]);
    return json({ ok: true, secret, keys: await list() });
  }
  if (action === "revoke") { await q("UPDATE sync_keys SET revoked=TRUE WHERE id=$1 AND kind='tally'", [Number(b.id) || 0]); return json({ ok: true, keys: await list() }); }
  return json({ error: "Unknown action" }, 400);
}

// Claude connector keys (Users & rights > Claude connector): Claude reads the ERP through /mcp/<key> (netlify/claude-mcp.mjs).
// A key the owner (YUSUF) made also gets the draft / change tools (netlify/claude-do.mjs) while he is Admin: canDo says which keys.
async function claudeKeyApi(me, m, req) {
  if (!(await isAdmin(me))) return json({ error: "Only the Admin can make or stop Claude connector keys" }, 403);
  const own = normName(doOwner()).toUpperCase(), ownU = await profile(((await mastersDoc()) || { users: [] }).users.map((u) => u && u.name).find((n) => normName(n).toUpperCase() === own) || "");
  const list = async () => (await q("SELECT id,label,created_by,created_at,last_used_at,revoked FROM sync_keys WHERE kind='claude' ORDER BY id DESC LIMIT 20")).map((r) => ({ ...r, id: Number(r.id), canDo: !!ownU && ownU.role === "Admin" && normName(r.created_by).toUpperCase() === own }));
  if (m === "GET") return json({ keys: await list(), owner: doOwner() });
  const b = await body(req); const action = String(b.action || "");
  if (action === "new") {
    const n = await q("SELECT COUNT(*)::int AS n FROM sync_keys WHERE NOT revoked AND kind='claude'"); if (n[0].n >= 3) return json({ error: "There are already 3 working Claude keys. Stop one you do not use first." }, 400);
    const label = String(b.label || "").trim().slice(0, 80) || "Claude (owner's assistant)";
    const secret = randomBytes(24).toString("base64url");
    await q("INSERT INTO sync_keys(key_hash,label,created_by,kind) VALUES($1,$2,$3,'claude')", [sha(secret), label, me]);
    return json({ ok: true, secret, keys: await list() });
  }
  if (action === "revoke") { await q("UPDATE sync_keys SET revoked=TRUE WHERE id=$1 AND kind='claude'", [Number(b.id) || 0]); return json({ ok: true, keys: await list() }); }
  return json({ error: "Unknown action" }, 400);
}

// ---------- Google Sheet link (read-only copy of a Google Sheet, sent by an Apps Script inside the sheet with a link key) ----------
async function gsheetPush(b, label) {
  const { recs, status } = gsRecords(b, label);
  if (!status.tabs.length) return json({ error: "No tabs were sent" }, 400);
  const c = await pool().connect();
  try {
    await c.query("BEGIN"); await c.query("SELECT pg_advisory_xact_lock(hashtext('gsheet'))");
    const ex = (await c.query("SELECT id,data FROM records WHERE coll='gsheet' AND NOT deleted")).rows;
    const prev = (ex.find((r) => r.id === "status") || {}).data;
    const d = gsDiff(ex.filter((r) => r.id !== "status"), recs, prev);
    const by = "Google Sheet link";
    if (d.write.length) await c.query(HIST(`INSERT INTO records(coll,id,data,deleted,rev,created_rev,updated_by)
      SELECT 'gsheet',x.id,x.data,FALSE,nextval('rev_seq'),currval('rev_seq'),$2 FROM jsonb_to_recordset($1::jsonb) AS x(id text,data jsonb)
      ON CONFLICT (coll,id) DO UPDATE SET data=EXCLUDED.data,deleted=FALSE,rev=EXCLUDED.rev,updated_at=NOW(),updated_by=EXCLUDED.updated_by`), [JSON.stringify(d.write), by]);
    if (d.del.length) await c.query(HIST("UPDATE records SET data=NULL,deleted=TRUE,rev=nextval('rev_seq'),updated_at=NOW(),updated_by=$2 WHERE coll='gsheet' AND id=ANY($1::text[])"), [d.del, by]);
    if (d.status) { status.changedAt = d.write.length || d.del.length || !prev ? status.at : prev.changedAt || status.at;
      await c.query(HIST(`INSERT INTO records(coll,id,data,deleted,rev,created_rev,updated_by) VALUES('gsheet','status',$1,FALSE,nextval('rev_seq'),currval('rev_seq'),$2)
      ON CONFLICT (coll,id) DO UPDATE SET data=EXCLUDED.data,deleted=FALSE,rev=EXCLUDED.rev,updated_at=NOW(),updated_by=EXCLUDED.updated_by`), [JSON.stringify(status), by]); }
    await c.query("COMMIT");
    return json({ ok: true, changed: d.write.length, removed: d.del.length });
  } catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; } finally { c.release(); }
}
async function gsheetKeyApi(me, m, req, url) {
  if (!(await isAdmin(me))) return json({ error: "Only the Admin can link a Google Sheet" }, 403);
  const list = async () => (await q("SELECT id,label,created_by,created_at,last_used_at,revoked FROM sync_keys WHERE kind='gsheet' ORDER BY id DESC LIMIT 20")).map((r) => ({ ...r, id: Number(r.id) }));
  if (m === "GET") return json({ keys: await list() });
  const b = await body(req); const action = String(b.action || "");
  if (action === "new") {
    const n = await q("SELECT COUNT(*)::int AS n FROM sync_keys WHERE NOT revoked AND kind='gsheet'"); if (n[0].n >= 3) return json({ error: "There are already 3 working sheet keys. Stop one you do not use first." }, 400);
    const label = String(b.label || "").trim().slice(0, 80) || "Sales order sheet";
    const secret = randomBytes(24).toString("base64url");
    await q("INSERT INTO sync_keys(key_hash,label,created_by,kind) VALUES($1,$2,$3,'gsheet')", [sha(secret), label, me]);
    const site = (process.env.URL || url.origin).replace(/\/$/, "");
    return json({ ok: true, secret, script: gsScript(site, secret), keys: await list() });
  }
  if (action === "revoke") { await q("UPDATE sync_keys SET revoked=TRUE WHERE id=$1 AND kind='gsheet'", [Number(b.id) || 0]); return json({ ok: true, keys: await list() }); }
  return json({ error: "Unknown action" }, 400);
}

// ---------- Telegram alerts (free bot made by the Admin with @BotFather) ----------
const TG = () => tgService(q);
const ALERT_INFO = ALERTS.map(({ k, label, group }) => ({ k, label, group }));
async function tgReply(tok, chat, text) { try { await tg(tok, "sendMessage", { chat_id: chat, text, parse_mode: "HTML", disable_web_page_preview: true }); } catch (e) { console.error("tg reply", e && e.message); } }
// updates from Telegram (webhook): people tapping Start with their link code, and the bot being added to or removed from groups
async function tgHook(req) {
  const T = TG(); const secret = await T.get("hook_secret"); const tok = await T.token();
  if (!secret || !tok || req.headers.get("x-telegram-bot-api-secret-token") !== secret) return json({ ok: false }, 401);
  const u = await body(req);
  const mc = u.my_chat_member;
  if (mc && mc.chat && mc.chat.type !== "private") {
    const st = mc.new_chat_member && mc.new_chat_member.status, id = String(mc.chat.id), title = String(mc.chat.title || "Group").slice(0, 120);
    if (st === "member" || st === "administrator") {
      await q("INSERT INTO tg_groups(chat_id,title,active) VALUES($1,$2,TRUE) ON CONFLICT (chat_id) DO UPDATE SET title=EXCLUDED.title,active=TRUE", [id, title]);
      await tgReply(tok, id, "👋 ZT-ERP alerts bot added to <b>" + title.replace(/[<>&]/g, "") + "</b>.\nThe ERP Admin now picks which alerts this group gets: ZT-ERP > Users &amp; rights > Telegram alerts.");
    } else if (st === "left" || st === "kicked") await q("UPDATE tg_groups SET active=FALSE WHERE chat_id=$1", [id]);
    return json({ ok: true });
  }
  const msg = u.message; if (!msg || !msg.chat) return json({ ok: true });
  const chat = String(msg.chat.id);
  if (msg.migrate_to_chat_id) { await q("UPDATE tg_groups SET chat_id=$2 WHERE chat_id=$1", [chat, String(msg.migrate_to_chat_id)]).catch(() => {}); return json({ ok: true }); }
  const text = String(msg.text || "").trim(); const cmd = text.split(/\s+/)[0].replace(/@\w+$/, "").toLowerCase();
  if (msg.chat.type !== "private") { if (cmd === "/id") await tgReply(tok, chat, "This group's chat ID: <code>" + chat + "</code>"); return json({ ok: true }); }
  const who0 = ([msg.from && msg.from.first_name, msg.from && msg.from.last_name].filter(Boolean).join(" ") + (msg.from && msg.from.username ? " (@" + msg.from.username + ")" : "")).slice(0, 120);
  // a person who shares their phone number (button below): kept so the owner's assistant can match them to the employee list
  if (msg.contact && msg.from && msg.contact.user_id === msg.from.id) {
    await q("INSERT INTO tg_contacts(chat_id,tg_name,phone) VALUES($1,$2,$3) ON CONFLICT (chat_id) DO UPDATE SET phone=EXCLUDED.phone,tg_name=EXCLUDED.tg_name,last_at=NOW()", [chat, who0, String(msg.contact.phone_number || "").slice(0, 20)]);
    await tgReply(tok, chat, "✅ Thank you. You will get messages from Yusuf's office (Zoom Technologies) here."); return json({ ok: true });
  }
  if (cmd === "/start") {
    const code = text.split(/\s+/)[1] || "";
    if (!code) { const l = (await q("SELECT name FROM tg_links WHERE chat_id=$1", [chat]))[0];
      if (l) { await tgReply(tok, chat, `You are linked to ZT-ERP as <b>${l.name.replace(/[<>&]/g, "")}</b>. Send /stop to unlink.`); return json({ ok: true }); }
      // no ERP link: still connected for messages from the owner's office (Claude EA); ask for the phone number to know who it is
      await q("INSERT INTO tg_contacts(chat_id,tg_name) VALUES($1,$2) ON CONFLICT (chat_id) DO UPDATE SET tg_name=EXCLUDED.tg_name,last_at=NOW()", [chat, who0]);
      try { await tg(tok, "sendMessage", { chat_id: chat, parse_mode: "HTML", text: "👋 Connected to <b>Yusuf's office (Zoom Technologies)</b>. Tasks and reminders will come here.\n\nPlease tap <b>📱 Share my phone number</b> below so the office knows who you are.\n\n(ERP users: to get ZT-ERP alerts too, open ZT-ERP > ⚙️ > Alerts on your phone > Link my Telegram.)", reply_markup: { keyboard: [[{ text: "📱 Share my phone number", request_contact: true }]], one_time_keyboard: true, resize_keyboard: true } }); } catch (e) { console.error("tg start", e && e.message); }
      return json({ ok: true }); }
    const r = (await q("DELETE FROM tg_codes WHERE code_hash=$1 RETURNING name, expires_at>NOW() AS live", [sha(code.toUpperCase())]))[0];
    if (!r || !r.live) { await tgReply(tok, chat, "This link has expired or was already used. In ZT-ERP tap <b>Telegram</b> > <b>Link my Telegram</b> again."); return json({ ok: true }); }
    const who = [msg.from && msg.from.first_name, msg.from && msg.from.last_name].filter(Boolean).join(" ") + (msg.from && msg.from.username ? " (@" + msg.from.username + ")" : "");
    await q("DELETE FROM tg_links WHERE chat_id=$1 AND name<>$2", [chat, r.name]);
    await q("INSERT INTO tg_links(name,chat_id,tg_name) VALUES($1,$2,$3) ON CONFLICT (name) DO UPDATE SET chat_id=EXCLUDED.chat_id,tg_name=EXCLUDED.tg_name,linked_at=NOW()", [r.name, chat, who.slice(0, 120)]);
    await tgReply(tok, chat, `✅ Linked to ZT-ERP as <b>${r.name.replace(/[<>&]/g, "")}</b>.\nYou will get alerts here for the work that needs you. Pick which ones in ZT-ERP > Telegram. Send /stop to unlink.`);
    return json({ ok: true });
  }
  if (cmd === "/stop") { const d = await q("DELETE FROM tg_links WHERE chat_id=$1 RETURNING name", [chat]); await tgReply(tok, chat, d[0] ? "Unlinked. You will not get ZT-ERP alerts here any more." : "This chat is not linked to ZT-ERP."); return json({ ok: true }); }
  if (cmd === "/id") { await tgReply(tok, chat, "Your chat ID: <code>" + chat + "</code>"); return json({ ok: true }); }
  // anything else a person writes (e.g. "done" for a task): kept for the owner's assistant to read, and acknowledged
  if (text && !text.startsWith("/")) {
    const l = (await q("SELECT name FROM tg_links WHERE chat_id=$1", [chat]))[0]; const c = l ? null : (await q("SELECT label,tg_name FROM tg_contacts WHERE chat_id=$1", [chat]))[0];
    await q("INSERT INTO tg_inbox(chat_id,from_name,text) VALUES($1,$2,$3)", [chat, (l && l.name) || (c && (c.label || c.tg_name)) || who0, text.slice(0, 2000)]);
    if (!l) await q("INSERT INTO tg_contacts(chat_id,tg_name) VALUES($1,$2) ON CONFLICT (chat_id) DO UPDATE SET last_at=NOW()", [chat, who0]);
    await tgReply(tok, chat, "Noted ✅ Your reply has been passed to Yusuf's office."); return json({ ok: true });
  }
  await tgReply(tok, chat, "This bot sends messages from Yusuf's office and ZT-ERP alerts.");
  return json({ ok: true });
}
async function telegramApi(me, m, req, url) {
  const T = TG(); const admin = await isAdmin(me); const ms = await mastersDoc(); const u = ((ms && ms.users) || []).find((x) => x && x.name === me) || { name: me, role: admin ? "Admin" : "" };
  const envTok = !!process.env.TELEGRAM_BOT_TOKEN;
  const state = async () => {
    const tok = await T.token(); const bot = await T.get("bot"); const l = (await q("SELECT tg_name,prefs,linked_at FROM tg_links WHERE name=$1", [me]))[0];
    const el = eligible(u);
    const out = { configured: !!tok && !!bot, bot, admin, link: l ? { tg_name: l.tg_name, at: l.linked_at } : null,
      alerts: ALERT_INFO.filter((a) => el.includes(a.k)).map((a) => ({ ...a, on: wants(u, l && l.prefs, a.k) })), allAlerts: ALERT_INFO };
    if (admin) {
      out.masked = envTok ? "Set on Netlify (TELEGRAM_BOT_TOKEN)" : maskToken(await T.get("token")); out.envToken = envTok; out.site = await T.get("site");
      out.links = (await q("SELECT name,tg_name,linked_at FROM tg_links ORDER BY name")).map((r) => ({ name: r.name, tg_name: r.tg_name, at: r.linked_at }));
      out.groups = (await q("SELECT chat_id,title,alerts,active,added_at FROM tg_groups ORDER BY active DESC, added_at DESC LIMIT 50"));
      out.log = await q("SELECT at,kind,ok,info FROM tg_log ORDER BY id DESC LIMIT 15");
      const d = (await q("SELECT at,by_name,jsonb_array_length(COALESCE(data->'bills','[]'::jsonb))::int AS n FROM tg_dues WHERE id='_'"))[0]; out.dues = d || null;
    }
    return out;
  };
  if (m === "GET") return json(telegramOn() ? await state() : { configured: false, off: true });
  const b = await body(req); const action = String(b.action || "");
  // while Telegram is off, only the open-bills upload and the payments digest (for phone pop-ups) are served here
  if (!telegramOn() && action !== "dues" && action !== "daily-now") return json({ error: "Telegram alerts are not switched on" }, 404);
  const needAdmin = () => json({ error: "Only the Admin can change the Telegram bot and groups" }, 403);
  if (action === "token") {
    if (!admin) return needAdmin();
    const t = String(b.token || "").trim(); if (!tokenOk(t)) return json({ error: "That does not look like a bot token. It looks like 1234567890:AAH... (numbers, a colon, then about 35 letters). Copy it again from @BotFather." }, 400);
    let bot; try { bot = await tg(t, "getMe"); } catch (e) { return json({ error: "Telegram did not accept this token: " + e.message + ". Copy it again from @BotFather." }, 400); }
    const site = (process.env.URL || url.origin).replace(/\/$/, ""); const secret = randomBytes(24).toString("hex");
    if (!/^https:\/\//.test(site)) return json({ error: "Telegram needs the ERP on an https address. Open the ERP from its Netlify address and try again." }, 400);
    try { await tg(t, "setWebhook", { url: site + "/api/telegram/hook", secret_token: secret, allowed_updates: ["message", "my_chat_member"], drop_pending_updates: true }); }
    catch (e) { return json({ error: "Telegram could not connect to the ERP: " + e.message }, 502); }
    await T.set("token", t, me); await T.set("bot", bot.username, me); await T.set("hook_secret", secret, me); await T.set("site", site, me);
    return json({ ok: true, ...(await state()) });
  }
  if (action === "remove") {
    if (!admin) return needAdmin();
    const t = await T.get("token"); if (t) await tg(t, "deleteWebhook", {}).catch(() => {});
    for (const k of ["token", "bot", "hook_secret"]) await T.set(k, null);
    return json({ ok: true, ...(await state()) });
  }
  if (action === "link") {
    const bot = await T.get("bot"); if (!bot || !(await T.token())) return json({ error: "Telegram alerts are not set up yet. Ask the Admin to add the bot token in Users & rights > Telegram alerts." }, 400);
    const code = linkCode((n) => randomInt(0, n));
    await q("DELETE FROM tg_codes WHERE name=$1 OR expires_at<NOW()", [me]);
    await q("INSERT INTO tg_codes(code_hash,name,expires_at) VALUES($1,$2,NOW()+interval '30 minutes')", [sha(code), me]);
    return json({ ok: true, url: `https://t.me/${bot}?start=${code}`, code, bot });
  }
  if (action === "unlink") { await q("DELETE FROM tg_links WHERE name=$1", [me]); return json({ ok: true, ...(await state()) }); }
  if (action === "prefs") {
    const p = {}; const el = eligible(u); Object.entries(b.prefs || {}).forEach(([k, v]) => { if (el.includes(k)) p[k] = !!v; });
    await q("UPDATE tg_links SET prefs=$2 WHERE name=$1", [me, JSON.stringify(p)]); return json({ ok: true, ...(await state()) });
  }
  if (action === "test") {
    const tok = await T.token(); const l = (await q("SELECT chat_id FROM tg_links WHERE name=$1", [me]))[0];
    if (!tok || !l) return json({ error: "Link your Telegram first" }, 400);
    const ok = await T.send(tok, l.chat_id, `🔔 Test from ZT-ERP for <b>${me.replace(/[<>&]/g, "")}</b>. Alerts are working.`, "test", await T.get("site"));
    return ok ? json({ ok: true }) : json({ error: "Telegram did not deliver it. Open the bot and tap Start, then link again." }, 502);
  }
  if (action === "group" || action === "group-test" || action === "group-remove") {
    if (!admin) return needAdmin();
    const id = String(b.chat_id || ""); const g = (await q("SELECT chat_id,title FROM tg_groups WHERE chat_id=$1", [id]))[0]; if (!g) return json({ error: "Group not found" }, 404);
    if (action === "group") { const al = (Array.isArray(b.alerts) ? b.alerts : []).map(String).filter((k) => ALERTS.some((a) => a.k === k && a.group)); await q("UPDATE tg_groups SET alerts=$2 WHERE chat_id=$1", [id, JSON.stringify(al)]); }
    if (action === "group-remove") { await q("DELETE FROM tg_groups WHERE chat_id=$1", [id]); const tok = await T.token(); if (tok) await tg(tok, "leaveChat", { chat_id: id }).catch(() => {}); }
    if (action === "group-test") { const tok = await T.token(); const ok = tok && (await T.send(tok, id, "🔔 Test from ZT-ERP. Alerts for this group are working.", "test", await T.get("site"))); if (!ok) return json({ error: "Telegram did not deliver it. Check that the bot is still in the group." }, 502); }
    return json({ ok: true, ...(await state()) });
  }
  if (action === "daily-now") { if (!admin) return needAdmin(); return json({ ok: true, ...(await T.daily(ms, true, [PUSH().dispatch])) }); }
  if (action === "dues") {
    if (!(admin || userHas(u, "acct.view"))) return json({ ok: true, skipped: true });
    const S = (v, n) => String(v ?? "").slice(0, n);
    const bills = (Array.isArray(b.bills) ? b.bills : []).slice(0, 5000).map((x) => ({ sup: S(x.sup, 120), ref: S(x.ref, 60), due: S(x.due, 10), bal: Math.round((+x.bal || 0) * 100) / 100, plant: S(x.plant, 40) })).filter((x) => x.bal > 0);
    await q("INSERT INTO tg_dues(id,data,at,by_name) VALUES('_',$1,NOW(),$2) ON CONFLICT (id) DO UPDATE SET data=EXCLUDED.data,at=NOW(),by_name=EXCLUDED.by_name", [JSON.stringify({ bills }), me]);
    return json({ ok: true, n: bills.length });
  }
  return json({ error: "Unknown action" }, 400);
}

// ---------- WhatsApp (Meta Cloud API, beside Telegram; switched off until WHATSAPP_ON=on and the keys are on Netlify) ----------
const WA = () => waService(q);
// "Talk to accounts" pressed on a customer message: the accounts people get the usual ERP alert (Telegram / phone pop-up)
async function waAccounts(p, msg) {
  const md = await mastersDoc(); const users = ((md && md.users) || []).filter(Boolean);
  let to = users.filter((u) => u.role !== "Admin" && userHas(u, "acct.view")).map((u) => u.name); if (!to.length) to = users.filter((u) => u.role === "Admin").map((u) => u.name);
  const e = (t) => String(t ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
  const al = [{ k: "wa_acct", to, text: `📞 <b>WhatsApp: talk to accounts</b>\n${e((p && (p.name + (p.ref ? " · " + p.ref : ""))) || msg.name || msg.from)}\n+${e(msg.from)} pressed "Talk to accounts". Please call them.` }];
  await Promise.all([TG().dispatch(al, md).catch(() => 0), PUSH().dispatch(al, md).catch(() => 0)]);
}
async function whatsappApi(me, m, req, url) {
  if (!(await isAdmin(me))) return json({ error: "Only the Admin can see and change WhatsApp" }, 403);
  const W = WA(), c = waCfg();
  const state = async () => {
    const people = await q(`SELECT ${PERSON_COLS} FROM wa_people ORDER BY kind DESC, name LIMIT 2000`);
    const drafts = await q("SELECT id,phone,person_id,tpl,text,by_name,at,ref_coll,ref_id FROM wa_log WHERE status='draft' ORDER BY at DESC LIMIT 100");
    const n = (await q("SELECT (SELECT COUNT(*)::int FROM wa_inbox WHERE NOT seen) AS unseen, (SELECT COUNT(*)::int FROM wa_log WHERE status='failed' AND at > NOW() - interval '7 days') AS failed"))[0];
    const site = (process.env.URL || url.origin).replace(/\/$/, "");
    return { on: c.on, ready: waReady(), missing: waMissing(), version: c.version, hook: site + "/api/whatsapp/hook", hours: waHours(Date.now()),
      people: people.map((p) => ({ ...p, open: waWin(p.last_in, Date.now()) })), drafts, unseen: n.unseen, failed: n.failed,
      templates: Object.entries(WA_TPL).map(([k, t]) => ({ k, label: t.label, kind: t.kind, topics: t.topics, n: t.n, sample: t.sample })), topics: WA_TOPICS, how: WA_HOW };
  };
  if (m === "GET") {
    const part = url.searchParams.get("part");
    if (part === "log") return json({ log: await q("SELECT l.id,l.phone,coalesce(p.name,'') AS name,l.tpl,l.text,l.by_name,l.at,l.status,l.status_at,l.error FROM wa_log l LEFT JOIN wa_people p ON p.id=l.person_id WHERE l.status<>'draft' ORDER BY l.at DESC LIMIT 100") });
    if (part === "inbox") return json({ inbox: await q("SELECT i.id,i.phone,coalesce(p.name,i.name,'') AS name,i.text,i.button,i.at,i.seen,l.text AS answers FROM wa_inbox i LEFT JOIN wa_people p ON p.phone=i.phone LEFT JOIN wa_log l ON l.msg_id=i.ctx AND i.ctx<>'' ORDER BY i.at DESC LIMIT 100") });
    return json(await state());
  }
  const b = await body(req), action = String(b.action || ""), id = +b.id || 0;
  if (action === "save") {
    let p; try { p = personIn(b); } catch (e) { return json({ error: e.message }, 400); }
    const dup = (await q("SELECT id,name FROM wa_people WHERE phone=$1 AND id<>$2", [p.phone, id]))[0]; if (dup) return json({ error: `This number is already in the list for ${dup.name}` }, 400);
    const v = [p.phone, p.name, p.kind, p.ref, JSON.stringify(p.topics), p.agreed_on, p.agreed_how, p.chan, me];
    if (id) await q("UPDATE wa_people SET phone=$1,name=$2,kind=$3,ref=$4,topics=$5,agreed_on=$6,agreed_how=$7,chan=$8,added_by=coalesce(added_by,$9),updated_at=NOW() WHERE id=$10", [...v, id]);
    else await q("INSERT INTO wa_people(phone,name,kind,ref,topics,agreed_on,agreed_how,chan,added_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)", v);
    return json({ ok: true, ...(await state()) });
  }
  if (action === "remove") { await q("DELETE FROM wa_people WHERE id=$1", [id]); return json({ ok: true, ...(await state()) }); }
  if (action === "stop") { await q("UPDATE wa_people SET stopped_at=NOW(),updated_at=NOW() WHERE id=$1 AND stopped_at IS NULL", [id]); return json({ ok: true, ...(await state()) }); }
  // only when the person asked to hear from us again (they said STOP before)
  if (action === "restart") { await q("UPDATE wa_people SET stopped_at=NULL,agreed_on=CURRENT_DATE,agreed_how=$2,updated_at=NOW() WHERE id=$1", [id, String(b.how || "Asked to start again").slice(0, 200)]); return json({ ok: true, ...(await state()) }); }
  if (action === "test") {
    const p = (await q(`SELECT ${PERSON_COLS} FROM wa_people WHERE kind='staff' AND lower(coalesce(ref,''))=lower($1) ORDER BY id LIMIT 1`, [me]))[0];
    if (!p) return json({ error: "Add yourself to the list first (Staff, ERP user " + me + "), with your own mobile and agreement" }, 400);
    const r = await W.send(p, { tpl: "zt_team_task", vals: [p.name, "Test message from ZT-ERP LITE", "TEST", "No action needed"] }, me);
    return r.sent ? json({ ok: true, ...(await state()) }) : json({ error: r.why }, 400);
  }
  if (action === "approve") { const r = await W.approve(id, me); return r.sent ? json({ ok: true, ...(await state()) }) : json({ error: r.why }, 400); }
  if (action === "drop") { await W.drop(id, me); return json({ ok: true, ...(await state()) }); }
  if (action === "seen") { await q("UPDATE wa_inbox SET seen=TRUE WHERE NOT seen"); return json({ ok: true }); }
  return json({ error: "Unknown action" }, 400);
}

// ---------- Phone pop-up notifications (free Web Push from the installed app; same alerts as Telegram) ----------
const PUSH = () => pushService(q);
// alerts for a document written outside /api/sync (employee app): same alerts, same senders
async function notifyDoc(coll, before, after, md, by) { const al = alertsFor(coll, before, after, md, by); if (al.length) await Promise.all([TG().dispatch(al, md).catch((e) => console.error("telegram", e && e.message)), PUSH().dispatch(al, md).catch((e) => console.error("push", e && e.message))]); }
// "Remind" on a slow approval (owner 2026-12-06): pop-up (and Telegram, when on) to whoever has the document now, at most once in 20 hours.
// who: { name, admin } for an ERP user, { emp } for an employee in MY ZT. Answers the names reminded and how many phones got it.
async function remindRun(coll, id, who, by) {
  coll = String(coll || ""); id = String(id ?? "").slice(0, 80);
  if (!REMIND_COLLS.includes(coll) || !id) return json({ error: "Not found" }, 404);
  const r = (await q("SELECT data FROM records WHERE coll=$1 AND id=$2 AND NOT deleted", [coll, id]))[0];
  const last = (await q("SELECT at FROM reminders WHERE coll=$1 AND id=$2", [coll, id]))[0];
  const why = remindCheck(coll, r && r.data, who, last ? new Date(last.at).toISOString() : "");
  if (why) return json({ error: why }, why === "Not found" ? 404 : 400);
  const md = await mastersDoc(); const al = remindAlerts(coll, r.data, md, by);
  if (!al.length) return json({ error: "Nobody to remind: no approver is set for it. Ask the Admin." }, 400);
  const [, sent] = await Promise.all([TG().dispatch(al, md).catch(() => 0), PUSH().dispatch(al, md).catch(() => 0)]);
  await q("INSERT INTO reminders(coll,id,at,by_name) VALUES($1,$2,NOW(),$3) ON CONFLICT (coll,id) DO UPDATE SET at=NOW(),by_name=EXCLUDED.by_name,n=reminders.n+1", [coll, id, String(by || "").slice(0, 80)]);
  return json({ ok: true, to: [...new Set(al.flatMap((a) => a.to))], sent: +sent || 0, at: new Date().toISOString() });
}
const remindsRecent = async () => q("SELECT coll,id,at FROM reminders WHERE at > NOW() - INTERVAL '20 hours'");
let help; const HELP = () => (help = help || helpApi({ q, HIST, json, body }));
// ERP pauses over 1 s sent by each browser (netlify/frz.mjs), read by the Admin / Director
let frzF; const FRZ = () => (frzF = frzF || frzApi({ q, json, body, todayIST }));
let ess; const ESS = () => (ess = ess || essApi({ q, HIST, json, body, remind: remindRun, reminds: remindsRecent, hashPass, checkPass, sha, randomBytes, randomInt, mastersDoc, notify: notifyDoc, todayIST, help: HELP }));
// ---------- email from each person's own mailbox (Users & rights email). One-time setup: their app password ----------
let mailSeal = null;
async function mailSealer() {
  if (mailSeal) return mailSeal;
  let sec = process.env.MAIL_SECRET || "";
  if (!sec) {
    const r = await q("SELECT v FROM mail_settings WHERE k='key'");
    if (r[0]) sec = r[0].v; else { const k = randomBytes(32).toString("hex"); await q("INSERT INTO mail_settings(k,v) VALUES('key',$1) ON CONFLICT (k) DO NOTHING", [k]); sec = (await q("SELECT v FROM mail_settings WHERE k='key'"))[0].v; }
  }
  return (mailSeal = sealer(sec));
}
// ---------- passwords the Admin can read (Logins tab, owner 2026-12-19): never for an admin login ----------
let pwSeal = null;
async function pwSealer() {
  if (pwSeal) return pwSeal;
  let r = await q("SELECT v FROM mail_settings WHERE k='pwkey'");
  if (!r[0]) { await q("INSERT INTO mail_settings(k,v) VALUES('pwkey',$1) ON CONFLICT (k) DO NOTHING", [randomBytes(32).toString("hex")]); r = await q("SELECT v FROM mail_settings WHERE k='pwkey'"); }
  return (pwSeal = sealer("login-pw:" + r[0].v));
}
// admins = Admin job or the Users & rights right (same as isAdmin), plus the owner while nobody is Admin
async function adminNames() {
  const ms = await mastersDoc(); const s = new Set(((ms && ms.users) || []).filter((u) => u && (u.role === "Admin" || (Array.isArray(u.rights) && u.rights.includes(ADMIN_RIGHT)))).map((u) => u.name));
  if (!s.size) { const o = await ownerName(); if (o) s.add(o); }
  return s;
}
async function keepPass(name, p) {
  try { const v = (await adminNames()).has(name) ? "" : (await pwSealer()).seal(String(p)); await q("UPDATE logins SET pass_seen=$2 WHERE name=$1", [name, v]); }
  catch (e) { console.error("keepPass", e && e.message); }
}
async function loginPasswords(me) {
  if (!(await isAdmin(me))) return json({ error: "Only the Admin can see passwords" }, 403);
  const A = await adminNames(); const S = await pwSealer(); const pw = {};
  for (const r of await q("SELECT name,pass_seen FROM logins")) { if (A.has(r.name) || !r.pass_seen) continue; try { pw[r.name] = S.open(r.pass_seen); } catch { /* sealed with another key */ } }
  console.log("login passwords shown to", me);
  return json({ pw, admins: [...A] });
}
const mxOf = async (email) => { const d = String(email).split("@")[1]; if (!d) return []; try { return (await Promise.race([dns.resolveMx(d), new Promise((_, j) => setTimeout(() => j(new Error("timeout")), 3000))])).map((x) => x.exchange); } catch { return []; } };
const smtpOf = (a, pass) => nodemailer.createTransport({ host: a.host, port: a.port, secure: a.secure, requireTLS: !a.secure, auth: { user: a.login, pass }, connectionTimeout: 9000, greetingTimeout: 9000, socketTimeout: 20000 });
async function mailApi(me, m, req) {
  // one mailbox per email address (a person's own, or a department's like purchase@). Everyone whose email in Users & rights is that address sends from it.
  const ms = await mastersDoc(); const users = ((ms && ms.users) || []).filter(Boolean);
  const u = users.find((x) => x.name === me) || {}; const myEmail = String(u.email || "").trim(); const admin = await isAdmin(me);
  const lc = (e) => String(e || "").trim().toLowerCase();
  const row = async (e) => (e ? (await q("SELECT email,service,host,port,secure,login,pass_enc,set_by,verified_at,last_sent_at FROM mail_accounts WHERE email=$1", [lc(e)]))[0] || null : null);
  const pub = (a) => a ? { email: a.email, service: a.service, host: a.host, port: a.port, setBy: a.set_by, at: a.verified_at, lastSent: a.last_sent_at, savesSent: savesSent(a.host) } : null;
  const state = async () => { const a = await row(myEmail);
    const out = { email: myEmail, ready: !!a, account: pub(a), admin, guess: myEmail ? guessService(myEmail, await mxOf(myEmail)) : "", services: SERVICE_LIST,
      sharedWith: myEmail ? users.filter((x) => x.name !== me && lc(x.email) === lc(myEmail)).map((x) => x.name) : [] };
    if (admin) { const set = new Map((await q("SELECT email,set_by,verified_at,last_sent_at FROM mail_accounts")).map((r) => [r.email, r])); const by = new Map();
      for (const x of users) { const e = lc(x.email); if (!EMAIL_RE.test(e)) continue; if (!by.has(e)) by.set(e, []); by.get(e).push(x.name); }
      out.mailboxes = [...by].map(([e, names]) => ({ email: e, users: names, ready: set.has(e), setBy: set.get(e)?.set_by || "", lastSent: set.get(e)?.last_sent_at || null })).sort((a, b) => b.users.length - a.users.length || a.email.localeCompare(b.email)); }
    return out; };
  if (m === "GET") return json(await state());
  const b = await body(req); const action = String(b.action || "");
  // which mailbox: your own; the Admin may set up any address that is in Users & rights (e.g. purchase@ for the purchase team)
  const target = () => { const e = lc(b.email || myEmail); if (e !== lc(myEmail) && !(admin && users.some((x) => lc(x.email) === e))) return null; return e; };
  if (action === "remove") { const e = target(); if (e === null) return json({ error: "Only the Admin can change another mailbox" }, 403);
    const a = await row(e); if (a && !admin && a.set_by !== me && lc(myEmail) !== e) return json({ error: "Only the Admin can remove it" }, 403);
    await q("DELETE FROM mail_accounts WHERE email=$1", [e]); return json(await state()); }
  if (action === "save") {
    const e = target(); if (e === null) return json({ error: "Only the Admin can set up another mailbox" }, 403);
    if (!EMAIL_RE.test(e)) return json({ error: "Your email is not in Users & rights yet. Ask the Admin to add it, then set up again." }, 400);
    const pass = String(b.pass || "").replace(/\s+/g, ""); if (pass.length < 4) return json({ error: "Paste the app password" }, 400);
    const service = String(b.service ?? (guessService(e, await mxOf(e)))).slice(0, 20);
    const custom = b.host ? { host: String(b.host).slice(0, 120), port: +b.port || 465 } : {};
    if (custom.host && !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(custom.host)) return json({ error: "The SMTP server should look like mail.yourcompany.com" }, 400);
    if (custom.port && ![25, 465, 587, 2525].includes(custom.port)) return json({ error: "The port is usually 465 or 587" }, 400);
    const login = String(b.login || e).trim().slice(0, 200);
    let last = null;
    for (const c of smtpCandidates(e, service, custom)) {
      const a = { ...c, login };
      try { await smtpOf(a, pass).verify(); const enc = (await mailSealer()).seal(pass);
        await q("INSERT INTO mail_accounts(email,service,host,port,secure,login,pass_enc,set_by,verified_at,updated_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,NOW(),NOW()) ON CONFLICT (email) DO UPDATE SET service=EXCLUDED.service,host=EXCLUDED.host,port=EXCLUDED.port,secure=EXCLUDED.secure,login=EXCLUDED.login,pass_enc=EXCLUDED.pass_enc,set_by=EXCLUDED.set_by,verified_at=NOW(),updated_at=NOW()", [e, service, a.host, a.port, a.secure, login, enc, me]);
        if (b.test !== false) { try { await smtpOf(a, pass).sendMail({ from: fromLine(me, e), to: e, subject: "ZT-ERP LITE: this mailbox is set up", text: `Hello,\n\n${me} set up ${e} in ZT-ERP LITE. POs, invoices, challans and quotations sent from the ERP by ${users.filter((x) => lc(x.email) === e).map((x) => x.name).join(", ") || me} will now go from this address.\n\nZT-ERP LITE` }); } catch (err) { console.error("mail test", err && err.message); } }
        return json({ ok: true, ...(await state()) });
      } catch (err) { last = err; if (/535|534|auth|credentials|password/i.test(String(err && (err.response || err.message)))) break; }
    }
    return json({ error: smtpWhy(last, service) }, 400);
  }
  if (action === "send") {
    if (!EMAIL_RE.test(myEmail)) return json({ error: "Your email is not in Users & rights yet. Ask the Admin to add it.", setup: true }, 400);
    const a = await row(myEmail);
    if (!a) return json({ error: `${myEmail} is not set up for sending yet (✉ My email at the top)`, setup: true }, 400);
    const c = cleanSend(b); if (c.error) return json({ error: c.error }, 400);
    let pass; try { pass = (await mailSealer()).open(a.pass_enc); } catch { return json({ error: "The saved mailbox password can no longer be read. Set it up again.", setup: true }, 400); }
    const bcc = c.copyMe && !savesSent(a.host) ? [myEmail] : [];
    const log = (ok, err) => q("INSERT INTO mail_log(name,from_email,to_list,cc_list,subject,doc_type,doc_no,party,ok,error) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)", [me, a.email, c.to.join(", "), c.cc.join(", "), c.subject, c.doc.type, c.doc.no, c.doc.party, ok, err || null]).catch(() => {});
    try {
      const info = await smtpOf(a, pass).sendMail({ from: fromLine(me, a.email), replyTo: a.email, to: c.to, cc: c.cc.length ? c.cc : undefined, bcc: bcc.length ? bcc : undefined, subject: c.subject, text: c.text,
        attachments: c.files.map((f) => ({ filename: f.filename, content: Buffer.from(f.b64, "base64"), contentType: "application/pdf" })) });
      await q("UPDATE mail_accounts SET last_sent_at=NOW() WHERE email=$1", [a.email]); await log(true);
      return json({ ok: true, from: a.email, to: c.to, cc: c.cc, id: info && info.messageId });
    } catch (e) { const why = smtpWhy(e, a.service); console.error("mail send", e && e.message); await log(false, why); return json({ error: why }, 502); }
  }
  if (action === "log") {
    const t = String(b.type || "").slice(0, 20), n = String(b.no || "").slice(0, 60);
    return json({ sent: await q("SELECT name,from_email,to_list,cc_list,ok,at FROM mail_log WHERE doc_type=$1 AND doc_no=$2 ORDER BY at DESC LIMIT 20", [t, n]) });
  }
  return json({ error: "Unknown action" }, 400);
}

async function pushApi(me, m, req, url) {
  const P = PUSH(); const admin = await isAdmin(me); const ms = await mastersDoc(); const u = ((ms && ms.users) || []).find((x) => x && x.name === me) || { name: me, role: admin ? "Admin" : "" };
  const state = async () => {
    const K = await P.keys(); const p = (await q("SELECT prefs FROM push_prefs WHERE name=$1", [me]))[0]; const el = eligible(u);
    const devices = (await q("SELECT endpoint,device,created_at,last_ok_at FROM push_subs WHERE name=$1 ORDER BY created_at", [me])).map((r) => ({ id: sha(r.endpoint).slice(0, 16), device: r.device, at: r.created_at, ok: r.last_ok_at }));
    const out = { publicKey: K.publicKey, devices, alerts: ALERT_INFO.filter((a) => el.includes(a.k)).map((a) => ({ ...a, on: wants(u, p && p.prefs, a.k) })),
      any: (await q("SELECT COUNT(*)::int AS n FROM push_subs"))[0].n > 0 };
    if (admin) out.people = await q("SELECT name,COUNT(*)::int AS n,MAX(created_at) AS at FROM push_subs GROUP BY name ORDER BY name");
    return out;
  };
  if (m === "GET") return json(await state());
  const b = await body(req); const action = String(b.action || "");
  if (action === "subscribe") {
    if (!subOk(b.sub)) return json({ error: "This browser gave a notification address the ERP does not accept. Use Chrome, Safari, Edge or Firefox." }, 400);
    const site = (process.env.URL || url.origin).replace(/\/$/, ""); if (/^https:\/\//.test(site)) await P.set("site", site);
    const dev = deviceName(req.headers.get("user-agent")).slice(0, 60);
    await q("INSERT INTO push_subs(endpoint,name,keys,device) VALUES($1,$2,$3,$4) ON CONFLICT (endpoint) DO UPDATE SET name=EXCLUDED.name,keys=EXCLUDED.keys,device=EXCLUDED.device,fails=0",
      [b.sub.endpoint, me, JSON.stringify({ p256dh: b.sub.keys.p256dh, auth: b.sub.keys.auth }), dev]);
    await q("DELETE FROM push_subs WHERE name=$1 AND endpoint NOT IN (SELECT endpoint FROM push_subs WHERE name=$1 ORDER BY created_at DESC LIMIT 8)", [me]);
    return json({ ok: true, ...(await state()) });
  }
  if (action === "unsubscribe") {
    if (b.endpoint) await q("DELETE FROM push_subs WHERE name=$1 AND endpoint=$2", [me, String(b.endpoint)]);
    else if (b.id) { const rows = await q("SELECT endpoint FROM push_subs WHERE name=$1", [me]); for (const r of rows) if (sha(r.endpoint).slice(0, 16) === String(b.id)) await q("DELETE FROM push_subs WHERE endpoint=$1", [r.endpoint]); }
    return json({ ok: true, ...(await state()) });
  }
  if (action === "prefs") {
    const p = {}; const el = eligible(u); Object.entries(b.prefs || {}).forEach(([k, v]) => { if (el.includes(k)) p[k] = !!v; });
    await q("INSERT INTO push_prefs(name,prefs) VALUES($1,$2) ON CONFLICT (name) DO UPDATE SET prefs=EXCLUDED.prefs", [me, JSON.stringify(p)]); return json({ ok: true, ...(await state()) });
  }
  if (action === "test") {
    const rows = await q("SELECT endpoint,keys FROM push_subs WHERE name=$1" + (b.endpoint ? " AND endpoint=$2" : ""), b.endpoint ? [me, String(b.endpoint)] : [me]);
    if (!rows.length) return json({ error: "Turn on notifications on this phone first" }, 400);
    const K = await P.keys(), subj = await P.subject();
    const pl = pushPayload("test", `🔔 <b>Test from ZT-ERP</b>\nPop-up alerts are working for ${me}.`, { tag: "test" });
    const ok = (await Promise.all(rows.map((r) => P.send(r, pl, K, subj)))).filter(Boolean).length;
    return ok ? json({ ok: true, sent: ok }) : json({ error: "The phone's notification service did not accept it. Turn notifications off and on again on this phone." }, 502);
  }
  return json({ error: "Unknown action" }, 400);
}

// records a person may not see (salaries, advances, feedback, payout) go to their browser as deleted
async function hideRows(rows, me) {
  if (!rows.some((r) => PRIVATE[r.coll])) return rows;
  const u = await profile(me); const pl = (r) => (r.data && r.data.plant) || "P1";
  const poutPl = (r) => (r.data && r.data.plant) || (/^(?:set-)?(P\d+)/.exec(String(r.id || "")) || [])[1] || "P1";
  const boss = u && (u.role === "Admin" || u.role === "Director");
  // the running month's estimate: everyone else gets only whether the sales target is reached (ERP Home celebration, owner 2026-12-31)
  return rows.map((r) => (r.coll === "pout" && !boss && /^est-/.test(String(r.id || "")) && r.data && !r.deleted ? { ...r, data: estLite(r) } : r.coll === "pout" && !boss ? ((hrHasIn(u, "sal.view", poutPl(r)) || hrHasIn(u, "sal.edit", poutPl(r))) && poutLite(r) ? { ...r, data: poutLite(r) } : { ...r, data: null, deleted: true }) : PRIVATE[r.coll] && !hrHasIn(u, PRIVATE[r.coll].view, pl(r)) && !hrHasIn(u, PRIVATE[r.coll].edit, pl(r)) && !(PRIVATE[r.coll].hod && r.data && r.data.hod === me) && !(PRIVATE[r.coll].dir && u && u.role === "Director") && !(r.coll === "adv" && r.data && (u && u.role === "Director" || ["Approved", "Paid", "Closed"].includes(r.data.status) && acctIn(u, pl(r)))) ? { ...r, data: null, deleted: true } : r));
}
// changes after $1 for the regular check (p=1). A record of at least $3 bytes (stored size) that the browser had at $1 comes as base (rev of
// that version) + patch (top-level fields now different) + apatch (a list field that is a list in both: its new length n and only the
// items that differ, s = { index: item }; a plan step marked done sends that one step, a new log line only that line) + drop (fields gone); anything else (new, deleted, small, private $4, or no earlier
// version kept) comes whole as before.
const PATCH_MIN = 1500;
export const SYNC_PATCH = `SELECT r.coll, r.id, r.deleted, r.rev::bigint AS rev, r.created_rev::bigint AS created_rev,
    CASE WHEN o.ok THEN NULL ELSE r.data END AS data, CASE WHEN o.ok THEN h.rev END AS base,
    CASE WHEN o.ok THEN (SELECT COALESCE(jsonb_object_agg(e.key, e.value), '{}'::jsonb) FROM jsonb_each(r.data) e WHERE (h.data -> e.key) IS DISTINCT FROM e.value
      AND NOT (jsonb_typeof(e.value) = 'array' AND jsonb_typeof(h.data -> e.key) = 'array')) END AS patch,
    CASE WHEN o.ok THEN (SELECT jsonb_object_agg(e.key, jsonb_build_object('n', jsonb_array_length(e.value), 's',
        (SELECT COALESCE(jsonb_object_agg((a.i - 1)::text, a.v), '{}'::jsonb) FROM jsonb_array_elements(e.value) WITH ORDINALITY a(v, i) WHERE (h.data -> e.key -> (a.i::int - 1)) IS DISTINCT FROM a.v)))
      FROM jsonb_each(r.data) e WHERE (h.data -> e.key) IS DISTINCT FROM e.value AND jsonb_typeof(e.value) = 'array' AND jsonb_typeof(h.data -> e.key) = 'array') END AS apatch,
    CASE WHEN o.ok THEN (SELECT COALESCE(jsonb_agg(k), '[]'::jsonb) FROM jsonb_object_keys(h.data) k WHERE NOT (r.data ? k)) END AS drop
  FROM records r
  LEFT JOIN LATERAL (SELECT x.rev, x.data, x.deleted FROM record_history x WHERE x.coll = r.coll AND x.id = r.id AND x.rev <= $1
      AND NOT r.deleted AND r.coll <> ALL($4) AND jsonb_typeof(r.data) = 'object' AND pg_column_size(r.data) >= $3 ORDER BY x.rev DESC LIMIT 1) h ON TRUE
  CROSS JOIN LATERAL (SELECT (h.rev IS NOT NULL AND NOT h.deleted AND jsonb_typeof(h.data) = 'object') AS ok) o
  WHERE r.rev > $1 AND r.coll <> ALL($2) ORDER BY r.rev`;

export default async (req, context) => {
  const url = new URL(req.url); const path = url.pathname.replace(/^\/api\/?/, "").replace(/\/$/, ""); const m = req.method;
  try {
    if (path === "status" && m === "GET") { const r = await q("SELECT COUNT(*)::int AS n FROM logins"); return json({ ok: true, needsSetup: r[0].n === 0 }); }

    if (path === "setup" && m === "POST") {
      const { name, password, masters } = await body(req); const n = normName(name);
      if (!n || String(password || "").length < 6) return json({ error: "Enter a name and a password of at least 6 characters" }, 400);
      const c = await q("SELECT COUNT(*)::int AS n FROM logins"); if (c[0].n > 0) return json({ error: "Setup is already done. Log in instead." }, 409);
      await q("INSERT INTO logins(name,pass_hash) VALUES($1,$2)", [n, hashPass(password)]);
      const md = masters && typeof masters === "object" ? masters : { users: [], depts: [], projects: [] };
      md.users = (md.users || []).filter((u) => u.name !== n); md.users.unshift({ name: n, dept: "", role: "Admin" });
      await q(HIST("INSERT INTO records(coll,id,data,rev,created_rev,updated_by) VALUES('masters','_',$1,nextval('rev_seq'),currval('rev_seq'),$2) ON CONFLICT (coll,id) DO UPDATE SET data=EXCLUDED.data,deleted=FALSE,rev=EXCLUDED.rev,updated_at=NOW(),updated_by=EXCLUDED.updated_by"), [JSON.stringify(md), n]);
      return json({ token: await newSession(n), name: n });
    }

    // forgot password: email a 6-digit code (Gmail app password in ZPO_SMTP_USER / ZPO_SMTP_PASS)
    if (path === "forgot" && m === "POST") {
      const generic = { ok: true, message: "If this name has an email on file, a code has been sent. Check your inbox (and spam)." };
      const { name } = await body(req); const n = normName(name); if (!n) return json({ error: "Enter your name" }, 400);
      if (!process.env.ZPO_SMTP_USER || !process.env.ZPO_SMTP_PASS) return json({ error: "Email is not set up yet. Ask the Admin to reset your password." }, 503);
      const lg = await q("SELECT name FROM logins WHERE lower(name)=lower($1) AND active", [n]); if (!lg[0]) return json(generic);
      const u = await profile(lg[0].name); const to = u && String(u.email || "").trim();
      if (!to || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return json(generic);
      const last = await q("SELECT 1 FROM reset_codes WHERE name=$1 AND sent_at>NOW()-interval '60 seconds'", [lg[0].name]);
      if (last[0]) return json({ error: "A code was just sent. Wait a minute before asking again." }, 429);
      const code = String(randomInt(0, 1000000)).padStart(6, "0");
      await q("INSERT INTO reset_codes(name,code_hash,expires_at,tries,sent_at) VALUES($1,$2,NOW()+interval '10 minutes',0,NOW()) ON CONFLICT (name) DO UPDATE SET code_hash=EXCLUDED.code_hash,expires_at=EXCLUDED.expires_at,tries=0,sent_at=NOW()", [lg[0].name, sha(code)]);
      try {
        const tr = nodemailer.createTransport({ host: process.env.ZPO_SMTP_HOST || "smtp.gmail.com", port: +(process.env.ZPO_SMTP_PORT || 465), secure: +(process.env.ZPO_SMTP_PORT || 465) === 465, ignoreTLS: !!process.env.ZPO_SMTP_PLAIN, auth: { user: process.env.ZPO_SMTP_USER, pass: process.env.ZPO_SMTP_PASS } });
        await tr.sendMail({ from: `"ZT-ERP LITE" <${process.env.ZPO_SMTP_USER}>`, to, subject: `ZT-ERP LITE password code: ${code}`,
          text: `Hello ${lg[0].name},\n\nYour code to reset your ZT-ERP LITE password is ${code}.\nIt works for 10 minutes. If you did not ask for this, ignore this email.\n\nZoom Technologies` });
      } catch (e) { console.error("mail", e && e.message); return json({ error: "Could not send the email. Ask the Admin to reset your password." }, 502); }
      return json(generic);
    }

    if (path === "reset" && m === "POST") {
      const { name, code, password } = await body(req); const n = normName(name);
      if (String(password || "").length < 6) return json({ error: "Password must be at least 6 characters" }, 400);
      const r = await q("SELECT r.name,r.code_hash,r.tries,r.expires_at>NOW() AS live FROM reset_codes r WHERE lower(r.name)=lower($1)", [n]);
      const row = r[0]; const bad = () => json({ error: "That code is wrong or has expired. Ask for a new code." }, 400);
      if (!row || !row.live || row.tries >= 5) return bad();
      if (sha(String(code || "").trim()) !== row.code_hash) { await q("UPDATE reset_codes SET tries=tries+1 WHERE name=$1", [row.name]); await new Promise((s) => setTimeout(s, 600)); return bad(); }
      await q("UPDATE logins SET pass_hash=$2 WHERE name=$1", [row.name, hashPass(password)]);
      await keepPass(row.name, password);
      await q("DELETE FROM sessions WHERE name=$1", [row.name]); await q("DELETE FROM reset_codes WHERE name=$1", [row.name]);
      return json({ ok: true });
    }

    if (path === "login" && m === "POST") {
      const { name, password } = await body(req); const n = normName(name);
      const r = await q("SELECT name,pass_hash,active,pass_seen FROM logins WHERE lower(name)=lower($1)", [n]);
      if (!r[0] || !r[0].active || !checkPass(String(password || ""), r[0].pass_hash)) { await new Promise((s) => setTimeout(s, 600)); return json({ error: "Wrong name or password" }, 401); }
      if (!r[0].pass_seen) await keepPass(r[0].name, password); // logins made before 2026-12-19: kept at their next login
      return json({ token: await newSession(r[0].name), name: r[0].name, ...(isShopPc(await profile(r[0].name)) ? { floor: true } : {}) });
    }

    // Tally sync program (accounts PC): signs in with its own sync key, not a user login. It can only write the read-only Tally copy.
    if (path === "tally/ledgers" && m === "POST") {
      const k = await syncKey(req);
      if (!k) { await new Promise((s) => setTimeout(s, 600)); return json({ error: "This sync key is not valid (wrong, or stopped by the Admin). Make a new key in ZT-ERP LITE > Tally sync > Setup." }, 401); }
      const b = await body(req); if (!b || !Array.isArray(b.parties)) return json({ error: "Bad request" }, 400);
      return await tallyLedgersPush(b, k.label);
    }
    if ((path === "tally/push" || path === "tally/ping") && m === "POST") {
      const k = await syncKey(req);
      if (!k) { await new Promise((s) => setTimeout(s, 600)); return json({ error: "This sync key is not valid (wrong, or stopped by the Admin). Make a new key in ZT-ERP LITE > Tally sync > Setup." }, 401); }
      if (path === "tally/ping") return json({ ok: true, label: k.label });
      const b = await body(req); if (!b || !Array.isArray(b.companies)) return json({ error: "Bad request" }, 400);
      return json(await tallyPush(b, k.label));
    }

    if (path === "gsheet/push" && m === "POST") {
      if (Number(req.headers.get("content-length") || 0) > GS_MAX.bytes) return json({ error: "The sheet is too big to send (over 5 MB). Hide tabs the ERP does not need." }, 413);
      const k = await syncKey(req, "gsheet");
      if (!k) { await new Promise((s) => setTimeout(s, 600)); return json({ error: "This sheet key is not valid (wrong, or stopped by the Admin). Make a new one in ZT-ERP LITE > Import old data > Google Sheet link." }, 401); }
      const b = await body(req); if (!b || !Array.isArray(b.tabs)) return json({ error: "Bad request" }, 400);
      return await gsheetPush(b, k.label);
    }

    // WhatsApp (Meta Cloud API): Meta's first check (GET) and messages / delivery updates signed with the app secret (POST). Only while WhatsApp is on.
    if (path === "whatsapp/hook" && (m === "GET" || m === "POST")) { if (!waOn()) return json({ error: "Not found" }, 404); try { return await WA().hook(req, waAccounts); } catch (e) { console.error("wa hook", e && e.message); return json({ ok: false }, 500); } }
    // Telegram calls this with its own secret header (set when the Admin saved the bot token)
    if (path === "telegram/hook" && m === "POST" && telegramOn()) { try { return await tgHook(req); } catch (e) { console.error("tg hook", e && e.message); return json({ ok: true }); } }

    // any save marks "data written" (Blobs, not the database), so the alerts and the phone app know something may be new (netlify/wake.mjs)
    if (m !== "GET" && m !== "HEAD" && m !== "OPTIONS" && path !== "sync/full") { const w = markWrite(); if (context && typeof context.waitUntil === "function") context.waitUntil(w); }
    // the MY ZT Android app asks every ~15 minutes, all night: when nothing was written for a while it gets "nothing new" without waking the database
    if (path === "ess/news" && m === "GET" && url.searchParams.get("ch") !== "web" && /^Bearer \S+/.test(req.headers.get("authorization") || "")) {
      const W = await wakeState(); if (W && appQuiet(Date.now(), W.w, W.run)) return json({ items: [] });
    }
    // employee self-service app: its own sign-in (mobile / code + PIN) and only the employee's own data
    if (path.startsWith("ess/")) return await ESS().emp(path, m, req, url);

    const me = await auth(req);
    if (!me) return json({ error: "Please log in" }, 401);
    // a shared department PC login (job "Shop PC") reaches only the shop floor page: never the ERP data
    { const u = await profile(me); if (isShopPc(u)) { if (path.startsWith("floor/")) return await ESS().shop(u, path, m, req, url);
        if (path === "logout" && m === "POST") { const t = (req.headers.get("authorization") || "").slice(7); await q("DELETE FROM sessions WHERE token_hash=$1", [sha(t)]); return json({ ok: true }); }
        return json({ error: "This is a shop PC login: open the shop floor page", floor: true }, 403); } }
    if (path === "esslogins" && (m === "GET" || m === "POST")) return await ESS().logins(me, m, req);
    // Help: answers added by the Admin, and questions nobody found an answer for (only the Admin reads them)
    if (path === "help" && (m === "GET" || m === "POST")) return await HELP().erp(me, await isAdmin(me), m, req);
    if (path === "frz" && (m === "GET" || m === "POST")) { const u = m === "GET" ? await profile(me) : null; return await FRZ()(me, m === "GET" && ((await isAdmin(me)) || !!(u && u.role === "Director")), m, req); }
    if (path === "remind" && m === "GET") return json({ reminds: await remindsRecent() });
    if (path === "remind" && m === "POST") {
      const b = await body(req), u = await profile(me), admin = (await isAdmin(me)) || !!(u && u.role === "Director"), R = { leaves: "lv.edit", adv: "adv.edit", kz: "kz.edit" }[String(b.coll || "")];
      return await remindRun(b.coll, b.id, { name: me, admin, hr: !!(R && u && userHas(u, R)) }, me);
    }
    if (path === "kz" && m === "POST") return await ESS().kzNew(me, req);
    // Dashboard > Employees: MY ZT score and rank of every employee (Admin, Director, eff.all; HOD = own team)
    if (path === "empranks" && m === "GET") return await ESS().ranks(await profile(me) || { name: me }, await isAdmin(me), url);
    // a kaizen photo for the ERP pages (any logged-in user: kaizens are shown to everyone)
    if (path === "kzimg" && m === "GET") { const id = String(url.searchParams.get("id") || ""); if (!/^\d+\|(a|b)$/.test(id)) return json({ error: "Not found" }, 404); const r = await q("SELECT data FROM records WHERE coll='kzimg' AND id=$1 AND NOT deleted", [id]); return json({ img: r[0] ? r[0].data.img || "" : "" }); }

    // a photo of a machine problem (optional, when reporting a breakdown): saved first, then the request carries its key in "img"
    if (path === "mrimg" && m === "POST") { const b = await body(req); if (!imgOk(b && b.img) && !pdfOk(b && b.img)) return json({ error: "That file could not be sent. Try a smaller JPG, PNG, PDF or Excel file (up to 3 MB)." }, 400);
      const id = mrImgId(); await q(HIST("INSERT INTO records(coll,id,data,deleted,rev,created_rev,updated_by) VALUES('mrimg',$1,$2,FALSE,nextval('rev_seq'),currval('rev_seq'),$3)"), [id, JSON.stringify({ img: b.img, plant: String(b.plant || "P1").slice(0, 10), at: new Date().toISOString(), by: me }), me]); return json({ id }); }
    // a photo sent with anonymous feedback: only someone who may see that feedback (fb.view / fb.edit in its plant, Admin, Director); written only by the phone app
    if (path === "fbimg" && m === "GET") { const id = String(url.searchParams.get("id") || ""); if (!FBIMG_RE.test(id)) return json({ error: "Not found" }, 404); const r = await q("SELECT data FROM records WHERE coll='fbimg' AND id=$1 AND NOT deleted", [id]);
      const d = r[0] ? r[0].data : null; if (!d) return json({ img: "" }); const u = await profile(me); if (!(await isAdmin(me)) && !hrHasIn(u, "fb.view", d.plant || "P1") && !hrHasIn(u, "fb.edit", d.plant || "P1")) return json({ error: "Only HR, the Director or the Admin can see feedback" }, 403);
      return json({ img: d.img || "" }); }
    if (path === "mrimg" && m === "GET") { const id = String(url.searchParams.get("id") || ""); if (!MRIMG_RE.test(id)) return json({ error: "Not found" }, 404); const r = await q("SELECT data FROM records WHERE coll='mrimg' AND id=$1 AND NOT deleted", [id]); return json({ img: r[0] ? r[0].data.img || "" : "" }); }

    if (path === "logout" && m === "POST") { const t = (req.headers.get("authorization") || "").slice(7); await q("DELETE FROM sessions WHERE token_hash=$1", [sha(t)]); return json({ ok: true }); }

    // whole records the browser could not patch (it did not hold the version a patch was made against)
    if (path === "sync/full" && m === "POST") {
      const b = await body(req); const keys = (Array.isArray(b.keys) ? b.keys : []).slice(0, 500).filter((k) => k && COLLS.has(String(k.coll || "")) && !NOSYNC.includes(String(k.coll)) && k.id != null);
      if (!keys.length) return json({ records: [] });
      const rows = await q("SELECT r.coll,r.id,r.data,r.deleted,r.rev,r.created_rev FROM records r JOIN unnest($1::text[],$2::text[]) AS k(coll,id) ON r.coll=k.coll AND r.id=k.id", [keys.map((k) => String(k.coll)), keys.map((k) => String(k.id))]);
      return json({ records: (await hideRows(rows, me)).map((r) => ({ ...r, rev: Number(r.rev), created_rev: Number(r.created_rev) })) });
    }

    if (path === "sync" && m === "GET") {
      await repairAdmin(me);
      // since must be a number: "since=NaN" (a page whose rev had gone bad) used to read as 0 and sent the WHOLE database, every 45 s, to each
      // such page (2026-12-20 4-9 PM: 545 calls, 10 GB, up to 200 s each, the database at full size; Netlify bill). Now it is refused.
      const sinceQ = url.searchParams.get("since"); if (sinceQ !== null && !/^\d{1,15}$/.test(sinceQ)) return json({ error: "Bad request: since" }, 400);
      const since = Math.max(0, parseInt(sinceQ || "0", 10) || 0);
      // limit: the browser loads everything in pages (a few MB each), so the answer never grows past the size and time limits of a function
      const limit = Math.min(20000, Math.max(0, parseInt(url.searchParams.get("limit") || "0", 10) || 0));
      // upto: only records up to this rev, so the browser can load several pages at the same time (see plan below)
      const upto = Math.max(0, parseInt(url.searchParams.get("upto") || "0", 10) || 0);
      // p=1 (the open page's regular check, not the start-up load): a big record that changed is sent as only its changed top-level
      // fields (patch) against the version the browser already has (the newest one at or before since, from record_history), worked
      // out inside the database, so neither the database nor the browser moves the whole record again (a plan with its undo copies is
      // ~100 KB; marking one step done changed a few KB). The browser checks it holds exactly that version (base) or asks sync/full.
      const patch = url.searchParams.get("p") === "1" && !limit && !upto;
      let rows = patch ? (await q(SYNC_PATCH, [since, NOSYNC, PATCH_MIN, Object.keys(PRIVATE)])).map((r) => (r.base == null ? { coll: r.coll, id: r.id, data: r.data, deleted: r.deleted, rev: r.rev, created_rev: r.created_rev } : { coll: r.coll, id: r.id, deleted: false, rev: r.rev, created_rev: r.created_rev, base: Number(r.base), patch: r.patch, apatch: r.apatch || undefined, drop: r.drop.length ? r.drop : undefined }))
        : await q("SELECT coll,id,data,deleted,rev,created_rev FROM records WHERE rev>$1 AND coll<>ALL($2)" + (upto ? " AND rev<=$3" : "") + " ORDER BY rev" + (limit ? " LIMIT " + limit : ""), upto ? [since, NOSYNC, upto] : [since, NOSYNC]);
      rows = await hideRows(rows, me);
      const top = await q("SELECT COALESCE(MAX(rev),0)::bigint AS r FROM records");
      const logins = await q("SELECT name,active FROM logins");
      const out = { me, rev: Number(top[0].r), records: rows.map((r) => ({ ...r, rev: Number(r.rev), created_rev: Number(r.created_rev) })), logins };
      if (limit) { out.more = rows.length === limit; out.last = rows.length ? Number(rows[rows.length - 1].rev) : since; }
      // plan=1 on the first page: where every later page ends, so the browser fetches them side by side instead of one after another
      if (limit && out.more && url.searchParams.get("plan") === "1") {
        const c = await q("SELECT rev FROM (SELECT rev, row_number() OVER (ORDER BY rev) AS n FROM records WHERE rev>$1 AND coll<>ALL($2)) x WHERE n % $3 = 0 AND n > $3 ORDER BY rev", [since, NOSYNC, limit]);
        out.cuts = c.map((r) => Number(r.rev));
      }
      // vk: changes when this user's rights change; the browser keeps a copy of the data on the device and only asks for changes,
      // so a new vk tells it to load everything again (records hidden or shown by rights do not get a new rev)
      out.vk = sha(SYNC_VER + JSON.stringify((await profile(me)) || {}) + "|" + ((await ownerName()) === me ? 1 : 0)).slice(0, 16);
      return json(out);
    }

    if (path === "sync" && m === "POST") {
      const { changes } = await body(req); if (!Array.isArray(changes)) return json({ error: "Bad request" }, 400);
      const admin = await isAdmin(me); const results = [];
      const list = changes.slice(0, 500);
      await autoPoint(me, list).catch((e) => console.error("restore point", e && e.message));
      // fast path: plain saves (not new-numbered docs, not masters) go in one statement, so a 1,000-row import takes one round trip
      // a purchase request may be deleted by the admin, or by its requester or department head before any PO is made from it
      const reqDelOK = new Set();
      if (!admin) for (const c of list) if (c && c.coll === "reqs" && c.deleted && c.id && (await canDelReq(me, String(c.id)))) reqDelOK.add(String(c.id));
      const privOK = new Set(); if (!admin && list.some((c) => c && (PRIVATE[c.coll] || c.coll === "plog"))) { const u = await profile(me);
        for (const c of list) { if (c && c.coll === "plog") { if (plogWriteOK(u, c.data, c.id)) privOK.add("plog\u0001" + c.id); continue; }
          if (!c || !PRIVATE[c.coll]) continue; const P = PRIVATE[c.coll];
          if (hrHasIn(u, P.edit, (c.data && c.data.plant) || "P1")) { privOK.add(c.coll + "\u0001" + c.id); continue; }
          if (P.dir && u && u.role === "Director") { privOK.add(c.coll + "\u0001" + c.id); continue; }
          if (c.coll === "pout" && poutSetOK(u, c)) { privOK.add(c.coll + "\u0001" + c.id); continue; }
          // the HOD may record their own approval on an advance of someone who reports to them; nothing else on it may change
          if (P.hod && !c.deleted && c.data && c.data.hod === me) { const ex = (await q("SELECT data FROM records WHERE coll=$1 AND id=$2 AND NOT deleted", [c.coll, String(c.id)]))[0];
            if (ex && ex.data.hod === me && ["eid", "amt", "months", "plant", "admOk", "hrOk", "paidOn"].every((k) => JSON.stringify(ex.data[k] ?? null) === JSON.stringify(c.data[k] ?? null)) && ["Pending", "Rejected"].includes(c.data.status)) { privOK.add(c.coll + "\u0001" + c.id); continue; } }
          // advance: the Director gives the final approval (after the HOD and HR) or rejects; Accounts pay an approved one and close it. Nothing else on it may change.
          if (c.coll === "adv" && !c.deleted && c.data && u) { const ex = (await q("SELECT data FROM records WHERE coll='adv' AND id=$1 AND NOT deleted", [String(c.id)]))[0]; const same = (ks) => ex && ks.every((k) => JSON.stringify(ex.data[k] ?? null) === JSON.stringify(c.data[k] ?? null));
            if (u.role === "Director" && ex && ex.data.status === "Pending" && same(["eid", "amt", "months", "plant", "hod", "hodOk", "hrOk", "paidOn"]) && (c.data.status === "Rejected" || (c.data.status === "Pending" || c.data.status === "Approved") && (!ex.data.hod || ex.data.hodOk) && ex.data.hrOk)) { privOK.add(c.coll + "\u0001" + c.id); continue; }
            if (ex && ex.data.status === "Approved" && c.data.status === "Paid" && acctIn(u, (ex.data && ex.data.plant) || "P1") && same(["eid", "amt", "plant", "hod", "hodOk", "hrOk", "admOk"])) privOK.add(c.coll + "\u0001" + c.id); } } }
      const hrDelBlocked = (c) => !admin && !!c && !!c.deleted && HR_NODEL.has(String(c.coll || ""));
      // a closed cash book entry is locked: only the Admin may change or reopen it (owner 2026-12-10). Entries with no st are old and count as closed.
      const cashLock = new Set();
      if (!admin) { const ids = list.filter((c) => c && c.coll === "cash" && c.id).map((c) => String(c.id));
        if (ids.length) (await q("SELECT id,data FROM records WHERE coll='cash' AND id=ANY($1) AND NOT deleted", [ids])).forEach((x) => {
          if (!cashIsOpen(x.data)) for (const c of list) if (c && c.coll === "cash" && String(c.id) === x.id && !sameJSON(c.data, x.data)) cashLock.add(x.id); }); }
      const cashBlocked = (c) => !!c && c.coll === "cash" && cashLock.has(String(c.id));
      const otLock = new Map();
      { const L = list.filter((c) => c && c.coll === "leaves" && c.id && !c.deleted && c.data && typeof c.data === "object");
        if (L.length) { const ex = new Map((await q("SELECT id,data FROM records WHERE coll='leaves' AND id=ANY($1) AND NOT deleted", [L.map((c) => String(c.id))])).map((x) => [x.id, x.data]));
          if (L.some((c) => c.data.kind === "ot" || (ex.get(String(c.id)) || {}).kind === "ot")) {
            const set = ((await q("SELECT data FROM records WHERE coll='hrset' AND id='_' AND NOT deleted"))[0] || {}).data || {}, u = await profile(me), boss = admin || !!(u && u.role === "Director");
            for (const c of L) { const why = otRefuse(ex.get(String(c.id)) || null, c.data, set, u, boss, hrHasIn); if (why) otLock.set(String(c.id), why); }
            await otDupCheck(L, ex, otLock); } } }
      if (!admin) { const E = list.filter((c) => c && c.coll === "emps" && c.id && !c.deleted && c.data && typeof c.data === "object");
        if (E.length) { const u = await profile(me);
          if (!(u && u.role === "Director")) { const ex = new Map((await q("SELECT id,data FROM records WHERE coll='emps' AND id=ANY($1) AND NOT deleted", [E.map((c) => String(c.id))])).map((x) => [x.id, x.data]));
            for (const c of E) c.data = empPoutKeep(ex.get(String(c.id)) || null, c.data); } } }
      const otBlocked = (c) => !!c && c.coll === "leaves" && otLock.has(String(c.id));
      const reqDelBlocked = (c) => (hrDelBlocked(c) || cashBlocked(c) || otBlocked(c) || !admin && c.coll === "reqs" && c.deleted && !reqDelOK.has(String(c.id))) || (!admin && (!!PRIVATE[c.coll] || c.coll === "plog") && !privOK.has(c.coll + "\u0001" + c.id));
      // a plan saved from an older copy than the server's (base = the rev the page started from) is merged step by step (planMerge), not written over
      const planBase = (c) => !!c && c.coll === "plans" && !c.deleted && !c.isNew && c.data && typeof c.data === "object" && Number(c.base) > 0;
      const plain = list.filter((c) => COLLS.has(String(c.coll || "")) && c.id && String(c.id).length <= 200 && !c.isNew && c.coll !== "masters" && !planBase(c) && !reqDelBlocked(c));
      // Telegram alerts: note the status of requests and POs before this save, to see what changed
      // (a plan without its undo copies and log: the plan alerts look at steps / ho / nrd only, and those two are most of a plan's size)
      const watch = list.filter((c) => c && ["suppliers", "customers", "reqs", "saved", "mreqs", "leaves", "plans", "drev", "adv", "kz", "jobs"].includes(c.coll) && c.id && !c.deleted && c.data && typeof c.data === "object");
      const before = new Map();
      if (watch.length && watch.length <= 100) (await q("SELECT coll,id,CASE WHEN coll='plans' THEN data - 'vers' - 'log' ELSE data END AS data FROM records WHERE coll IN ('reqs','saved','mreqs','leaves','adv','kz','jobs','drev','plans','suppliers','customers') AND id=ANY($1) AND NOT deleted", [watch.map((c) => String(c.id))])).forEach((x) => before.set(x.coll + "\u0001" + x.id, x.data));
      const done = new Map();
      if (plain.length) {
        const seen = new Set(); const rows = [];
        for (const c of plain) { const k = c.coll + "\u0001" + c.id; if (seen.has(k)) continue; seen.add(k); rows.push({ coll: String(c.coll), id: String(c.id), data: c.deleted ? null : (c.data ?? null), deleted: !!c.deleted }); }
        const r = await q(HIST(`INSERT INTO records(coll,id,data,deleted,rev,created_rev,updated_by)
          SELECT x.coll,x.id,x.data,x.deleted,nextval('rev_seq'),currval('rev_seq'),$2 FROM jsonb_to_recordset($1::jsonb) AS x(coll text,id text,data jsonb,deleted boolean)
          ON CONFLICT (coll,id) DO UPDATE SET data=EXCLUDED.data,deleted=EXCLUDED.deleted,rev=EXCLUDED.rev,updated_at=NOW(),updated_by=EXCLUDED.updated_by`), [JSON.stringify(rows), me]);
        r.forEach((x) => done.set(x.coll + "\u0001" + x.id, { coll: x.coll, id: x.id, rev: Number(x.rev), created_rev: Number(x.created_rev) }));
      }
      for (const c of list) {
        const dk = String(c.coll || "") + "\u0001" + String(c.id || "");
        if (done.has(dk)) { results.push(done.get(dk)); continue; }
        const coll = String(c.coll || ""), id = String(c.id || "");
        if (!COLLS.has(coll) || !id || id.length > 200) { results.push({ coll, id, error: "bad" }); continue; }
        if (hrDelBlocked(c)) { results.push({ coll, id, error: "Only the Admin can delete HR records" }); continue; }
        if (cashBlocked(c)) { results.push({ coll, id, error: CASH_LOCK_MSG }); continue; }
        if (otBlocked(c)) { results.push({ coll, id, error: otLock.get(id) }); continue; }
        if ((PRIVATE[coll] || coll === "plog") && reqDelBlocked(c)) { results.push({ coll, id, error: coll === "plog" ? PLOG_MSG : PRIVATE[coll].msg }); continue; }
        if (reqDelBlocked(c)) { results.push({ coll, id, error: "Only the requester or department head (before a PO is made) or the admin can delete a purchase request" }); continue; }
        if (coll === "masters" && !admin) {
          // Non-admins with project rights may change only the projects (Job Nos.) list, and Sales / the Director only the Plant 1
          // customer drilling rates (gdRates, owner 2026-12-30: rates typed by Sales were refused here); everything else is kept as stored.
          const u = await profile(me); const cur = await mastersDoc();
          const pj = !!u && canProjects(u) && Array.isArray(c.data?.projects), gd = !!u && canGdRates(u) && Array.isArray(c.data?.gdRates);
          if (!u || !cur || c.deleted || id !== "_" || !(pj || gd)) { results.push({ coll, id, error: "Only the admin can change masters and users" }); continue; }
          c.data = { ...cur, ...(pj ? { projects: c.data.projects.slice(0, 5000) } : {}), ...(gd ? { gdRates: c.data.gdRates.slice(0, 5000) } : {}) }; c.isNew = false;
        }
        // a users list with no Admin would lock everyone out of Users & rights: keep the person saving it as Admin
        if (coll === "masters" && admin && !c.deleted && c.data && typeof c.data === "object" && !anyAdmin(c.data)) c.data = withAdmin(c.data, me);
        // a new numbered document: written only if no live record has that number. One statement, so two people saving the same
        // number at the same moment cannot both pass a check and the second overwrite the first (request 436, 2026-12-26)
        if (c.isNew) {
          const r = await q(HIST(`INSERT INTO records(coll,id,data,deleted,rev,created_rev,updated_by) VALUES($1,$2,$3,$4,nextval('rev_seq'),currval('rev_seq'),$5)
          ON CONFLICT (coll,id) DO UPDATE SET data=EXCLUDED.data,deleted=EXCLUDED.deleted,rev=EXCLUDED.rev,updated_at=NOW(),updated_by=EXCLUDED.updated_by WHERE records.deleted`),
            [coll, id, c.deleted ? null : JSON.stringify(c.data ?? null), !!c.deleted, me]);
          if (!r[0]) { results.push({ coll, id, conflict: true }); continue; }
          results.push({ coll, id, rev: Number(r[0].rev), created_rev: Number(r[0].created_rev) }); continue;
        }
        if (planBase(c)) { const w = await planSave(c, id, me); results.push(w); continue; }
        const r = await q(HIST(`INSERT INTO records(coll,id,data,deleted,rev,created_rev,updated_by) VALUES($1,$2,$3,$4,nextval('rev_seq'),currval('rev_seq'),$5)
          ON CONFLICT (coll,id) DO UPDATE SET data=EXCLUDED.data,deleted=EXCLUDED.deleted,rev=EXCLUDED.rev,updated_at=NOW(),updated_by=EXCLUDED.updated_by`),
          [coll, id, c.deleted ? null : JSON.stringify(c.data ?? null), !!c.deleted, me]);
        results.push({ coll, id, rev: Number(r[0].rev), created_rev: Number(r[0].created_rev) });
      }
      // WhatsApp (when on): a new sales order / tax invoice prepares the customer's order or dispatch message, sent only after the owner's yes
      if (waOn()) { const nw = list.filter((c) => c && c.isNew && !c.deleted && (c.coll === "sorders" || c.coll === "invoices") && c.data && results.some((x) => x && x.rev && x.coll === c.coll && x.id === c.id)).slice(0, 20);
        if (nw.length) { const w = (async () => { for (const c of nw) await WA().prepare(c.coll, c.id, c.data, me); })().catch((e) => console.error("wa prepare", e && e.message)); if (context && typeof context.waitUntil === "function") context.waitUntil(w); else await w; } }
      if (watch.length && watch.length <= 100) {
        const saved = new Set(results.filter((x) => x && x.rev).map((x) => x.coll + "\u0001" + x.id));
        const send = (async () => { const md = await mastersDoc();
          const hol = watch.some((c) => c.coll === "jobs") ? await drHolidays().catch(() => []) : [];
          const al = watch.filter((c) => saved.has(c.coll + "\u0001" + c.id)).flatMap((c) => alertsFor(c.coll, before.get(c.coll + "\u0001" + c.id) || null, c.data, md, me, hol));
          if (al.length) await Promise.all([TG().dispatch(al, md).catch((e) => console.error("telegram", e && e.message)), PUSH().dispatch(al, md).catch((e) => console.error("push", e && e.message))]); })().catch((e) => console.error("telegram", e && e.message));
        if (context && typeof context.waitUntil === "function") context.waitUntil(send); else await send;
      }
      return json({ results });
    }

    // Supplier / customer codes: given from the party_codes register under a lock, so two people never get the same code and no number is given twice
    if (path === "codes" && m === "POST") {
      const b = await body(req); const kind = String(b.kind || ""), pre = CODE_PRE[kind];
      if (!pre || !Array.isArray(b.items) || b.items.length > 3000) return json({ error: "Bad request" }, 400);
      const items = b.items.map((x) => ({ k: String(x?.k || "").slice(0, 200), name: String(x?.name || ""), code: String(x?.code || ""), fresh: !!x?.fresh }));
      const c = await pool().connect();
      try {
        await c.query("BEGIN"); await c.query("SELECT pg_advisory_xact_lock(hashtext('party_codes:' || $1))", [kind]);
        const rows = (await c.query("SELECT code,num,pkey FROM party_codes WHERE kind=$1", [kind])).rows;
        const reg = new Map(rows.map((r) => [r.code, { k: r.pkey || "", num: Number(r.num) }]));
        const { codes, add } = allotPartyCodes(reg, items, pre);
        if (add.length) await c.query("INSERT INTO party_codes(kind,code,num,pkey,name,by_name) SELECT $1,x.code,x.num,x.k,x.name,$3 FROM jsonb_to_recordset($2::jsonb) AS x(code text,num bigint,k text,name text) ON CONFLICT DO NOTHING", [kind, JSON.stringify(add), me]);
        await c.query("COMMIT"); return json({ codes });
      } catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; } finally { c.release(); }
    }

    // Mould Estimator (separate Netlify site): read-only list of estimates, selected fields only; the shared key never reaches the browser
    if (path === "mould/estimates" && m === "GET") {
      const u = await profile(me);
      if (!u || !((await isAdmin(me)) || canMould(u))) return json({ error: "You do not have rights to fetch mould estimates" }, 403);
      const key = process.env.MOULD_LINK_KEY || "";
      if (!key) return json({ error: "The Mould Estimator link is not set up yet. Add MOULD_LINK_KEY on Netlify (same value as ERP_LINK_KEY on the estimator site)." }, 503);
      const base = (process.env.MOULD_URL || "https://mould-estimator.netlify.app").replace(/\/$/, "");
      let r; try { r = await fetch(base + "/api/erp-feed", { headers: { "x-link-key": key }, signal: AbortSignal.timeout(15000) }); } catch { return json({ error: "Could not reach the Mould Estimator. Try again in a minute." }, 502); }
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return json({ error: "Mould Estimator: " + (j.error || "error " + r.status) }, 502);
      const S = (v) => String(v ?? "").slice(0, 200), N = (v) => (v === null || v === undefined || v === "" || !isFinite(+v) ? null : +v);
      const estimates = (Array.isArray(j.estimates) ? j.estimates : []).map((e) => ({ id: S(e.id), no: S(e.no), customer: S(e.customer), part: S(e.part), mouldNo: S(e.mouldNo), status: S(e.status), date: S(e.date), updatedAt: N(e.updatedAt) || 0, price: N(e.price), gstPct: N(e.gstPct) }));
      return json({ estimates, at: j.at || Date.now() });
    }

    if (path === "logins/pw" && m === "GET") return await loginPasswords(me);
    if (path === "logins" && m === "POST") {
      if (!(await isAdmin(me))) return json({ error: "Only the admin can manage logins" }, 403);
      const { action, name, password, newName } = await body(req); const n = normName(name);
      if (!n) return json({ error: "Name missing" }, 400);
      if (action === "password") {
        if (String(password || "").length < 6) return json({ error: "Password must be at least 6 characters" }, 400);
        await q("INSERT INTO logins(name,pass_hash,active) VALUES($1,$2,TRUE) ON CONFLICT (name) DO UPDATE SET pass_hash=EXCLUDED.pass_hash,active=TRUE", [n, hashPass(password)]);
        await q("DELETE FROM sessions WHERE name=$1 AND name<>$2", [n, me]);
        await keepPass(n, password);
        return json({ ok: true });
      }
      if (action === "disable") { if (n === me) return json({ error: "You cannot disable your own login" }, 400); await q("UPDATE logins SET active=FALSE WHERE name=$1", [n]); await q("DELETE FROM sessions WHERE name=$1", [n]); return json({ ok: true }); }
      if (action === "rename") { const nn = normName(newName); if (!nn) return json({ error: "New name missing" }, 400); await q("UPDATE logins SET name=$2 WHERE name=$1", [n, nn]); await q("UPDATE sessions SET name=$2 WHERE name=$1", [n, nn]); await q("UPDATE tg_links SET name=$2 WHERE name=$1", [n, nn]).catch(() => {}); await q("UPDATE push_subs SET name=$2 WHERE name=$1", [n, nn]).catch(() => {}); await q("UPDATE push_prefs SET name=$2 WHERE name=$1", [n, nn]).catch(() => {}); await q("UPDATE mail_accounts SET set_by=$2 WHERE set_by=$1", [n, nn]).catch(() => {}); return json({ ok: true }); }
      return json({ error: "Unknown action" }, 400);
    }
    if (path === "scan-doc" && m === "POST") {
      try { const r = await scanDoc(await body(req)); return json(r.body, r.status); }
      catch (e) { console.error("scan-doc", e && e.status, e && e.message); return json({ error: e && e.status === 429 ? "Document reader is busy. Try again in a minute." : "Could not read the document right now. Fill the form by hand or try again." }, 502); }
    }

    // e-invoice (IRN, QR) and e-way bill through the GSP. Keys stay in Netlify env vars; the browser only sends invoice data.
    if (path === "gst/status" && m === "GET") { const st = gstStatus(); return json({ provider: st.provider, mode: st.mode, ready: st.ready, missing: st.missing }); }
    if (path === "gst" && m === "POST") {
      const u = await profile(me);
      if (!u || !((await isAdmin(me)) || canGst(u))) return json({ error: "You do not have rights to make e-invoices" }, 403);
      const b = await body(req); const action = String(b.action || ""); const mode = gstStatus().mode;
      const docNo = String(b.payload?.DocDtls?.No || b.no || b.docNo || "").slice(0, 40);
      const log = (ok, r) => q("INSERT INTO gst_log(by_name,action,mode,doc_no,irn,ewb_no,ok,result) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",
        [me, action, mode, docNo, String(r.irn || b.irn || "").slice(0, 64), String(r.ewbNo || b.ewbNo || "").slice(0, 12), ok, JSON.stringify(r)]).catch((e) => console.error("gst_log", e && e.message));
      try { const r = await gstCall(action, b); await log(true, r); return json({ ok: true, mode, ...r }); }
      catch (e) {
        const st = e.status || (e.name === "TimeoutError" ? 504 : 502);
        if (st >= 500) console.error("gst", action, e && e.message);
        await log(false, { error: String(e.message || e), code: e.code || "" });
        return json({ error: e.status ? e.message : "GST portal: " + (e.name === "TimeoutError" ? "no answer in time. Try again in a minute." : e.message), code: e.code || "", noSetup: !!e.noSetup }, st);
      }
    }

    // biometric machines (HR > Attendance > Biometric): list, approve, live punches; relay link keys for the office PC (Admin)
    if (path === "bio" && (m === "GET" || m === "POST")) return await bioApi(pool(), me, await profile(me), m, req, url, await isAdmin(me));
    if (path === "bio/key" && (m === "GET" || m === "POST")) { if (!(await isAdmin(me))) return json({ error: "Only the Admin can make or stop relay keys" }, 403); return await bioKeyApi(pool(), me, m, m === "POST" ? await body(req) : {}); }
    if (path === "tally/key" && (m === "GET" || m === "POST")) return await tallyKeyApi(me, m, req);
    if (path === "tally/ledger" && m === "GET") return await tallyLedgerApi(me, url);
    if (path === "claude/key" && (m === "GET" || m === "POST")) return await claudeKeyApi(me, m, req);
    // PC activity (Users & rights > PC activity, Admin only): what the office PCs were used for, and one ZT-Activity key per PC
    if (path === "pca" && (m === "GET" || m === "POST")) { if (!(await isAdmin(me))) return json({ error: "Only the Admin can see PC activity" }, 403); return await pcaApi(pool(), me, m, req, url); }
    if (path === "gsheet/key" && (m === "GET" || m === "POST")) return await gsheetKeyApi(me, m, req, url);
    if (path === "telegram" && (m === "GET" || m === "POST")) return await telegramApi(me, m, req, url);
    if (path === "whatsapp" && (m === "GET" || m === "POST")) return await whatsappApi(me, m, req, url);
    if (path === "push" && (m === "GET" || m === "POST")) return await pushApi(me, m, req, url);
    if (path === "mail" && (m === "GET" || m === "POST")) return await mailApi(me, m, req);

    if (path === "restore" && (m === "GET" || m === "POST")) {
      try { return await restoreApi(me, m, url, req); } catch (e) { if (e.status) return json({ error: e.message }, e.status); throw e; }
    }

    if (path === "password" && m === "POST") {
      const { current, password } = await body(req); const r = await q("SELECT pass_hash FROM logins WHERE name=$1", [me]);
      if (!r[0] || !checkPass(String(current || ""), r[0].pass_hash)) return json({ error: "Current password is wrong" }, 400);
      if (String(password || "").length < 6) return json({ error: "Password must be at least 6 characters" }, 400);
      await q("UPDATE logins SET pass_hash=$2 WHERE name=$1", [me, hashPass(password)]); await keepPass(me, password); return json({ ok: true });
    }
    return json({ error: "Not found" }, 404);
  } catch (e) {
    console.error(e);
    return json({ error: "Server error. Try again." }, 500);
  }
};

// MY ZT website pop-ups, run by the scheduled function netlify/functions/ess-alerts.mjs
export const essNewsRun = () => ESS().newsRun();
// design review (owner 2027-01-02): the plant holidays of Planning › Masters › Calendar (plset.hol), not counted in the 48 hours
async function drHolidays() { const r = await q("SELECT data FROM records WHERE coll='plset' AND NOT deleted LIMIT 1"); return (r[0] && r[0].data && Array.isArray(r[0].data.hol)) ? r[0].data.hol : []; }
// "12 hours left" / "48 hours over" alerts of the design reviews whose moment fell between the last run and this one (at most the last day)
export async function drTimeRun(from, to) {
  const f = Math.max(Number(from) || 0, to - 864e5);
  const [m, J, R, hol] = await Promise.all([mastersDoc(), q("SELECT data FROM records WHERE coll='jobs' AND NOT deleted AND coalesce(data->'pb'->>'final','')<>''"), q("SELECT data FROM records WHERE coll='drev' AND NOT deleted"), drHolidays()]);
  const al = drTimeAlerts(J.map((x) => x.data), R.map((x) => x.data), m, hol, f, to);
  if (al.length) await Promise.all([TG().dispatch(al, m).catch((e) => console.error("telegram", e && e.message)), PUSH().dispatch(al, m).catch((e) => console.error("push", e && e.message))]);
  return al.length;
}
export const config = { path: "/api/*" };
