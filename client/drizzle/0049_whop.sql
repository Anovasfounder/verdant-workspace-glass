-- Whop: a second checkout beside Razorpay (src/server/whop.ts), for buyers paying from outside
-- India. Each Whop checkout gets its own one-time Whop variant, so a purchase is a row `whop_<variant
-- id without "plan_">`; the server reads its payments back from Whop and stores them through
-- app.billing_apply, which now treats Whop purchases like one-time Razorpay orders (a month or a
-- year from the first payment, days left on the same plan added on).

ALTER TABLE app.billing DROP CONSTRAINT IF EXISTS billing_id_check;--> statement-breakpoint
ALTER TABLE app.billing ADD CONSTRAINT billing_id_check CHECK (id ~ '^(sub|order|grant|free|whop)_[A-Za-z0-9]+$');--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.billing_apply(p_id text, p_status text, p_ends bigint, p_payments jsonb) RETURNS text[]
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE b app.billing; c app.billing; base timestamptz;
BEGIN
 SELECT * INTO b FROM app.billing WHERE id = p_id;
 IF b.id IS NULL THEN RETURN NULL; END IF;
 -- One at a time per workspace, so two purchases landing together agree on which is newest.
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('billing:' || coalesce(b.workspace_id::text, b.id), 0));
 SELECT * INTO b FROM app.billing WHERE id = p_id FOR UPDATE;
 INSERT INTO app.billing_payments (id, billing_id, amount, paid_at, receipt)
 SELECT x.id, p_id, x.amount, to_timestamp(x.at), x.receipt
 FROM jsonb_to_recordset(p_payments) AS x(id text, amount integer, at bigint, receipt text)
 ON CONFLICT (id) DO NOTHING;
 IF p_id LIKE 'order\_%' OR p_id LIKE 'whop\_%' THEN
  SELECT min(paid_at) INTO base FROM app.billing_payments WHERE billing_id = p_id;
  IF b.ends IS NULL AND base IS NOT NULL THEN
   -- Days still left on the same plan are added on.
   SELECT greatest(base, max(o.ends)) INTO base FROM app.billing o
    WHERE o.workspace_id = b.workspace_id AND o.test = b.test AND o.plan = b.plan AND o.id <> b.id;
   b.ends := base + CASE b.cycle WHEN 'yearly' THEN interval '1 year' ELSE interval '1 month' END;
  END IF;
 ELSIF p_ends IS NOT NULL THEN
  b.ends := greatest(b.ends, to_timestamp(p_ends));
 END IF;
 UPDATE app.billing SET status = p_status, ends = b.ends WHERE id = p_id;
 c := app.billing_current(b.workspace_id, b.test);
 RETURN coalesce((SELECT array_agg(o.id) FROM app.billing o
  WHERE o.workspace_id = b.workspace_id AND o.test = b.test AND o.id LIKE 'sub\_%'
    AND o.status IN ('authenticated','active','pending','halted','paused') AND o.created < c.created), '{}');
END $$;--> statement-breakpoint
