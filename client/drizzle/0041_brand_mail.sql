-- Quicklee's own welcome and thank-you emails (src/server/brand-mail.ts): each goes out once.
-- The table only says which were sent; the words are drawn at send time.

CREATE TABLE app.brand_mail (
  user_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('welcome', 'thanks')),
  ref text NOT NULL DEFAULT '' CHECK (length(ref) <= 200),
  created timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (user_id, kind, ref)
);--> statement-breakpoint
ALTER TABLE app.brand_mail ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
REVOKE ALL ON app.brand_mail FROM PUBLIC;--> statement-breakpoint

-- The welcome email, once per account: only the owner of a workspace made in the last 3 days, so
-- accounts from before this was added never get one. Null when there is nothing to send.
CREATE FUNCTION app.welcome_mail() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE w record; m record;
BEGIN
  IF app.user_id() IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO w FROM public.workspaces WHERE owner_user_id = app.user_id() AND created_at > now() - interval '3 days';
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT * INTO m FROM public.members WHERE workspace_id = w.id AND user_id = app.user_id() LIMIT 1;
  IF NOT FOUND OR coalesce(m.email, '') = '' THEN RETURN NULL; END IF;
  INSERT INTO app.brand_mail (user_id, kind) VALUES (app.user_id(), 'welcome') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN NULL; END IF;
  RETURN jsonb_build_object('email', m.email, 'name', m.name);
END $$;--> statement-breakpoint

-- The thank-you for one plan payment, once: only a payment Razorpay confirmed (it is in
-- app.billing_payments, written by billing_apply) in the last 2 days. Gifts never get one.
CREATE FUNCTION app.thanks_mail(p_payment text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE r record; m record;
BEGIN
  SELECT bp.id, bp.amount, bp.receipt, b.user_id, b.workspace_id, b.plan, b.cycle, b.ends, b.test INTO r
  FROM app.billing_payments bp JOIN app.billing b ON b.id = bp.billing_id
  WHERE bp.id = p_payment AND bp.paid_at > now() - interval '2 days' AND b.id NOT LIKE 'grant\_%';
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT * INTO m FROM public.members WHERE workspace_id = r.workspace_id AND user_id = r.user_id LIMIT 1;
  IF NOT FOUND OR coalesce(m.email, '') = '' THEN RETURN NULL; END IF;
  INSERT INTO app.brand_mail (user_id, kind, ref) VALUES (r.user_id, 'thanks', p_payment) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN NULL; END IF;
  RETURN jsonb_build_object('email', m.email, 'name', m.name, 'plan', r.plan, 'cycle', r.cycle, 'amount', r.amount,
    'ends', r.ends, 'receipt', r.receipt, 'test', r.test);
END $$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.welcome_mail(), app.thanks_mail(text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.welcome_mail(), app.thanks_mail(text) TO app_user;
