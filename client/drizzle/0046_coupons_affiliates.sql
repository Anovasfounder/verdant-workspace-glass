-- Coupons and the affiliate program (Admin → Coupons, Admin → Affiliates, /go/<code>, /a/<token>, /partner).
-- No grants on any of these tables: only the functions below reach them. Founder functions check
-- app.is_founder(); affiliate (partner) functions take the SHA-256 of the browser's device secret,
-- like client portal devices (0003). Test and live purchases stay apart (`test`, as in app.billing).

-- ---------------------------------------------------------------- coupons
CREATE TABLE IF NOT EXISTS app.coupons (
  code text PRIMARY KEY CHECK (code ~ '^[A-Z0-9]{3,24}$'),
  kind text NOT NULL CHECK (kind IN ('percent','amount')),
  value integer NOT NULL CHECK (value > 0), -- percent 1–90, or paise off
  plans text[] CHECK (plans IS NULL OR plans <@ ARRAY['pro','pro-plus','studio','agency','scale']), -- null = every plan
  max_uses integer CHECK (max_uses IS NULL OR max_uses BETWEEN 1 AND 100000),
  used integer NOT NULL DEFAULT 0 CHECK (used >= 0),
  note text CHECK (note IS NULL OR length(note) <= 200),
  created_by uuid NOT NULL,
  created timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires timestamptz,
  revoked_at timestamptz,
  CHECK (kind <> 'percent' OR value <= 90)
);--> statement-breakpoint
ALTER TABLE app.coupons ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

-- One row per paid purchase that used a coupon (written once its payment is in).
CREATE TABLE IF NOT EXISTS app.coupon_uses (
  billing_id text PRIMARY KEY REFERENCES app.billing,
  code text NOT NULL REFERENCES app.coupons,
  workspace_id uuid REFERENCES public.workspaces ON DELETE SET NULL,
  amount_off integer NOT NULL CHECK (amount_off >= 0),
  test boolean NOT NULL,
  at timestamptz NOT NULL DEFAULT clock_timestamp()
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS coupon_uses_code ON app.coupon_uses(code, workspace_id);--> statement-breakpoint
ALTER TABLE app.coupon_uses ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

-- What a purchase was before the coupon, and which coupon.
ALTER TABLE app.billing ADD COLUMN IF NOT EXISTS coupon text;--> statement-breakpoint
ALTER TABLE app.billing ADD COLUMN IF NOT EXISTS list_amount integer;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.coupon_state(c app.coupons) RETURNS text
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT CASE WHEN c.revoked_at IS NOT NULL THEN 'off' WHEN c.expires IS NOT NULL AND c.expires <= now() THEN 'expired'
   WHEN c.max_uses IS NOT NULL AND c.used >= c.max_uses THEN 'used' ELSE 'open' END
$$;--> statement-breakpoint

-- The workspace owner asks whether a code works for a plan. Refusals: coupon:missing, coupon:off,
-- coupon:expired, coupon:used, coupon:plan, coupon:again (this workspace already used it), coupon:owner.
CREATE OR REPLACE FUNCTION app.coupon_check(p_code text, p_plan text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE c app.coupons;
BEGIN
 IF NOT app.has_role('owner') THEN RAISE EXCEPTION 'coupon:owner'; END IF;
 SELECT * INTO c FROM app.coupons WHERE code = upper(btrim(coalesce(p_code, '')));
 IF c.code IS NULL THEN RAISE EXCEPTION 'coupon:missing'; END IF;
 IF app.coupon_state(c) <> 'open' THEN RAISE EXCEPTION 'coupon:%', app.coupon_state(c); END IF;
 IF c.plans IS NOT NULL AND NOT (p_plan = ANY (c.plans)) THEN RAISE EXCEPTION 'coupon:plan'; END IF;
 IF EXISTS (SELECT 1 FROM app.coupon_uses u WHERE u.code = c.code AND u.workspace_id = app.workspace_id()) THEN
  RAISE EXCEPTION 'coupon:again';
 END IF;
 RETURN jsonb_build_object('code', c.code, 'kind', c.kind, 'value', c.value);
END $$;--> statement-breakpoint

-- Like app.billing_start (0023), with the price before the coupon and the coupon checked again here.
CREATE OR REPLACE FUNCTION app.billing_start_coupon(p_id text, p_plan text, p_cycle text, p_amount integer, p_test boolean,
  p_link text, p_coupon text, p_list integer) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT app.has_role('owner') THEN RAISE insufficient_privilege; END IF;
 IF p_coupon IS NOT NULL THEN
  PERFORM app.coupon_check(p_coupon, p_plan);
  IF p_list IS NULL OR p_list < p_amount THEN RAISE EXCEPTION 'coupon:amount'; END IF;
 END IF;
 INSERT INTO app.billing (id, workspace_id, user_id, plan, cycle, amount, test, link, coupon, list_amount)
 VALUES (p_id, app.workspace_id(), app.user_id(), p_plan, p_cycle, p_amount, p_test, p_link,
   upper(btrim(p_coupon)), CASE WHEN p_coupon IS NULL THEN NULL ELSE p_list END);
END $$;--> statement-breakpoint

-- ---------------------------------------------------------------- affiliates
CREATE TABLE IF NOT EXISTS app.affiliates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 80),
  email text CHECK (email IS NULL OR length(email) <= 254),
  code text NOT NULL UNIQUE CHECK (code ~ '^[a-z0-9][a-z0-9-]{2,31}$'), -- in their link: /go/<code>
  pct integer NOT NULL DEFAULT 20 CHECK (pct BETWEEN 1 AND 90), -- commission, % of what the customer paid
  note text CHECK (note IS NULL OR length(note) <= 200),
  token_hash text UNIQUE CHECK (token_hash IS NULL OR token_hash ~ '^[0-9a-f]{64}$'), -- sign-in link /a/<token>
  token text CHECK (token IS NULL OR token ~ '^[A-Za-z0-9_-]{43}$'),
  payout jsonb, -- the method they saved last: {method, upi} or {method, name, account, ifsc}
  created_by uuid NOT NULL,
  created timestamptz NOT NULL DEFAULT clock_timestamp(),
  revoked_at timestamptz
);--> statement-breakpoint
ALTER TABLE app.affiliates ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

CREATE TABLE IF NOT EXISTS app.affiliate_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id uuid NOT NULL REFERENCES app.affiliates ON DELETE CASCADE,
  secret_hash text NOT NULL UNIQUE CHECK (secret_hash ~ '^[0-9a-f]{64}$'),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','denied','revoked')),
  pair_code text CHECK (pair_code IS NULL OR pair_code ~ '^[0-9]{4}$'),
  label text NOT NULL DEFAULT '' CHECK (length(label) <= 80),
  place text NOT NULL DEFAULT '' CHECK (length(place) <= 80),
  created timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires timestamptz NOT NULL,
  last_seen timestamptz
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS affiliate_devices_who ON app.affiliate_devices(affiliate_id, status);--> statement-breakpoint
ALTER TABLE app.affiliate_devices ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

-- Which affiliate brought a workspace (first one wins, set before its first paid purchase).
CREATE TABLE IF NOT EXISTS app.affiliate_referrals (
  workspace_id uuid PRIMARY KEY REFERENCES public.workspaces ON DELETE CASCADE,
  affiliate_id uuid NOT NULL REFERENCES app.affiliates ON DELETE CASCADE,
  at timestamptz NOT NULL DEFAULT clock_timestamp()
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS affiliate_referrals_who ON app.affiliate_referrals(affiliate_id);--> statement-breakpoint
ALTER TABLE app.affiliate_referrals ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

CREATE TABLE IF NOT EXISTS app.affiliate_clicks (
  affiliate_id uuid NOT NULL REFERENCES app.affiliates ON DELETE CASCADE,
  day date NOT NULL, clicks integer NOT NULL DEFAULT 0,
  PRIMARY KEY (affiliate_id, day)
);--> statement-breakpoint
ALTER TABLE app.affiliate_clicks ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

-- One commission per customer payment. Withdrawable 7 days after the payment (the refund window).
CREATE TABLE IF NOT EXISTS app.affiliate_earnings (
  payment_id text PRIMARY KEY REFERENCES app.billing_payments,
  billing_id text NOT NULL REFERENCES app.billing,
  affiliate_id uuid NOT NULL REFERENCES app.affiliates ON DELETE CASCADE,
  workspace_id uuid REFERENCES public.workspaces ON DELETE SET NULL,
  base integer NOT NULL CHECK (base > 0), pct integer NOT NULL, amount integer NOT NULL CHECK (amount >= 0),
  plan text NOT NULL, test boolean NOT NULL,
  at timestamptz NOT NULL, ready timestamptz NOT NULL,
  reversed_at timestamptz
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS affiliate_earnings_who ON app.affiliate_earnings(affiliate_id, test, at);--> statement-breakpoint
ALTER TABLE app.affiliate_earnings ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

CREATE TABLE IF NOT EXISTS app.affiliate_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id uuid NOT NULL REFERENCES app.affiliates ON DELETE CASCADE,
  amount integer NOT NULL CHECK (amount > 0), -- paise
  method jsonb NOT NULL,
  test boolean NOT NULL,
  status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','paid','rejected')),
  reference text CHECK (reference IS NULL OR length(reference) <= 120), -- UTR / transaction id, or why it was rejected
  requested timestamptz NOT NULL DEFAULT clock_timestamp(),
  decided timestamptz, decided_by uuid
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS affiliate_payouts_who ON app.affiliate_payouts(affiliate_id, test, requested);--> statement-breakpoint
ALTER TABLE app.affiliate_payouts ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

-- Money for one affiliate, in paise: earned (all), ready (past the 7 days), paid out or asked for, and
-- what can be withdrawn now.
CREATE OR REPLACE FUNCTION app.affiliate_money(p_aff uuid, p_test boolean) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 WITH e AS (
   SELECT coalesce(sum(amount), 0)::bigint AS earned,
     coalesce(sum(amount) FILTER (WHERE ready <= now()), 0)::bigint AS ready
   FROM app.affiliate_earnings WHERE affiliate_id = p_aff AND test = p_test AND reversed_at IS NULL
 ), p AS (
   SELECT coalesce(sum(amount) FILTER (WHERE status = 'paid'), 0)::bigint AS paid,
     coalesce(sum(amount) FILTER (WHERE status = 'requested'), 0)::bigint AS asked
   FROM app.affiliate_payouts WHERE affiliate_id = p_aff AND test = p_test
 )
 SELECT jsonb_build_object('earned', e.earned, 'ready', e.ready, 'pending', e.earned - e.ready,
   'paid', p.paid, 'asked', p.asked, 'available', greatest(0, e.ready - p.paid - p.asked))
 FROM e, p
$$;--> statement-breakpoint

-- /go/<code>: counts a click. True when the code belongs to an active affiliate.
CREATE OR REPLACE FUNCTION app.affiliate_click(p_code text) RETURNS boolean
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE a uuid;
BEGIN
 SELECT id INTO a FROM app.affiliates WHERE code = lower(p_code) AND revoked_at IS NULL;
 IF a IS NULL THEN RETURN false; END IF;
 INSERT INTO app.affiliate_clicks (affiliate_id, day, clicks) VALUES (a, (now() AT TIME ZONE 'Asia/Kolkata')::date, 1)
 ON CONFLICT (affiliate_id, day) DO UPDATE SET clicks = app.affiliate_clicks.clicks + 1;
 RETURN true;
END $$;--> statement-breakpoint

-- The signed-in owner's workspace came through a /go/<code> link. Only before its first payment, only once.
CREATE OR REPLACE FUNCTION app.affiliate_attach(p_code text) RETURNS boolean
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE a uuid; ws uuid := app.workspace_id();
BEGIN
 IF ws IS NULL OR NOT app.has_role('owner') THEN RETURN false; END IF;
 SELECT id INTO a FROM app.affiliates WHERE code = lower(coalesce(p_code, '')) AND revoked_at IS NULL;
 IF a IS NULL THEN RETURN false; END IF;
 IF EXISTS (SELECT 1 FROM app.billing b JOIN app.billing_payments p ON p.billing_id = b.id WHERE b.workspace_id = ws) THEN RETURN false; END IF;
 INSERT INTO app.affiliate_referrals (workspace_id, affiliate_id) VALUES (ws, a) ON CONFLICT DO NOTHING;
 RETURN FOUND;
END $$;--> statement-breakpoint

-- After a purchase is synced (src/server/billing.ts): counts its coupon once and pays the affiliate
-- who brought the workspace a commission on each payment. Safe to repeat; called without a user.
CREATE OR REPLACE FUNCTION app.purchase_settle(p_id text) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE b app.billing; r app.affiliate_referrals; a app.affiliates; paid bigint;
BEGIN
 SELECT * INTO b FROM app.billing WHERE id = p_id;
 IF b.id IS NULL OR b.workspace_id IS NULL THEN RETURN; END IF;
 SELECT coalesce(sum(amount), 0) INTO paid FROM app.billing_payments WHERE billing_id = p_id;
 IF paid <= 0 THEN RETURN; END IF;
 IF b.coupon IS NOT NULL THEN
  INSERT INTO app.coupon_uses (billing_id, code, workspace_id, amount_off, test)
  VALUES (b.id, b.coupon, b.workspace_id, greatest(0, coalesce(b.list_amount, b.amount) - b.amount), b.test)
  ON CONFLICT DO NOTHING;
  IF FOUND THEN UPDATE app.coupons SET used = used + 1 WHERE code = b.coupon; END IF;
 END IF;
 SELECT * INTO r FROM app.affiliate_referrals WHERE workspace_id = b.workspace_id;
 IF r.workspace_id IS NULL THEN RETURN; END IF;
 SELECT * INTO a FROM app.affiliates WHERE id = r.affiliate_id;
 IF a.id IS NULL OR a.revoked_at IS NOT NULL THEN RETURN; END IF;
 INSERT INTO app.affiliate_earnings (payment_id, billing_id, affiliate_id, workspace_id, base, pct, amount, plan, test, at, ready)
 SELECT p.id, b.id, a.id, b.workspace_id, p.amount, a.pct, (p.amount * a.pct) / 100, b.plan, b.test, p.paid_at, p.paid_at + interval '7 days'
 FROM app.billing_payments p WHERE p.billing_id = b.id AND p.amount > 0
 ON CONFLICT (payment_id) DO NOTHING;
END $$;--> statement-breakpoint

-- ------------------------------------------------ affiliate sign-in (device approval, like client portals)
CREATE OR REPLACE FUNCTION app.partner_link_info(p_hash text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('name', a.name) FROM app.affiliates a WHERE a.token_hash = p_hash AND a.revoked_at IS NULL
$$;--> statement-breakpoint

-- A browser asks to sign in through the link. At most 5 open requests per affiliate.
CREATE OR REPLACE FUNCTION app.partner_request(p_hash text, p_secret_hash text, p_code text, p_label text, p_place text) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE a uuid;
BEGIN
 SELECT id INTO a FROM app.affiliates WHERE token_hash = p_hash AND revoked_at IS NULL;
 IF a IS NULL THEN RAISE EXCEPTION 'partner:link'; END IF;
 IF (SELECT count(*) FROM app.affiliate_devices WHERE affiliate_id = a AND status = 'pending' AND expires > now()) >= 5 THEN
  RAISE EXCEPTION 'partner:busy';
 END IF;
 INSERT INTO app.affiliate_devices (affiliate_id, secret_hash, pair_code, label, place, expires)
 VALUES (a, p_secret_hash, p_code, left(coalesce(p_label, ''), 80), left(coalesce(p_place, ''), 80), now() + interval '15 minutes');
END $$;--> statement-breakpoint

-- pending / approved / denied / expired / revoked / unknown, and the code while waiting.
CREATE OR REPLACE FUNCTION app.partner_state(p_secret_hash text) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE d app.affiliate_devices; a app.affiliates;
BEGIN
 SELECT * INTO d FROM app.affiliate_devices WHERE secret_hash = p_secret_hash;
 IF d.id IS NULL THEN RETURN jsonb_build_object('status', 'unknown'); END IF;
 SELECT * INTO a FROM app.affiliates WHERE id = d.affiliate_id;
 IF a.revoked_at IS NOT NULL THEN RETURN jsonb_build_object('status', 'revoked'); END IF;
 IF d.status IN ('pending','approved') AND d.expires <= now() THEN RETURN jsonb_build_object('status', 'expired'); END IF;
 IF d.status = 'approved' THEN
  -- An allowed browser stays in for 90 days after its last visit.
  UPDATE app.affiliate_devices SET last_seen = now(), expires = now() + interval '90 days' WHERE id = d.id;
 END IF;
 RETURN jsonb_build_object('status', d.status, 'code', CASE WHEN d.status = 'pending' THEN d.pair_code END, 'name', a.name);
END $$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.partner_device(p_secret_hash text) RETURNS app.affiliates
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT a.* FROM app.affiliate_devices d JOIN app.affiliates a ON a.id = d.affiliate_id
 WHERE d.secret_hash = p_secret_hash AND d.status = 'approved' AND d.expires > now() AND a.revoked_at IS NULL
$$;--> statement-breakpoint

-- Everything the partner portal shows. Null when this browser isn't signed in.
CREATE OR REPLACE FUNCTION app.partner_view(p_secret_hash text, p_test boolean) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE a app.affiliates;
BEGIN
 a := app.partner_device(p_secret_hash);
 IF a.id IS NULL THEN RETURN NULL; END IF;
 RETURN jsonb_build_object(
  'name', a.name, 'code', a.code, 'pct', a.pct, 'payout', a.payout,
  'money', app.affiliate_money(a.id, p_test),
  'clicks', (SELECT coalesce(sum(clicks), 0) FROM app.affiliate_clicks WHERE affiliate_id = a.id AND day > current_date - 30),
  'clicksAll', (SELECT coalesce(sum(clicks), 0) FROM app.affiliate_clicks WHERE affiliate_id = a.id),
  'signups', (SELECT count(*) FROM app.affiliate_referrals WHERE affiliate_id = a.id),
  'customers', (SELECT count(DISTINCT workspace_id) FROM app.affiliate_earnings WHERE affiliate_id = a.id AND test = p_test AND reversed_at IS NULL),
  -- Customers are never named: only the plan, the amount and the dates.
  'earnings', (SELECT coalesce(jsonb_agg(jsonb_build_object('at', e.at, 'plan', e.plan, 'base', e.base, 'pct', e.pct,
      'amount', e.amount, 'ready', e.ready, 'reversed', e.reversed_at IS NOT NULL) ORDER BY e.at DESC), '[]'::jsonb)
    FROM (SELECT * FROM app.affiliate_earnings WHERE affiliate_id = a.id AND test = p_test ORDER BY at DESC LIMIT 100) e),
  'payouts', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'amount', p.amount, 'method', p.method, 'status', p.status,
      'reference', p.reference, 'requested', p.requested, 'decided', p.decided) ORDER BY p.requested DESC), '[]'::jsonb)
    FROM (SELECT * FROM app.affiliate_payouts WHERE affiliate_id = a.id AND test = p_test ORDER BY requested DESC LIMIT 50) p)
 );
END $$;--> statement-breakpoint

-- The partner asks to be paid. One open request at a time; at least ₹500; no more than is available.
CREATE OR REPLACE FUNCTION app.partner_request_payout(p_secret_hash text, p_test boolean, p_amount integer, p_method jsonb) RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE a app.affiliates; avail bigint; id uuid;
BEGIN
 a := app.partner_device(p_secret_hash);
 IF a.id IS NULL THEN RAISE EXCEPTION 'partner:signin'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('payout:' || a.id::text, 0));
 IF EXISTS (SELECT 1 FROM app.affiliate_payouts WHERE affiliate_id = a.id AND test = p_test AND status = 'requested') THEN
  RAISE EXCEPTION 'payout:open';
 END IF;
 IF p_amount IS NULL OR p_amount < 50000 THEN RAISE EXCEPTION 'payout:min'; END IF;
 avail := (app.affiliate_money(a.id, p_test) ->> 'available')::bigint;
 IF p_amount > avail THEN RAISE EXCEPTION 'payout:balance'; END IF;
 IF jsonb_typeof(p_method) <> 'object' OR NOT (
   (p_method ->> 'method' = 'upi' AND coalesce(p_method ->> 'upi', '') ~ '^[A-Za-z0-9._-]{2,64}@[A-Za-z0-9.-]{2,64}$')
   OR (p_method ->> 'method' = 'bank' AND length(btrim(coalesce(p_method ->> 'name', ''))) BETWEEN 2 AND 80
     AND coalesce(p_method ->> 'account', '') ~ '^[0-9]{6,20}$' AND coalesce(p_method ->> 'ifsc', '') ~ '^[A-Z]{4}0[A-Z0-9]{6}$')
 ) THEN RAISE EXCEPTION 'payout:method'; END IF;
 INSERT INTO app.affiliate_payouts (affiliate_id, amount, method, test) VALUES (a.id, p_amount, p_method, p_test) RETURNING affiliate_payouts.id INTO id;
 UPDATE app.affiliates SET payout = p_method WHERE affiliates.id = a.id;
 RETURN id;
END $$;--> statement-breakpoint

-- ------------------------------------------------------------- founders
CREATE OR REPLACE FUNCTION app.founder_coupons() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT app.is_founder() THEN RAISE insufficient_privilege; END IF;
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('code', c.code, 'kind', c.kind, 'value', c.value, 'plans', c.plans,
   'max', c.max_uses, 'used', c.used, 'note', c.note, 'created', c.created, 'expires', c.expires, 'state', app.coupon_state(c),
   'off', (SELECT coalesce(sum(u.amount_off), 0) FROM app.coupon_uses u WHERE u.code = c.code AND NOT u.test))
  ORDER BY c.created DESC), '[]'::jsonb) FROM app.coupons c);
END $$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.founder_make_coupon(p_code text, p_kind text, p_value integer, p_plans text[], p_max integer,
  p_valid_days integer, p_note text) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT app.is_founder() THEN RAISE insufficient_privilege; END IF;
 IF EXISTS (SELECT 1 FROM app.coupons WHERE code = upper(btrim(p_code))) THEN RAISE EXCEPTION 'coupon:taken'; END IF;
 INSERT INTO app.coupons (code, kind, value, plans, max_uses, note, created_by, expires)
 VALUES (upper(btrim(p_code)), p_kind, p_value, nullif(p_plans, '{}'), p_max, nullif(btrim(coalesce(p_note, '')), ''), app.user_id(),
   CASE WHEN p_valid_days IS NULL THEN NULL ELSE now() + make_interval(days => p_valid_days) END);
END $$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.founder_end_coupon(p_code text) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT app.is_founder() THEN RAISE insufficient_privilege; END IF;
 UPDATE app.coupons SET revoked_at = coalesce(revoked_at, now()) WHERE code = p_code;
END $$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.founder_affiliates(p_test boolean) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT app.is_founder() THEN RAISE insufficient_privilege; END IF;
 RETURN jsonb_build_object(
  'affiliates', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'email', a.email, 'code', a.code,
     'pct', a.pct, 'note', a.note, 'token', a.token, 'created', a.created, 'off', a.revoked_at IS NOT NULL,
     'money', app.affiliate_money(a.id, p_test),
     'clicks', (SELECT coalesce(sum(clicks), 0) FROM app.affiliate_clicks WHERE affiliate_id = a.id),
     'signups', (SELECT count(*) FROM app.affiliate_referrals WHERE affiliate_id = a.id),
     'customers', (SELECT coalesce(jsonb_agg(jsonb_build_object('studio', coalesce(nullif(w.brand_name, ''), nullif(w.studio, ''), 'Unnamed'),
         'email', coalesce(o.email, ''), 'at', r.at,
         'paid', (SELECT coalesce(sum(e.base), 0) FROM app.affiliate_earnings e WHERE e.affiliate_id = a.id AND e.workspace_id = r.workspace_id AND e.test = p_test AND e.reversed_at IS NULL))
       ORDER BY r.at DESC), '[]'::jsonb)
       FROM app.affiliate_referrals r JOIN public.workspaces w ON w.id = r.workspace_id
       LEFT JOIN public.members o ON o.workspace_id = r.workspace_id AND o.id = 'owner' WHERE r.affiliate_id = a.id),
     'devices', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'status', d.status, 'code', CASE WHEN d.status = 'pending' THEN d.pair_code END,
         'label', d.label, 'place', d.place, 'created', d.created, 'seen', d.last_seen) ORDER BY d.created DESC), '[]'::jsonb)
       FROM app.affiliate_devices d WHERE d.affiliate_id = a.id AND d.status IN ('pending','approved') AND d.expires > now())
   ) ORDER BY a.created DESC), '[]'::jsonb) FROM app.affiliates a),
  'payouts', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'affiliate', a.name, 'affiliateId', a.id, 'amount', p.amount,
     'method', p.method, 'status', p.status, 'reference', p.reference, 'requested', p.requested, 'decided', p.decided)
   ORDER BY (p.status = 'requested') DESC, p.requested DESC), '[]'::jsonb)
   FROM (SELECT * FROM app.affiliate_payouts WHERE test = p_test ORDER BY requested DESC LIMIT 200) p JOIN app.affiliates a ON a.id = p.affiliate_id)
 );
END $$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.founder_make_affiliate(p_name text, p_email text, p_code text, p_pct integer, p_note text,
  p_hash text, p_token text) RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE id uuid;
BEGIN
 IF NOT app.is_founder() THEN RAISE insufficient_privilege; END IF;
 IF EXISTS (SELECT 1 FROM app.affiliates WHERE code = lower(btrim(p_code))) THEN RAISE EXCEPTION 'affiliate:code'; END IF;
 INSERT INTO app.affiliates (name, email, code, pct, note, token_hash, token, created_by)
 VALUES (btrim(p_name), nullif(btrim(coalesce(p_email, '')), ''), lower(btrim(p_code)), p_pct, nullif(btrim(coalesce(p_note, '')), ''),
   p_hash, p_token, app.user_id())
 RETURNING affiliates.id INTO id;
 RETURN id;
END $$;--> statement-breakpoint

-- Commission % (applies to payments from now on), a fresh sign-in link (signs every browser out), on/off.
CREATE OR REPLACE FUNCTION app.founder_update_affiliate(p_id uuid, p_pct integer, p_hash text, p_token text, p_off boolean) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT app.is_founder() THEN RAISE insufficient_privilege; END IF;
 UPDATE app.affiliates SET pct = coalesce(p_pct, pct),
   revoked_at = CASE WHEN p_off IS NULL THEN revoked_at WHEN p_off THEN coalesce(revoked_at, now()) ELSE NULL END
 WHERE id = p_id;
 IF p_hash IS NOT NULL THEN
  UPDATE app.affiliates SET token_hash = p_hash, token = p_token WHERE id = p_id;
  UPDATE app.affiliate_devices SET status = 'revoked' WHERE affiliate_id = p_id AND status IN ('pending','approved');
 END IF;
END $$;--> statement-breakpoint

-- Allow / deny a waiting browser (within its 15 minutes), or sign an allowed one out.
CREATE OR REPLACE FUNCTION app.founder_partner_device(p_id uuid, p_action text) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT app.is_founder() THEN RAISE insufficient_privilege; END IF;
 IF p_action IN ('allow','deny') THEN
  UPDATE app.affiliate_devices SET status = CASE p_action WHEN 'allow' THEN 'approved' ELSE 'denied' END, pair_code = NULL,
    expires = CASE p_action WHEN 'allow' THEN now() + interval '90 days' ELSE expires END
  WHERE id = p_id AND status = 'pending' AND expires > now();
 ELSIF p_action = 'revoke' THEN
  UPDATE app.affiliate_devices SET status = 'revoked' WHERE id = p_id AND status = 'approved';
 ELSE RAISE EXCEPTION 'partner:action';
 END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'partner:gone'; END IF;
END $$;--> statement-breakpoint

-- Mark a payout request paid (with the UTR) or rejected (with why). Only an open request.
CREATE OR REPLACE FUNCTION app.founder_decide_payout(p_id uuid, p_paid boolean, p_reference text) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT app.is_founder() THEN RAISE insufficient_privilege; END IF;
 UPDATE app.affiliate_payouts SET status = CASE WHEN p_paid THEN 'paid' ELSE 'rejected' END,
   reference = nullif(left(btrim(coalesce(p_reference, '')), 120), ''), decided = now(), decided_by = app.user_id()
 WHERE id = p_id AND status = 'requested';
 IF NOT FOUND THEN RAISE EXCEPTION 'payout:gone'; END IF;
END $$;--> statement-breakpoint

-- A refunded payment: its commission stops counting.
CREATE OR REPLACE FUNCTION app.founder_reverse_earning(p_payment text) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT app.is_founder() THEN RAISE insufficient_privilege; END IF;
 UPDATE app.affiliate_earnings SET reversed_at = coalesce(reversed_at, now()) WHERE payment_id = p_payment;
END $$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.coupon_state(app.coupons), app.coupon_check(text,text),
 app.billing_start_coupon(text,text,text,integer,boolean,text,text,integer),
 app.affiliate_money(uuid,boolean), app.affiliate_click(text), app.affiliate_attach(text), app.purchase_settle(text),
 app.partner_link_info(text), app.partner_request(text,text,text,text,text), app.partner_state(text), app.partner_device(text),
 app.partner_view(text,boolean), app.partner_request_payout(text,boolean,integer,jsonb),
 app.founder_coupons(), app.founder_make_coupon(text,text,integer,text[],integer,integer,text), app.founder_end_coupon(text),
 app.founder_affiliates(boolean), app.founder_make_affiliate(text,text,text,integer,text,text,text),
 app.founder_update_affiliate(uuid,integer,text,text,boolean), app.founder_partner_device(uuid,text),
 app.founder_decide_payout(uuid,boolean,text), app.founder_reverse_earning(text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.coupon_check(text,text), app.billing_start_coupon(text,text,text,integer,boolean,text,text,integer),
 app.affiliate_click(text), app.affiliate_attach(text), app.purchase_settle(text),
 app.partner_link_info(text), app.partner_request(text,text,text,text,text), app.partner_state(text),
 app.partner_view(text,boolean), app.partner_request_payout(text,boolean,integer,jsonb),
 app.founder_coupons(), app.founder_make_coupon(text,text,integer,text[],integer,integer,text), app.founder_end_coupon(text),
 app.founder_affiliates(boolean), app.founder_make_affiliate(text,text,text,integer,text,text,text),
 app.founder_update_affiliate(uuid,integer,text,text,boolean), app.founder_partner_device(uuid,text),
 app.founder_decide_payout(uuid,boolean,text), app.founder_reverse_earning(text) TO app_user;
