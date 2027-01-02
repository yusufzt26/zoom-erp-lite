// PLAN SAVES MERGE STEP BY STEP (owner 2027-01-02: "If vmc hod modifying programmer name and allowing to someone else, in few hours,
// it is automatically going to planned person, why?"). A plan is one record (~100 KB) and every browser saves the whole of it: the planner,
// HODs, QC, store, and the automatic re-queue on each of their pages. A page that still holds a copy from before the HOD's change (idle for
// 10+ minutes so it stopped checking, a PC that slept, a plan window left open or minimised, an unsent save kept on the device) wrote that
// old copy over the new one, so the HOD's pick went back to the planned programmer, and the HOD's log line went with it.
// merge(base, cur, inc): base = the version the saving page started from, cur = the version on the server now, inc = what the page sends.
// What the page did not change since base is taken from cur, field by field inside each step; what it did change is its own.
// Steps another person added are kept; a step the page removed stays removed. log and moves keep every line of both.
const J = (x) => JSON.stringify(x === undefined ? null : x);
const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
function fields(b, c, n) {
  b = isObj(b) ? b : {}; c = isObj(c) ? c : {}; n = isObj(n) ? n : {};
  const o = {};
  for (const k of new Set([...Object.keys(c), ...Object.keys(n)])) { const v = J(n[k]) === J(b[k]) ? c[k] : n[k]; if (v !== undefined) o[k] = v; }
  return o;
}
function lines(b, c, n) {
  if (!Array.isArray(n)) return Array.isArray(c) ? c : n;
  const have = new Set(n.map(J)), was = new Set((Array.isArray(b) ? b : []).map(J));
  const add = (Array.isArray(c) ? c : []).filter((x) => { const k = J(x); return !have.has(k) && !was.has(k); });
  if (!add.length) return n;
  return n.concat(add).map((x, i) => [x, i]).sort((a, z) => String((a[0] && a[0].at) || "").localeCompare(String((z[0] && z[0].at) || "")) || a[1] - z[1]).map((x) => x[0]);
}
function steps(b, c, n) {
  if (!Array.isArray(n) || !Array.isArray(c)) return n;
  const all = [...(b || []), ...c, ...n];
  if (all.some((s) => !isObj(s) || s.id == null || s.id === "")) return n;
  const B = new Map((b || []).map((s) => [s.id, s])), C = new Map(c.map((s) => [s.id, s])), N = new Set(n.map((s) => s.id));
  const out = [];
  for (const s of n) {
    const bs = B.get(s.id), cs = C.get(s.id);
    if (!bs) { out.push(s); continue; }
    if (!cs) { if (J(s) !== J(bs)) out.push(s); continue; }
    out.push(fields(bs, cs, s));
  }
  // added by someone else: put after the step that is before it on the server
  c.forEach((s, i) => {
    if (B.has(s.id) || N.has(s.id)) return;
    let at = -1; for (let j = i - 1; j >= 0 && at < 0; j--) at = out.findIndex((x) => x.id === c[j].id);
    out.splice(at + 1, 0, s);
  });
  return out;
}
export function planMerge(b, c, n) {
  if (!isObj(b) || !isObj(c) || !isObj(n)) return n;
  const o = {};
  for (const k of new Set([...Object.keys(c), ...Object.keys(n)])) {
    let v;
    if (k === "steps") v = steps(b.steps, c.steps, n.steps);
    else if (k === "log" || k === "moves") v = lines(b[k], c[k], n[k]);
    else if (k === "at" || k === "by") v = n[k] !== undefined ? n[k] : c[k];
    else if (J(n[k]) === J(b[k])) v = c[k];
    else if (isObj(n[k]) && isObj(c[k]) && isObj(b[k])) v = fields(b[k], c[k], n[k]);
    else v = n[k];
    if (v !== undefined) o[k] = v;
  }
  if (Array.isArray(o.moves) && o.moves.length > 100) o.moves = o.moves.slice(-100);
  return o;
}
