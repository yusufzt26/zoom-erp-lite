-- Owner's assistant (Claude) on Telegram: people who tapped Start on the bot without an ERP login, and replies people send to the bot.
CREATE TABLE IF NOT EXISTS tg_contacts (
  chat_id TEXT PRIMARY KEY,
  tg_name TEXT,
  phone TEXT,
  label TEXT,
  first_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS tg_inbox (
  id BIGSERIAL PRIMARY KEY,
  at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  chat_id TEXT NOT NULL,
  from_name TEXT,
  text TEXT
);
CREATE INDEX IF NOT EXISTS tg_inbox_at ON tg_inbox (at DESC);
