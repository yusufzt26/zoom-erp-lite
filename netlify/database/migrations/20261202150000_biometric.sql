-- eSSL / ZKTeco biometric machines sending punches live (ADMS "Cloud server" push to /iclock/*)
-- bio_dev: one row per machine (by serial number). A machine that calls in but was not added by HR waits (approved = FALSE):
-- its punches are kept but not put on attendance until HR or the Admin approves it.
CREATE TABLE IF NOT EXISTS bio_dev (
  sn TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  plant TEXT NOT NULL DEFAULT '',
  approved BOOLEAN NOT NULL DEFAULT FALSE,
  blocked BOOLEAN NOT NULL DEFAULT FALSE,
  apply_from DATE,
  stamp TEXT NOT NULL DEFAULT '0',
  opstamp TEXT NOT NULL DEFAULT '0',
  cmd TEXT,
  cmd_id INTEGER NOT NULL DEFAULT 0,
  cmd_note TEXT NOT NULL DEFAULT '',
  via TEXT NOT NULL DEFAULT '',
  last_seen TIMESTAMPTZ,
  last_ip TEXT NOT NULL DEFAULT '',
  info JSONB,
  added_by TEXT NOT NULL DEFAULT '',
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- every punch exactly as the machine sent it (local time of the machine, no time zone). Same punch sent again is kept once.
CREATE TABLE IF NOT EXISTS bio_punch (
  sn TEXT NOT NULL,
  pin TEXT NOT NULL,
  pk TEXT NOT NULL DEFAULT '', -- the ID made comparable: 0012 = 12, spaces and dashes dropped
  at TIMESTAMP NOT NULL,
  st TEXT NOT NULL DEFAULT '',
  vf TEXT NOT NULL DEFAULT '',
  recv TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (sn, pin, at)
);
CREATE INDEX IF NOT EXISTS bio_punch_at ON bio_punch (at);
CREATE INDEX IF NOT EXISTS bio_punch_recv ON bio_punch (recv);
CREATE INDEX IF NOT EXISTS bio_punch_pk ON bio_punch (pk, at);

-- names of the people enrolled on each machine (sent by the machine), to help match a machine ID to an employee
CREATE TABLE IF NOT EXISTS bio_user (
  sn TEXT NOT NULL,
  pin TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (sn, pin)
);
