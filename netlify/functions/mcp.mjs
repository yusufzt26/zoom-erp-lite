// Claude connector for ZT-ERP LITE at /mcp/<key> (ERP read only; can send Telegram messages from the bot). Logic and the list of tools: netlify/claude-mcp.mjs
import { getDatabase } from "@netlify/database";
import { mcpHandler } from "../claude-mcp.mjs";
import { tgService } from "../tgsend.mjs";

let db;
const q = async (text, params = []) => (await (db = db || getDatabase(process.env.ZPO_DB_URL ? { connectionString: process.env.ZPO_DB_URL } : {})).pool.query(text, params)).rows;

export default async (req) => {
  const send = async (chat, text) => { const T = tgService(q); const tok = await T.token(); if (!tok) return false; return T.send(tok, chat, text, "ea", ""); };
  try { return await mcpHandler(q, req, { send }); }
  catch (e) { console.error("mcp", e && e.message); return new Response(JSON.stringify({ error: "The ERP could not answer just now" }), { status: 500, headers: { "content-type": "application/json" } }); }
};

export const config = { path: ["/mcp", "/mcp/*"] };
