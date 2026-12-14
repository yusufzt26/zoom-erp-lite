-- PC activity (owner 2026-12-14): the small ZT-Activity program on office PCs sends, for every minute the PC is in use,
-- the program in front, its window title and whether the person was idle (no mouse / keyboard for 5 minutes).
-- One link key per PC (sync_keys kind 'pca'; the key's label is the PC name the Admin gave). Admin only. Rows older than 90 days are removed.
CREATE TABLE IF NOT EXISTS pc_min (
  kid BIGINT NOT NULL,          -- sync_keys.id of the PC
  at TIMESTAMP NOT NULL,        -- the minute, Indian time
  usr TEXT NOT NULL DEFAULT '', -- Windows user logged in
  app TEXT NOT NULL DEFAULT '', -- program file, e.g. chrome.exe
  title TEXT NOT NULL DEFAULT '',
  idle BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (kid, at)
);
CREATE INDEX IF NOT EXISTS pc_min_at ON pc_min (at);
