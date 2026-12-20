// The masters document (users and their rights, departments, plants, settings) is read on almost every call, because the users list
// decides who may see and do what. It is one big row (~100-200 KB), and reading it 3-4 times on every 45-second check was most of the
// database bandwidth on the Netlify bill (2026-12-20: 92 GB = 1,839 credits in a month).
// It is now kept in the function's memory and read again only when the row has changed. Postgres gives a row a new xmin on every
// change (also a change made outside the app), so a tiny "SELECT xmin" says whether the copy is still right.
export function mastersCache(q) {
  let cur = null; // { x: xmin of the row we hold, data }
  const fresh = async () => {
    const r = (await q("SELECT xmin::text AS x, deleted FROM records WHERE coll='masters' AND id='_'"))[0];
    if (!r || r.deleted) { cur = null; return null; }
    if (!cur || cur.x !== r.x) {
      const d = (await q("SELECT xmin::text AS x, data FROM records WHERE coll='masters' AND id='_' AND NOT deleted"))[0];
      cur = d ? { x: d.x, data: d.data } : null;
    }
    return cur;
  };
  // a copy each time: callers may change what they get
  const doc = async () => { const c = await fresh(); return c && c.data != null ? structuredClone(c.data) : null; };
  doc.drop = () => { cur = null; };
  return doc;
}
