-- Quicklee's own plans, paid through Razorpay (src/server/billing.ts). Nothing in the browser can
-- mark a plan as paid: rows change only through app.billing_apply, which the server calls with what
-- it has just read back from Razorpay. Test-key rows are kept apart from live ones (`test`).

CREATE TABLE IF NOT EXISTS app.billing (
  id text PRIMARY KEY CHECK (id ~ '^(sub|order)_[A-Za-z0-9]+$'),
  -- Kept without the workspace if it is ever deleted: payment records have to be retained.
  workspace_id uuid REFERENCES public.workspaces ON DELETE SET NULL,
  user_id uuid NOT NULL,
  plan text NOT NULL, cycle text NOT NULL CHECK (cycle IN ('monthly','yearly')),
  amount integer NOT NULL CHECK (amount > 0), -- paise
  test boolean NOT NULL, status text NOT NULL DEFAULT 'created',
  link text, -- Razorpay's page for a subscription, where a failed payment can be fixed
  ends timestamptz, -- paid up to
  cancelled_at timestamptz, -- renewal turned off by the owner
  created timestamptz NOT NULL DEFAULT clock_timestamp()
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS billing_workspace ON app.billing(workspace_id, test, created);--> statement-breakpoint
ALTER TABLE app.billing ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

CREATE TABLE IF NOT EXISTS app.billing_payments (
  id text PRIMARY KEY, billing_id text NOT NULL REFERENCES app.billing,
  amount integer NOT NULL, paid_at timestamptz NOT NULL, receipt text
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS billing_payments_billing ON app.billing_payments(billing_id, paid_at);--> statement-breakpoint
ALTER TABLE app.billing_payments ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

-- The plan in force: the newest paid one that hasn't run out. A subscription gets 4 days more while
-- Razorpay is still charging or retrying.
CREATE OR REPLACE FUNCTION app.billing_current(ws uuid, p_test boolean) RETURNS app.billing
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT b.* FROM app.billing b
 WHERE b.workspace_id = ws AND b.test = p_test
   AND b.ends + CASE WHEN b.status IN ('active','pending') AND b.cancelled_at IS NULL THEN interval '4 days' ELSE interval '0' END > now()
 ORDER BY b.created DESC LIMIT 1
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.billing_state(p_test boolean) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE ws uuid := app.workspace_id(); c app.billing; money boolean := app.has_role('owner','admin','finance');
BEGIN
 IF ws IS NULL THEN RAISE insufficient_privilege; END IF;
 c := app.billing_current(ws, p_test);
 RETURN jsonb_build_object(
  'owner', app.has_role('owner'),
  'current', CASE WHEN c.id IS NULL THEN NULL ELSE jsonb_build_object(
    'id', c.id, 'plan', c.plan, 'cycle', c.cycle, 'status', c.status, 'ends', c.ends, 'amount', c.amount,
    'renews', c.id LIKE 'sub\_%' AND c.cancelled_at IS NULL AND c.status IN ('active','pending'),
    'fix', CASE WHEN app.has_role('owner') AND c.status IN ('pending','halted') THEN c.link END) END,
  'payments', CASE WHEN money THEN coalesce((SELECT jsonb_agg(x ORDER BY x.at DESC) FROM (
     SELECT p.id, p.amount, p.paid_at AS at, p.receipt, b.plan, b.cycle
     FROM app.billing_payments p JOIN app.billing b ON b.id = p.billing_id
     WHERE b.workspace_id = ws AND b.test = p_test ORDER BY p.paid_at DESC LIMIT 24) x), '[]'::jsonb) ELSE '[]'::jsonb END);
END $$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.billing_start(p_id text, p_plan text, p_cycle text, p_amount integer, p_test boolean, p_link text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT app.has_role('owner') THEN RAISE insufficient_privilege; END IF;
 INSERT INTO app.billing (id, workspace_id, user_id, plan, cycle, amount, test, link)
 VALUES (p_id, app.workspace_id(), app.user_id(), p_plan, p_cycle, p_amount, p_test, p_link);
END $$;--> statement-breakpoint

-- Records what Razorpay says about one purchase. Safe to repeat and in any order. Returns null for a
-- purchase that isn't ours, otherwise the older subscriptions a newer plan replaces, to be stopped.
-- p_ends: end of the paid billing cycle (subscriptions). p_payments: [{id, amount, at, receipt}].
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
 IF p_id LIKE 'order\_%' THEN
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

-- The owner turned renewal off (after Razorpay confirmed it).
CREATE OR REPLACE FUNCTION app.billing_cancelled(p_id text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT app.has_role('owner') THEN RAISE insufficient_privilege; END IF;
 UPDATE app.billing SET cancelled_at = coalesce(cancelled_at, now()) WHERE id = p_id AND workspace_id = app.workspace_id();
END $$;--> statement-breakpoint

-- A workspace with a paid plan can't be deleted (joining another team gives up an empty one):
-- its subscription would go on charging with nothing to show for it.
CREATE OR REPLACE FUNCTION app.keep_paid_workspace() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF (app.billing_current(OLD.id, false)).id IS NOT NULL THEN RAISE EXCEPTION 'This workspace has a paid plan'; END IF;
 RETURN OLD;
END $$;--> statement-breakpoint
DROP TRIGGER IF EXISTS workspaces_keep_paid ON public.workspaces;--> statement-breakpoint
CREATE TRIGGER workspaces_keep_paid BEFORE DELETE ON public.workspaces FOR EACH ROW EXECUTE FUNCTION app.keep_paid_workspace();--> statement-breakpoint

REVOKE ALL ON FUNCTION app.billing_current(uuid,boolean), app.billing_state(boolean), app.billing_start(text,text,text,integer,boolean,text),
 app.billing_apply(text,text,bigint,jsonb), app.billing_cancelled(text), app.keep_paid_workspace() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.billing_state(boolean), app.billing_start(text,text,text,integer,boolean,text),
 app.billing_apply(text,text,bigint,jsonb), app.billing_cancelled(text) TO app_user;
