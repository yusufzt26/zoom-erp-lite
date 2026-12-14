// Daily Telegram and phone pop-up alert at 9:30 AM India time (04:00 UTC): supplier payments overdue or due in the next 3 days, and PDI reports pending.
import { getDatabase } from "@netlify/database";
import { tgService } from "../tgsend.mjs";
import { pushService } from "../pushsend.mjs";
import { pdiDueDaily } from "../telegram.mjs";

let db;
const q = async (text, params = []) => (await (db = db || getDatabase(process.env.ZPO_DB_URL ? { connectionString: process.env.ZPO_DB_URL } : {})).pool.query(text, params)).rows;

export default async () => {
  try {
    const m = (await q("SELECT data FROM records WHERE coll='masters' AND id='_' AND NOT deleted"))[0];
    const r = await tgService(q).daily(m ? m.data : null, false, [pushService(q).dispatch]);
    console.log("tg-daily", JSON.stringify(r));
    // PDI reports pending (owner 2026-12-14): QC is reminded every morning until Mailed to Sales is saved
    try {
      const al = pdiDueDaily((await q("SELECT data FROM records WHERE coll='plans' AND NOT deleted")).map((x) => x.data), m ? m.data : null);
      if (al.length) { const T = tgService(q), n = await Promise.all([(await T.token()) ? T.dispatch(al, m ? m.data : null) : 0, pushService(q).dispatch(al, m ? m.data : null).catch(() => 0)]); console.log("pdi-daily", JSON.stringify(n)) }
    } catch (e) { console.error("pdi-daily", e && e.message); }
  } catch (e) { console.error("tg-daily", e && e.message); }
};

export const config = { schedule: "0 4 * * *" };
