-- Gift links, safer (see 0034): a gift link never steps a workspace down. A paying Agency studio that
-- opened a Pro gift used to be shown Pro until the gift ended, because app.billing_current picks the
-- newest row. Now a gift for a smaller plan than the one running is refused (gift:better).

-- Plans from smallest to largest (the order and prices in src/data/pricing.ts).
CREATE OR REPLACE FUNCTION app.plan_rank(p text) RETURNS integer
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT coalesce(array_position(ARRAY['starter','pro','pro-plus','studio','agency','scale'], p), 0)
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.plan_rank(text) FROM PUBLIC;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.claim_gift(p_hash text, p_test boolean) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE cur app.billing; g app.gift_links; me uuid := app.user_id(); ws uuid; start timestamptz; gid text; ends timestamptz;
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
 -- Never step a workspace down: a gift for a smaller plan than the one it has now would replace it
 -- (app.billing_current shows the newest row) until the gift ends.
 cur := app.billing_current(ws, p_test);
 IF cur.plan IS NOT NULL AND cur.plan <> g.plan AND app.plan_rank(cur.plan) > app.plan_rank(g.plan) THEN
  RAISE EXCEPTION 'gift:better';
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
