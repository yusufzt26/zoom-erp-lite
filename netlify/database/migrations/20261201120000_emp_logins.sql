-- Employee self-service app (/my.html): each employee signs in with their mobile number (or employee code) and a PIN.
-- Kept apart from the ERP logins: an employee session can only read and write that employee's own "My" data through /api/ess/*,
-- never the shared ERP data (/api/sync).
CREATE TABLE IF NOT EXISTS emp_logins (
  emp_id TEXT PRIMARY KEY,               -- id of the employee in the Employee master (records coll 'emps')
  pin_hash TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  must_change BOOLEAN NOT NULL DEFAULT TRUE, -- PIN given by HR: the employee sets their own on first sign-in
  tries INT NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  last_login TIMESTAMPTZ,
  created_by TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS emp_sessions (
  token_hash TEXT PRIMARY KEY,
  emp_id TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS emp_sessions_emp ON emp_sessions(emp_id);
