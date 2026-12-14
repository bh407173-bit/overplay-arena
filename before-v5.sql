-- Called inside the migration transaction after acquiring the application advisory lock.
-- Private one-time data copy for an existing pre-V5 install. No active session tokens.
DO $snapshot$
DECLARE
  relation_name text;
BEGIN
  IF to_regclass('public.players') IS NULL OR to_regclass('public.match_favorites') IS NOT NULL THEN
    RETURN;
  END IF;
  CREATE SCHEMA overplay_before_v5;
  REVOKE ALL ON SCHEMA overplay_before_v5 FROM PUBLIC;
  -- Prevent source changes while the related rows are copied.
  FOR relation_name IN
    SELECT tablename FROM pg_catalog.pg_tables WHERE schemaname = 'public'
    AND tablename = ANY(ARRAY['players','ledger','rounds','favorites','catalog','settings','activity',
      'login_history','matches','balls','predictions','media','result_overrides','game_templates',
      'challenges','cricket_picks','allocations','deductions','categories','incidents',
      'arena_migrations','extreme_draws']) ORDER BY tablename
  LOOP
    EXECUTE format('LOCK TABLE public.%I IN SHARE MODE',relation_name);
  END LOOP;
  FOR relation_name IN
    SELECT relname FROM pg_catalog.pg_locks l JOIN pg_catalog.pg_class c ON c.oid=l.relation
    WHERE l.pid=pg_backend_pid() AND l.mode='ShareLock' AND l.granted AND c.relkind='r'
    AND c.relnamespace='public'::regnamespace
  LOOP
    EXECUTE format('CREATE TABLE overplay_before_v5.%I AS TABLE public.%I',relation_name,relation_name);
    EXECUTE format('REVOKE ALL ON overplay_before_v5.%I FROM PUBLIC',relation_name);
  END LOOP;
  IF to_regclass('overplay_before_v5.players') IS NULL THEN
    RAISE EXCEPTION 'Could not preserve the pre-V5 accounts';
  END IF;
END $snapshot$;
