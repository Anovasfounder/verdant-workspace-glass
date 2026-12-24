-- Founders can give any workspace a plan for a set time (Admin → Workspaces → Give a plan).
-- A gift is a row in app.billing with id `grant_…`, amount 0 and status 'granted', so every place
-- that asks "which plan is in force" (app.billing_current, limits, Lee's answers) sees it with no
-- other change. It is not a purchase: Razorpay never sees it, it has no payments, it is left out of
-- revenue, and a gift running out never locks a workspace (it falls back to Starter, or to what was
-- paid before). Only app.founder_give_plan / app.founder_end_gift write gifts, and both check
-- app.is_founder() in the same transaction.

ALTER TABLE app.billing DROP CONSTRAINT IF EXISTS billing_id_check;--> statement-breakpoint
ALTER TABLE app.billing ADD CONSTRAINT billing_id_check CHECK (id ~ '^(sub|order|grant)_[A-Za-z0-9]+$');--> statement-breakpoint
ALTER TABLE app.billing DROP CONSTRAINT IF EXISTS billing_amount_check;--> statement-breakpoint
ALTER TABLE app.billing ADD CONSTRAINT billing_amount_check CHECK (amount > 0 OR (id LIKE 'grant\_%' AND amount = 0));--> statement-breakpoint
ALTER TABLE app.billing ADD COLUMN IF NOT EXISTS gift_note text CHECK (gift_note IS NULL OR length(gift_note) <= 200);--> statement-breakpoint
ALTER TABLE app.billing ADD COLUMN IF NOT EXISTS given_by uuid;--> statement-breakpoint

-- Gives `p_plan` to workspace `ws` for `p_days` days from now, replacing any gift still running.
-- Refused while the workspace has a Razorpay subscription that is still charging: a newer plan
-- would make billing_apply stop that subscription.
CREATE OR REPLACE FUNCTION app.founder_give_plan(ws uuid, p_plan text, p_days integer, p_note text, p_test boolean) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE owner_id uuid; gid text;
BEGIN
 IF NOT app.is_founder() THEN RAISE insufficient_privilege; END IF;
 IF p_plan NOT IN ('pro','pro-plus','studio','agency','scale') THEN RAISE EXCEPTION 'gift:plan'; END IF;
 IF p_days IS NULL OR p_days < 1 OR p_days > 730 THEN RAISE EXCEPTION 'gift:days'; END IF;
 SELECT w.owner_user_id INTO owner_id FROM public.workspaces w WHERE w.id = ws;
 IF owner_id IS NULL THEN RAISE EXCEPTION 'gift:workspace'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('billing:' || ws::text, 0));
 IF EXISTS (SELECT 1 FROM app.billing b WHERE b.workspace_id = ws AND b.test = p_test AND b.id LIKE 'sub\_%'
   AND b.cancelled_at IS NULL AND b.status IN ('authenticated','active','pending','halted','paused')) THEN
  RAISE EXCEPTION 'gift:subscription';
 END IF;
 UPDATE app.billing SET ends = least(ends, now()), cancelled_at = coalesce(cancelled_at, now())
  WHERE workspace_id = ws AND test = p_test AND id LIKE 'grant\_%' AND ends > now();
 gid := 'grant_' || replace(gen_random_uuid()::text, '-', '');
 INSERT INTO app.billing (id, workspace_id, user_id, plan, cycle, amount, test, status, ends, gift_note, given_by)
 VALUES (gid, ws, owner_id, p_plan, CASE WHEN p_days >= 365 THEN 'yearly' ELSE 'monthly' END, 0, p_test, 'granted',
   now() + make_interval(days => p_days), nullif(btrim(coalesce(p_note, '')), ''), app.user_id());
 RETURN app.founder_plan_of(ws, p_test);
END $$;--> statement-breakpoint

-- Ends a gift now. The workspace goes back to what it paid for, or Starter.
CREATE OR REPLACE FUNCTION app.founder_end_gift(p_id text) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT app.is_founder() THEN RAISE insufficient_privilege; END IF;
 UPDATE app.billing SET ends = least(ends, now()), cancelled_at = coalesce(cancelled_at, now())
  WHERE id = p_id AND id LIKE 'grant\_%';
END $$;--> statement-breakpoint

-- The plan in force for one workspace, for the founder's workspace sheet.
CREATE OR REPLACE FUNCTION app.founder_plan_of(ws uuid, p_test boolean) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE c app.billing;
BEGIN
 IF NOT app.is_founder() THEN RAISE insufficient_privilege; END IF;
 c := app.billing_current(ws, p_test);
 IF c.id IS NULL THEN RETURN jsonb_build_object('plan', 'starter'); END IF;
 RETURN jsonb_build_object('plan', c.plan, 'ends', c.ends, 'id', c.id, 'gift', c.id LIKE 'grant\_%', 'note', c.gift_note);
END $$;--> statement-breakpoint

-- A gift that ran out doesn't lock the workspace: only paid time does (0024).
CREATE OR REPLACE FUNCTION app.plan_status(p_test boolean) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE ws uuid := app.workspace_id(); c app.billing; live boolean;
BEGIN
 IF ws IS NULL THEN RETURN NULL; END IF;
 c := app.billing_current(ws, p_test);
 live := c.id IS NOT NULL;
 IF NOT live THEN
  SELECT * INTO c FROM app.billing b WHERE b.workspace_id = ws AND b.test = p_test AND b.ends IS NOT NULL
   AND b.id NOT LIKE 'grant\_%' ORDER BY b.ends DESC LIMIT 1;
  IF c.id IS NULL THEN RETURN NULL; END IF;
 END IF;
 RETURN jsonb_build_object('plan', c.plan, 'cycle', c.cycle, 'ends', c.ends, 'ended', NOT live, 'owner', app.has_role('owner'),
  'renews', c.id LIKE 'sub\_%' AND c.cancelled_at IS NULL AND c.status IN ('active','pending'));
END $$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.workspace_plan(ws uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(
  (app.billing_current(ws, app.test_keys())).plan,
  (SELECT b.plan FROM app.billing b WHERE b.workspace_id = ws AND b.test = app.test_keys() AND b.ends IS NOT NULL
     AND b.id NOT LIKE 'grant\_%' ORDER BY b.ends DESC LIMIT 1),
  'starter')
$$;--> statement-breakpoint

-- The owner's Plan & billing screen says a gift is a gift.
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
    'gift', c.id LIKE 'grant\_%',
    'renews', c.id LIKE 'sub\_%' AND c.cancelled_at IS NULL AND c.status IN ('active','pending'),
    'fix', CASE WHEN app.has_role('owner') AND c.status IN ('pending','halted') THEN c.link END) END,
  'payments', CASE WHEN money THEN coalesce((SELECT jsonb_agg(x ORDER BY x.at DESC) FROM (
     SELECT p.id, p.amount, p.paid_at AS at, p.receipt, b.plan, b.cycle
     FROM app.billing_payments p JOIN app.billing b ON b.id = p.billing_id
     WHERE b.workspace_id = ws AND b.test = p_test ORDER BY p.paid_at DESC LIMIT 24) x), '[]'::jsonb) ELSE '[]'::jsonb END);
END $$;--> statement-breakpoint

-- A gifted workspace can still be given up (joining another team): only paid plans keep it.
CREATE OR REPLACE FUNCTION app.keep_paid_workspace() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE c app.billing := app.billing_current(OLD.id, false);
BEGIN
 IF c.id IS NOT NULL AND c.id NOT LIKE 'grant\_%' THEN RAISE EXCEPTION 'This workspace has a paid plan'; END IF;
 RETURN OLD;
END $$;--> statement-breakpoint

-- Revenue counts purchases only; gifts are listed on their own.
CREATE OR REPLACE FUNCTION app.founder_billing(p_test boolean) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT app.is_founder() THEN RAISE insufficient_privilege; END IF;
 RETURN jsonb_build_object(
  'purchases', (SELECT coalesce(jsonb_agg(jsonb_build_object(
     'id', b.id, 'workspace', b.workspace_id,
     'studio', coalesce(nullif(w.brand_name, ''), nullif(w.studio, ''), o.name, CASE WHEN b.workspace_id IS NULL THEN 'Deleted workspace' ELSE 'Unnamed' END),
     'email', coalesce(o.email, ''),
     'plan', b.plan, 'cycle', b.cycle, 'amount', b.amount, 'status', b.status,
     'ends', b.ends, 'cancelled', b.cancelled_at, 'created', b.created,
     'current', b.workspace_id IS NOT NULL AND (app.billing_current(b.workspace_id, p_test)).id = b.id,
     'paid', (SELECT coalesce(sum(p.amount), 0) FROM app.billing_payments p WHERE p.billing_id = b.id)
   ) ORDER BY b.created DESC), '[]'::jsonb)
   FROM app.billing b
   LEFT JOIN public.workspaces w ON w.id = b.workspace_id
   LEFT JOIN public.members o ON o.workspace_id = b.workspace_id AND o.id = 'owner'
   WHERE b.test = p_test AND b.id NOT LIKE 'grant\_%'),
  'payments', (SELECT coalesce(jsonb_agg(x ORDER BY x.at DESC), '[]'::jsonb) FROM (
   SELECT p.id, p.amount, p.paid_at AS at, p.receipt, b.id AS purchase, b.plan, b.cycle,
     coalesce(nullif(w.brand_name, ''), nullif(w.studio, ''), o.name, CASE WHEN b.workspace_id IS NULL THEN 'Deleted workspace' ELSE 'Unnamed' END) AS studio
   FROM app.billing_payments p
   JOIN app.billing b ON b.id = p.billing_id
   LEFT JOIN public.workspaces w ON w.id = b.workspace_id
   LEFT JOIN public.members o ON o.workspace_id = b.workspace_id AND o.id = 'owner'
   WHERE b.test = p_test
   ORDER BY p.paid_at DESC LIMIT 500) x),
  'gifts', (SELECT coalesce(jsonb_agg(jsonb_build_object(
     'id', b.id, 'workspace', b.workspace_id,
     'studio', coalesce(nullif(w.brand_name, ''), nullif(w.studio, ''), o.name, 'Unnamed'),
     'email', coalesce(o.email, ''), 'plan', b.plan, 'ends', b.ends, 'note', b.gift_note, 'created', b.created
   ) ORDER BY b.ends DESC), '[]'::jsonb)
   FROM app.billing b
   LEFT JOIN public.workspaces w ON w.id = b.workspace_id
   LEFT JOIN public.members o ON o.workspace_id = b.workspace_id AND o.id = 'owner'
   WHERE b.test = p_test AND b.id LIKE 'grant\_%' AND b.ends > now())
 );
END $$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.founder_give_plan(uuid,text,integer,text,boolean), app.founder_end_gift(text), app.founder_plan_of(uuid,boolean) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.founder_give_plan(uuid,text,integer,text,boolean), app.founder_end_gift(text), app.founder_plan_of(uuid,boolean) TO app_user;
