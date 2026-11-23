-- REVIEW ONLY. Prepared for stage 5; never executed by this task.
-- LC lives inside the existing profiles.stats JSONB value. No new tables,
-- grants, RLS policies or RPCs are required by the frontend change.
-- These statements inspect schema and policy definitions, not student data.
BEGIN READ ONLY;
SELECT column_name, data_type, udt_name
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'profiles'
  AND column_name IN ('id', 'stats');
SELECT relname, relrowsecurity
FROM pg_class WHERE oid = to_regclass('public.profiles');
SELECT policyname, roles, cmd, qual, with_check
FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles';
SELECT conname, pg_get_constraintdef(oid)
FROM pg_constraint WHERE conrelid = to_regclass('public.profiles');
ROLLBACK;

-- Only if a separate, old installation has no stats column, review its
-- existing application migrations first. Possible DDL, intentionally inactive:
-- ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS stats jsonb
--   NOT NULL DEFAULT '{}'::jsonb;
-- Do not widen profile access. Teachers use the existing linked-student SELECT.
