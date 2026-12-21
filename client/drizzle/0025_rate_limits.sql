-- Rate limits shared by every server instance (the in-memory limiter counts per instance, so on
-- Vercel the real cap was a multiple of the intended one). Fixed windows: a key's count resets once
-- its window has passed. Only app.rate_hit touches the table; app_user has no grants on it.
CREATE TABLE IF NOT EXISTS app.rate_limits (
 key text PRIMARY KEY,
 started timestamptz NOT NULL,
 hits integer NOT NULL
);--> statement-breakpoint
ALTER TABLE app.rate_limits ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
REVOKE ALL ON app.rate_limits FROM PUBLIC;--> statement-breakpoint
-- p_checks: [{"k": key, "l": limit, "w": window in ms}, …] (1–8 of them). Checks all, then counts
-- one hit on every key only when all pass. Returns 0 to go ahead, or the ms to wait.
CREATE OR REPLACE FUNCTION app.rate_hit(p_checks jsonb) RETURNS bigint
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE c jsonb; k text; l integer; w bigint; r app.rate_limits; t timestamptz := clock_timestamp(); wait bigint := 0; keys text[] := '{}';
BEGIN
 IF jsonb_typeof(p_checks) <> 'array' OR jsonb_array_length(p_checks) NOT BETWEEN 1 AND 8 THEN RAISE EXCEPTION 'bad rate check'; END IF;
 FOR c IN SELECT value FROM jsonb_array_elements(p_checks) LOOP
  k := left(c->>'k', 200); l := (c->>'l')::integer; w := (c->>'w')::bigint;
  IF k IS NULL OR k = '' OR l IS NULL OR l < 1 OR w IS NULL OR w < 1000 OR w > 2678400000 THEN RAISE EXCEPTION 'bad rate check'; END IF;
  INSERT INTO app.rate_limits AS x (key, started, hits) VALUES (k, t, 0) ON CONFLICT (key) DO NOTHING;
  SELECT * INTO r FROM app.rate_limits x WHERE x.key = k FOR UPDATE;
  IF t >= r.started + make_interval(secs => w / 1000.0) THEN
   UPDATE app.rate_limits x SET started = t, hits = 0 WHERE x.key = k;
   r.started := t; r.hits := 0;
  END IF;
  IF r.hits >= l THEN
   wait := greatest(wait, ceil(extract(epoch FROM (r.started + make_interval(secs => w / 1000.0) - t)) * 1000)::bigint, 1);
  END IF;
  keys := keys || k;
 END LOOP;
 IF wait > 0 THEN RETURN wait; END IF;
 UPDATE app.rate_limits x SET hits = x.hits + 1 WHERE x.key = ANY(keys);
 IF random() < 0.01 THEN DELETE FROM app.rate_limits x WHERE x.started < t - interval '32 days'; END IF;
 RETURN 0;
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.rate_hit(jsonb) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.rate_hit(jsonb) TO app_user;
