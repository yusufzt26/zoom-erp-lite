-- Logins tab (owner 2026-12-19 "apart from admin password, make every other user password visible here for admins"):
-- a sealed (AES-GCM) copy of each non-admin login's password, so the Admin can read it. Admin logins keep ''.
-- Filled when the Admin sets/resets it, when the person changes it or resets by email code, and at their next login.
ALTER TABLE logins ADD COLUMN IF NOT EXISTS pass_seen TEXT NOT NULL DEFAULT '';
