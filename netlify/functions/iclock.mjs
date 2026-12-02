// eSSL / ZKTeco biometric machines call here with their "Cloud server" (ADMS) setting, or through the office-PC relay (tools/bio-bridge).
// The work is in netlify/bio.mjs; this function only gives it the database.
import { getDatabase } from "@netlify/database";
import { bioDevice } from "../bio.mjs";

let db;
const pool = () => (db = db || getDatabase(process.env.ZPO_DB_URL ? { connectionString: process.env.ZPO_DB_URL } : {})).pool;

export default async (req) => {
  try { return await bioDevice(pool(), req); }
  catch (e) { console.error("iclock", e && e.message); return new Response("ERROR", { status: 500, headers: { "content-type": "text/plain" } }); }
};
export const config = { path: ["/iclock", "/iclock/*"] };
