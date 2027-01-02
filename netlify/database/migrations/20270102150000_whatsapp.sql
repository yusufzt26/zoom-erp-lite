-- WhatsApp messages straight from Meta (beside Telegram). Switched off until WHATSAPP_ON=on and the keys are set on Netlify.
-- People who agreed to WhatsApp messages, and to which kind. Nobody else is ever messaged; STOP sets stopped_at.
CREATE TABLE IF NOT EXISTS wa_people (
  id BIGSERIAL PRIMARY KEY,
  phone TEXT NOT NULL UNIQUE,            -- 91XXXXXXXXXX
  name TEXT NOT NULL,
  kind TEXT NOT NULL,                    -- staff | customer
  ref TEXT,                              -- ERP user name / employee code (staff) or customer name (customer)
  topics JSONB NOT NULL DEFAULT '[]'::jsonb, -- work | orders | invoices | payments
  agreed_on DATE,
  agreed_how TEXT,
  chan TEXT NOT NULL DEFAULT 'wa',       -- staff: wa | tg | both
  stopped_at TIMESTAMPTZ,
  last_in TIMESTAMPTZ,                   -- their last message to us (the 24-hour window)
  added_by TEXT,
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- every message sent (or prepared and waiting for the owner's yes), with Meta's delivery status
CREATE TABLE IF NOT EXISTS wa_log (
  id BIGSERIAL PRIMARY KEY,
  msg_id TEXT UNIQUE,                    -- Meta's message id (wamid...)
  phone TEXT NOT NULL,
  person_id BIGINT,
  tpl TEXT,                              -- format name, empty for free text
  vals JSONB,
  text TEXT,                             -- the filled text as the person sees it
  by_name TEXT,
  at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL,                  -- draft | sent | delivered | read | failed | dropped
  status_at TIMESTAMPTZ,
  error TEXT,
  ref_coll TEXT,                         -- draft made from a sales order / tax invoice
  ref_id TEXT
);
CREATE INDEX IF NOT EXISTS wa_log_at ON wa_log (at DESC);
CREATE INDEX IF NOT EXISTS wa_log_phone ON wa_log (phone, at DESC);
-- replies and button presses; msg_id unique so a message Meta sends twice is saved once
CREATE TABLE IF NOT EXISTS wa_inbox (
  id BIGSERIAL PRIMARY KEY,
  msg_id TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL,
  name TEXT,
  text TEXT,
  button TEXT,
  ctx TEXT,                              -- the message id it answers
  at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  seen BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS wa_inbox_at ON wa_inbox (at DESC);
