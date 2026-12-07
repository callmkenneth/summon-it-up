-- This change never applied in the original project: Postgres can't put
-- row-level policies on a view, so the statement failed and the whole file
-- rolled back. The next migration does the policy drop on its own.
SELECT 1;
