-- "Remind" on a slow approval: the last reminder sent for each document, so the same one is not reminded more than once in 20 hours
CREATE TABLE IF NOT EXISTS reminders (
  coll TEXT NOT NULL,
  id TEXT NOT NULL,
  at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  by_name TEXT NOT NULL DEFAULT '',
  n INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (coll, id)
);
