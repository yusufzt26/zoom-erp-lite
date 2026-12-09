-- Owner-only Claude connector changes (netlify/claude-do.mjs): every preview made by a prepare_* tool, and when it was saved or undone.
CREATE TABLE IF NOT EXISTS claude_actions (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  args JSONB,
  sig TEXT,
  coll TEXT,
  rid TEXT,
  by_name TEXT NOT NULL,
  key_id BIGINT,
  preview JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  done_at TIMESTAMPTZ,
  done_rev BIGINT,
  before JSONB,
  after JSONB,
  undone_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS claude_actions_done ON claude_actions (by_name, done_at DESC);
