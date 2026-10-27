-- Additive restoration of task persistence. Existing records remain unchanged.
-- The adapter uses cxa_meta id 2 to backfill one task per existing feedback record once.
BEGIN;
SELECT pg_advisory_xact_lock(88742026);
CREATE TABLE IF NOT EXISTS cxa_tasks (id TEXT PRIMARY KEY, payload JSONB NOT NULL);
COMMIT;
