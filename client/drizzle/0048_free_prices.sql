-- Admin → Pricing with no lowest price (owner's choice): any plan may be set to ₹0. Razorpay can't
-- take ₹0, so a ₹0 plan is switched on here without a payment: a row `free_…`, amount 0, status
-- 'paid', for a month or a year like a one-time order. It counts like a purchase (limits, Lee,
-- lock at the end, renew), never as revenue, and earns no commission (no payment).

ALTER TABLE app.billing DROP CONSTRAINT IF EXISTS billing_id_check;--> statement-breakpoint
ALTER TABLE app.billing ADD CONSTRAINT billing_id_check CHECK (id ~ '^(sub|order|grant|free)_[A-Za-z0-9]+$');--> statement-breakpoint
ALTER TABLE app.billing DROP CONSTRAINT IF EXISTS billing_amount_check;--> statement-breakpoint
ALTER TABLE app.billing ADD CONSTRAINT billing_amount_check CHECK (amount > 0 OR (amount = 0 AND (id LIKE 'grant\_%' OR id LIKE 'free\_%')));--> statement-breakpoint

-- The owner takes a plan that is ₹0 right now (read from app.pricing, never from the caller).
-- Like renewing: days left on the same plan are added on, and only within 10 days of the end.
CREATE OR REPLACE FUNCTION app.billing_free(p_plan text, p_cycle text, p_test boolean) RETURNS text
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE ws uuid := app.workspace_id(); cur app.billing; base timestamptz; fid text;
BEGIN
 IF ws IS NULL OR NOT app.has_role('owner') THEN RAISE insufficient_privilege; END IF;
 IF p_plan NOT IN ('pro','pro-plus','studio','agency','scale') OR p_cycle NOT IN ('monthly','yearly') THEN RAISE EXCEPTION 'billing:plan'; END IF;
 IF coalesce(app.pricing() #>> ARRAY[p_plan, 'monthly'], '') <> '0' THEN RAISE EXCEPTION 'billing:not_free'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('billing:' || ws::text, 0));
 cur := app.billing_current(ws, p_test);
 IF cur.id IS NOT NULL AND cur.id LIKE 'sub\_%' AND cur.status IN ('authenticated','active','pending','halted','paused') AND cur.cancelled_at IS NULL THEN
  RAISE EXCEPTION 'billing:subscription';
 END IF;
 IF cur.plan = p_plan AND cur.cycle = p_cycle AND cur.ends > now() + interval '10 days' THEN RAISE EXCEPTION 'billing:early'; END IF;
 SELECT greatest(now(), max(o.ends)) INTO base FROM app.billing o
  WHERE o.workspace_id = ws AND o.test = p_test AND o.plan = p_plan AND o.id NOT LIKE 'grant\_%';
 fid := 'free_' || replace(gen_random_uuid()::text, '-', '');
 INSERT INTO app.billing (id, workspace_id, user_id, plan, cycle, amount, test, status, ends)
 VALUES (fid, ws, app.user_id(), p_plan, p_cycle, 0, p_test, 'paid',
  coalesce(base, now()) + CASE p_cycle WHEN 'yearly' THEN interval '1 year' ELSE interval '1 month' END);
 RETURN fid;
END $$;--> statement-breakpoint

-- Same checks as 0047, without the lowest price: paid plans ₹0–₹9,99,999 a month, Starter stays ₹0.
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
   IF k = 'starter' AND (v->>'monthly')::numeric <> 0 THEN RAISE EXCEPTION 'pricing:price'; END IF;
   IF (v->>'monthly')::numeric NOT BETWEEN 0 AND 999999 THEN RAISE EXCEPTION 'pricing:price'; END IF;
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

REVOKE ALL ON FUNCTION app.billing_free(text,text,boolean) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.billing_free(text,text,boolean) TO app_user;
