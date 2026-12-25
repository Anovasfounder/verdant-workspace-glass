-- Founders (app.founders) test Lee without using up the monthly answers of the workspace they are
-- signed in to. Only a signed-in founder: a client device asking in the portal still counts.
-- The per-minute, per-day and server-wide limits in the app still apply.
CREATE OR REPLACE FUNCTION app.lee_take(device text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE ws uuid := app.lee_workspace(device); pl text; cap integer; n integer;
BEGIN
 IF ws IS NULL THEN RAISE insufficient_privilege; END IF;
 pl := app.workspace_plan(ws);
 SELECT l.lee INTO cap FROM app.plan_limits(pl) l;
 IF device IS NULL AND app.is_founder() THEN
  SELECT u.used INTO n FROM app.lee_use u WHERE u.workspace_id = ws AND u.month = app.lee_month();
  RETURN jsonb_build_object('ok', true, 'used', coalesce(n, 0), 'limit', cap, 'plan', pl, 'founder', true);
 END IF;
 IF pl = 'starter' OR (app.billing_current(ws, app.test_keys())).id IS NOT NULL THEN
  INSERT INTO app.lee_use AS u (workspace_id, month, used) VALUES (ws, app.lee_month(), 1)
  ON CONFLICT (workspace_id, month) DO UPDATE SET used = u.used + 1 WHERE u.used < cap
  RETURNING u.used INTO n;
 END IF;
 RETURN jsonb_build_object('ok', n IS NOT NULL, 'used', coalesce(n, cap), 'limit', cap, 'plan', pl);
END $$;--> statement-breakpoint

-- Nothing was taken for a founder, so nothing is given back.
CREATE OR REPLACE FUNCTION app.lee_return(device text DEFAULT NULL) RETURNS void
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path='' AS $$
 UPDATE app.lee_use SET used = used - 1
 WHERE workspace_id = app.lee_workspace(device) AND month = app.lee_month() AND used > 0
   AND NOT (device IS NULL AND app.is_founder())
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.lee_take(text), app.lee_return(text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.lee_take(text), app.lee_return(text) TO app_user;
