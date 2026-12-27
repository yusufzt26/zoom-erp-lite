-- One-time data fix (owner 2026-12-26, picked "Unlink and reopen 436"): two purchase requests were given number 436 and the
-- Plant 1 consumables one was never saved (fixed in code by PR #673). PO Z/0126/26-27 (3 consumables) was made from it, so its
-- lines pointed at the first 3 plates of SUVARNA's request 436 (ZT2466) and 436 showed "PO approved" with nothing ordered.
-- 1. PO Z/0126/26-27 stands as a direct PO: no request link on the PO or its lines, a line in its history says why.
-- 2. Request 436 goes back to Approved, so Purchase sees all 8 plates on Make PO.
-- Each step runs only while the record is still as found on 2026-12-26 (does nothing on any other database or if already fixed).
-- (inside DO: on a database without record_history, as in some tests, it is skipped)
DO $fix$ BEGIN
IF to_regclass('public.record_history') IS NULL OR to_regclass('public.records') IS NULL THEN RETURN; END IF;
EXECUTE $q1$
WITH w AS (
  UPDATE records SET
    data = (data - 'reqNos') || jsonb_build_object('reqNo', '', 'reqNos', '[]'::jsonb,
      'lines', (SELECT jsonb_agg(l - 'rqNo' - 'rq' ORDER BY n) FROM jsonb_array_elements(data->'lines') WITH ORDINALITY x(l, n)),
      'history', COALESCE(data->'history', '[]'::jsonb) || jsonb_build_array(jsonb_build_object('by', 'Admin (data fix)', 'at', to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        'action', 'Unlinked from request 436', 'comment', 'Request 436 is SUVARNA''s ZT2466 plates; the consumables request this PO was made from was lost (same number, fixed by PR #673)'))),
    rev = nextval('rev_seq'), updated_at = NOW(), updated_by = 'Data fix (request 436)'
  WHERE coll = 'saved' AND id = 'Z/0126/26-27' AND NOT deleted AND data->>'reqNo' = '436' AND data->>'sup' = 'ISHWARI ENTERPRISES'
  RETURNING coll, id, data, deleted, rev, updated_by)
INSERT INTO record_history(coll, id, data, deleted, rev, changed_by) SELECT coll, id, data, deleted, rev, updated_by FROM w
$q1$;
EXECUTE $q2$
WITH w AS (
  UPDATE records SET data = data || '{"status":"Approved"}'::jsonb, rev = nextval('rev_seq'), updated_at = NOW(), updated_by = 'Data fix (request 436)'
  WHERE coll = 'reqs' AND id = '436' AND NOT deleted AND data->>'status' = 'PO approved' AND data->>'by' = 'SUVARNA' AND data->>'job' = 'ZT2466' AND NOT (data ? 'poNo')
    AND NOT EXISTS (SELECT 1 FROM records p WHERE p.coll = 'saved' AND NOT p.deleted AND p.data->'reqNos' ? '436')
  RETURNING coll, id, data, deleted, rev, updated_by)
INSERT INTO record_history(coll, id, data, deleted, rev, changed_by) SELECT coll, id, data, deleted, rev, updated_by FROM w
$q2$;
END $fix$;
