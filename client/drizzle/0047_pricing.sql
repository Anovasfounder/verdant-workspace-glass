-- Admin → Pricing: founders change the plan cards (price, name, line, features, "Everything in …",
-- which card is picked) without a deploy. The defaults stay in src/data/pricing.ts; this keeps only
-- what was changed, as {"<plan id>": {...}}. Plan limits are not here: they stay in pricing.ts and
-- app.plan_limits (0030), because the database enforces them.
-- Anyone may read the prices (they are public on /pricing); only founders write them. Every save is
-- kept in app.pricing_log, so an earlier version can be put back.

CREATE TABLE IF NOT EXISTS app.pricing (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  plans jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(plans) = 'object'),
  updated timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_by uuid
);--> statement-breakpoint
ALTER TABLE app.pricing ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

CREATE TABLE IF NOT EXISTS app.pricing_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  plans jsonb NOT NULL,
  at timestamptz NOT NULL DEFAULT clock_timestamp(),
  by uuid
);--> statement-breakpoint
ALTER TABLE app.pricing_log ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.pricing() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce((SELECT plans FROM app.pricing WHERE id), '{}'::jsonb)
$$;--> statement-breakpoint

-- Checks the shape again here (the server checks it first with zod): known plans only, Starter
-- stays free, paid plans ₹49–₹2,00,000 a month, short words, at most 12 features.
CREATE OR REPLACE FUNCTION app.founder_set_pricing(p_plans jsonb) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE k text; v jsonb; f jsonb;
BEGIN
 IF NOT app.is_founder() THEN RAISE insufficient_privilege; END IF;
 IF p_plans IS NULL OR jsonb_typeof(p_plans) <> 'object' THEN RAISE EXCEPTION 'pricing:shape'; END IF;
 FOR k, v IN SELECT * FROM jsonb_each(p_plans) LOOP
  IF k NOT IN ('starter','pro','pro-plus','studio','agency','scale') OR jsonb_typeof(v) <> 'object' THEN RAISE EXCEPTION 'pricing:plan'; END IF;
  IF v ? 'monthly' THEN
   IF jsonb_typeof(v->'monthly') <> 'number' OR (v->>'monthly')::numeric <> floor((v->>'monthly')::numeric) THEN RAISE EXCEPTION 'pricing:price'; END IF;
   IF k = 'starter' AND (v->>'monthly')::int <> 0 THEN RAISE EXCEPTION 'pricing:price'; END IF;
   IF k <> 'starter' AND (v->>'monthly')::int NOT BETWEEN 49 AND 200000 THEN RAISE EXCEPTION 'pricing:price'; END IF;
  END IF;
  IF v ? 'name' AND length(btrim(coalesce(v->>'name', ''))) NOT BETWEEN 1 AND 30 THEN RAISE EXCEPTION 'pricing:words'; END IF;
  IF v ? 'tag' AND length(coalesce(v->>'tag', '')) > 60 THEN RAISE EXCEPTION 'pricing:words'; END IF;
  IF v ? 'base' AND length(coalesce(v->>'base', '')) > 60 THEN RAISE EXCEPTION 'pricing:words'; END IF;
  IF v ? 'features' THEN
   IF jsonb_typeof(v->'features') <> 'array' OR jsonb_array_length(v->'features') > 12 THEN RAISE EXCEPTION 'pricing:words'; END IF;
   FOR f IN SELECT * FROM jsonb_array_elements(v->'features') LOOP
    IF jsonb_typeof(f) <> 'string' OR length(btrim(f #>> '{}')) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION 'pricing:words'; END IF;
   END LOOP;
  END IF;
  IF v ? 'pick' AND jsonb_typeof(v->'pick') <> 'boolean' THEN RAISE EXCEPTION 'pricing:shape'; END IF;
 END LOOP;
 INSERT INTO app.pricing (id, plans, updated, updated_by) VALUES (true, p_plans, clock_timestamp(), app.user_id())
 ON CONFLICT (id) DO UPDATE SET plans = excluded.plans, updated = excluded.updated, updated_by = excluded.updated_by;
 INSERT INTO app.pricing_log (plans, by) VALUES (p_plans, app.user_id());
END $$;--> statement-breakpoint

-- The last 20 saves, newest first, for "put back".
CREATE OR REPLACE FUNCTION app.founder_pricing_log() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT app.is_founder() THEN RAISE insufficient_privilege; END IF;
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'plans', l.plans, 'at', l.at) ORDER BY l.id DESC), '[]'::jsonb)
  FROM (SELECT * FROM app.pricing_log ORDER BY id DESC LIMIT 20) l);
END $$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.pricing(), app.founder_set_pricing(jsonb), app.founder_pricing_log() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.pricing(), app.founder_set_pricing(jsonb), app.founder_pricing_log() TO app_user;
