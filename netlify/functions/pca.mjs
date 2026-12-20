// ZT-Activity on office PCs sends the minutes the PC was in use here (/pca/push; /pca/ping checks its setup code). The work is in netlify/pcact.mjs.
import { getDatabase } from "@netlify/database";
import { pcaDevice } from "../pcact.mjs";
import { pcaHeld } from "../wake.mjs";

let db;
const pool = () => (db = db || getDatabase(process.env.ZPO_DB_URL ? { connectionString: process.env.ZPO_DB_URL } : {})).pool;

export default async (req) => {
  try { return await pcaDevice(pool(), req, pcaHeld()); } // a PC that is only idle (left on at night) is held in Blobs, not the database
  catch (e) { console.error("pca", e && e.message); return new Response("ERROR", { status: 500, headers: { "content-type": "text/plain" } }); }
};
export const config = { path: ["/pca", "/pca/*"] };
