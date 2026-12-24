-- Gift links (Admin → Gifts): a founder makes /gift/<token> for a plan and a length; whoever opens
-- it signs up or signs in and unwraps it. Same secret handling as invite links: 256-bit tokens,
-- looked up by SHA-256; the link itself is kept so founders can copy it again (no grants on these
-- tables: only the functions below reach them). Claiming makes a gift row in app.billing (0033), so
-- it counts like a purchase, isn't revenue and never locks the workspace when it ends.

CREATE TABLE IF NOT EXISTS app.gift_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  token text NOT NULL CHECK (token ~ '^[A-Za-z0-9_-]{43}$'),
  plan text NOT NULL CHECK (plan IN ('pro','pro-plus','studio','agency','scale')),
  days integer NOT NULL CHECK (days BETWEEN 1 AND 730),
  max_uses integer NOT NULL CHECK (max_uses BETWEEN 1 AND 1000),
  used integer NOT NULL DEFAULT 0 CHECK (used >= 0),
  for_name text CHECK (for_name IS NULL OR length(for_name) <= 80),
  from_name text NOT NULL DEFAULT 'The Quicklee team' CHECK (length(from_name) BETWEEN 1 AND 80),
  message text CHECK (message IS NULL OR length(message) <= 280),
  note text CHECK (note IS NULL OR length(note) <= 200),
  created_by uuid NOT NULL,
  created timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires timestamptz NOT NULL,
  revoked_at timestamptz
);--> statement-breakpoint
ALTER TABLE app.gift_links ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

CREATE TABLE IF NOT EXISTS app.gift_claims (
  link_id uuid NOT NULL REFERENCES app.gift_links ON DELETE CASCADE,
  user_id uuid NOT NULL,
  workspace_id uuid REFERENCES public.workspaces ON DELETE SET NULL,
  billing_id text REFERENCES app.billing,
  at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (link_id, user_id)
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS gift_claims_workspace ON app.gift_claims(link_id, workspace_id);--> statement-breakpoint
ALTER TABLE app.gift_claims ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.gift_state(g app.gift_links) RETURNS text
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT CASE WHEN g.revoked_at IS NOT NULL THEN 'off' WHEN g.expires <= now() THEN 'expired'
   WHEN g.used >= g.max_uses THEN 'used' ELSE 'open' END
$$;--> statement-breakpoint

-- What the gift page shows. Needs no account: the token is the secret.
CREATE OR REPLACE FUNCTION app.gift_info(p_hash text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('plan', g.plan, 'days', g.days, 'for', g.for_name, 'from', g.from_name,
   'message', g.message, 'expires', g.expires, 'state', app.gift_state(g),
   'claimed', app.user_id() IS NOT NULL AND EXISTS (SELECT 1 FROM app.gift_claims c WHERE c.link_id = g.id AND c.user_id = app.user_id()))
 FROM app.gift_links g WHERE g.token_hash = p_hash
$$;--> statement-breakpoint

-- The signed-in owner of a workspace unwraps a gift. Refusals: gift:missing, gift:off,
-- gift:expired, gift:used, gift:claimed (this account or workspace already has it), gift:owner
-- (a teammate, or no workspace yet), gift:subscription (a Razorpay subscription is still charging).
-- Days stack: the gift starts after any time still left on the same plan.
CREATE OR REPLACE FUNCTION app.claim_gift(p_hash text, p_test boolean) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE g app.gift_links; me uuid := app.user_id(); ws uuid; start timestamptz; gid text; ends timestamptz;
BEGIN
 IF me IS NULL THEN RAISE insufficient_privilege; END IF;
 SELECT * INTO g FROM app.gift_links WHERE token_hash = p_hash FOR UPDATE;
 IF g.id IS NULL THEN RAISE EXCEPTION 'gift:missing'; END IF;
 IF EXISTS (SELECT 1 FROM app.gift_claims c WHERE c.link_id = g.id AND c.user_id = me) THEN RAISE EXCEPTION 'gift:claimed'; END IF;
 IF app.gift_state(g) <> 'open' THEN RAISE EXCEPTION 'gift:%', app.gift_state(g); END IF;
 SELECT w.id INTO ws FROM public.workspaces w WHERE w.owner_user_id = me AND w.id = app.workspace_id();
 IF ws IS NULL THEN RAISE EXCEPTION 'gift:owner'; END IF;
 IF EXISTS (SELECT 1 FROM app.gift_claims c WHERE c.link_id = g.id AND c.workspace_id = ws) THEN RAISE EXCEPTION 'gift:claimed'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('billing:' || ws::text, 0));
 IF EXISTS (SELECT 1 FROM app.billing b WHERE b.workspace_id = ws AND b.test = p_test AND b.id LIKE 'sub\_%'
   AND b.cancelled_at IS NULL AND b.status IN ('authenticated','active','pending','halted','paused')) THEN
  RAISE EXCEPTION 'gift:subscription';
 END IF;
 SELECT greatest(now(), coalesce(max(b.ends), now())) INTO start FROM app.billing b
  WHERE b.workspace_id = ws AND b.test = p_test AND b.plan = g.plan AND b.ends > now();
 ends := start + make_interval(days => g.days);
 gid := 'grant_' || replace(gen_random_uuid()::text, '-', '');
 INSERT INTO app.billing (id, workspace_id, user_id, plan, cycle, amount, test, status, ends, gift_note, given_by)
 VALUES (gid, ws, me, g.plan, CASE WHEN g.days >= 365 THEN 'yearly' ELSE 'monthly' END, 0, p_test, 'granted', ends,
   left('Gift link' || coalesce(': ' || coalesce(g.note, g.for_name), ''), 200), g.created_by);
 INSERT INTO app.gift_claims (link_id, user_id, workspace_id, billing_id) VALUES (g.id, me, ws, gid);
 UPDATE app.gift_links SET used = used + 1 WHERE id = g.id;
 RETURN jsonb_build_object('plan', g.plan, 'days', g.days, 'ends', ends);
END $$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.founder_make_gift_link(p_hash text, p_token text, p_plan text, p_days integer, p_uses integer,
  p_valid_days integer, p_for text, p_from text, p_message text, p_note text) RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE id uuid;
BEGIN
 IF NOT app.is_founder() THEN RAISE insufficient_privilege; END IF;
 IF p_valid_days IS NULL OR p_valid_days < 1 OR p_valid_days > 365 THEN RAISE EXCEPTION 'gift:valid'; END IF;
 INSERT INTO app.gift_links (token_hash, token, plan, days, max_uses, for_name, from_name, message, note, created_by, expires)
 VALUES (p_hash, p_token, p_plan, p_days, p_uses, nullif(btrim(coalesce(p_for, '')), ''),
   coalesce(nullif(btrim(coalesce(p_from, '')), ''), 'The Quicklee team'), nullif(btrim(coalesce(p_message, '')), ''),
   nullif(btrim(coalesce(p_note, '')), ''), app.user_id(), now() + make_interval(days => p_valid_days))
 RETURNING gift_links.id INTO id;
 RETURN id;
END $$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.founder_gift_links() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT app.is_founder() THEN RAISE insufficient_privilege; END IF;
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object(
   'id', g.id, 'token', g.token, 'plan', g.plan, 'days', g.days, 'uses', g.max_uses, 'used', g.used,
   'for', g.for_name, 'from', g.from_name, 'message', g.message, 'note', g.note,
   'created', g.created, 'expires', g.expires, 'state', app.gift_state(g),
   'claims', (SELECT coalesce(jsonb_agg(jsonb_build_object(
       'at', c.at, 'studio', coalesce(nullif(w.brand_name, ''), nullif(w.studio, ''), o.name, 'Unnamed'), 'email', coalesce(o.email, ''))
     ORDER BY c.at DESC), '[]'::jsonb)
     FROM app.gift_claims c LEFT JOIN public.workspaces w ON w.id = c.workspace_id
     LEFT JOIN public.members o ON o.workspace_id = c.workspace_id AND o.id = 'owner'
     WHERE c.link_id = g.id)
  ) ORDER BY g.created DESC), '[]'::jsonb) FROM app.gift_links g);
END $$;--> statement-breakpoint

-- Turns a link off. Gifts already unwrapped stay.
CREATE OR REPLACE FUNCTION app.founder_end_gift_link(p_id uuid) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT app.is_founder() THEN RAISE insufficient_privilege; END IF;
 UPDATE app.gift_links SET revoked_at = coalesce(revoked_at, now()) WHERE id = p_id;
END $$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.gift_state(app.gift_links), app.gift_info(text), app.claim_gift(text,boolean),
 app.founder_make_gift_link(text,text,text,integer,integer,integer,text,text,text,text), app.founder_gift_links(), app.founder_end_gift_link(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.gift_info(text), app.claim_gift(text,boolean),
 app.founder_make_gift_link(text,text,text,integer,integer,integer,text,text,text,text), app.founder_gift_links(), app.founder_end_gift_link(uuid) TO app_user;
