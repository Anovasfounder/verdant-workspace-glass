-- A plan is access for a set time. Once a workspace has paid, running out of time closes it until
-- the next payment (src/server/plan-access.ts). A workspace that never paid stays on Starter.
CREATE OR REPLACE FUNCTION app.plan_status(p_test boolean) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE ws uuid := app.workspace_id(); c app.billing; live boolean;
BEGIN
 IF ws IS NULL THEN RETURN NULL; END IF;
 c := app.billing_current(ws, p_test);
 live := c.id IS NOT NULL;
 IF NOT live THEN
  SELECT * INTO c FROM app.billing b WHERE b.workspace_id = ws AND b.test = p_test AND b.ends IS NOT NULL ORDER BY b.ends DESC LIMIT 1;
  IF c.id IS NULL THEN RETURN NULL; END IF;
 END IF;
 RETURN jsonb_build_object('plan', c.plan, 'cycle', c.cycle, 'ends', c.ends, 'ended', NOT live, 'owner', app.has_role('owner'),
  'renews', c.id LIKE 'sub\_%' AND c.cancelled_at IS NULL AND c.status IN ('active','pending'));
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.plan_status(boolean) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.plan_status(boolean) TO app_user;
