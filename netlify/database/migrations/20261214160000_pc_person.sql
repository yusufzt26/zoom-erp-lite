-- PC activity (owner 2026-12-14 "give option to add pc users personal name"): the name of the person who uses each PC,
-- typed by the Admin at Add PC or with ✎ Name later. Only for sync_keys kind 'pca'; other keys leave it empty.
ALTER TABLE sync_keys ADD COLUMN IF NOT EXISTS person TEXT NOT NULL DEFAULT '';
