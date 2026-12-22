-- Founder console, part two: Quicklee's own plan revenue (app.billing, 0023) and system health.
-- Founders only, through SECURITY DEFINER functions, like 0022. Still counts and money totals:
-- studio names, plans and amounts paid to Quicklee; never client names, documents or messages.
-- Safe to run twice.

-- Every plan purchase and payment for live or test keys. `current` marks the plan in force.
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
   WHERE b.test = p_test),
  'payments', (SELECT coalesce(jsonb_agg(x ORDER BY x.at DESC), '[]'::jsonb) FROM (
   SELECT p.id, p.amount, p.paid_at AS at, p.receipt, b.id AS purchase, b.plan, b.cycle,
     coalesce(nullif(w.brand_name, ''), nullif(w.studio, ''), o.name, CASE WHEN b.workspace_id IS NULL THEN 'Deleted workspace' ELSE 'Unnamed' END) AS studio
   FROM app.billing_payments p
   JOIN app.billing b ON b.id = p.billing_id
   LEFT JOIN public.workspaces w ON w.id = b.workspace_id
   LEFT JOIN public.members o ON o.workspace_id = b.workspace_id AND o.id = 'owner'
   WHERE b.test = p_test
   ORDER BY p.paid_at DESC LIMIT 500) x)
 );
END $$;--> statement-breakpoint

-- What the database can say about itself: size, row counts, storage, Lee's use today, connections.
CREATE OR REPLACE FUNCTION app.founder_system() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE lee app.rate_limits;
BEGIN
 IF NOT app.is_founder() THEN RAISE insufficient_privilege; END IF;
 SELECT * INTO lee FROM app.rate_limits WHERE key = 'lee:all:day';
 RETURN jsonb_build_object(
  'dbBytes', pg_catalog.pg_database_size(pg_catalog.current_database()),
  'rows', jsonb_build_object(
    'workspaces', (SELECT count(*) FROM public.workspaces),
    'members', (SELECT count(*) FROM public.members WHERE status = 'active'),
    'clients', (SELECT count(*) FROM public.clients),
    'projects', (SELECT count(*) FROM public.projects),
    'messages', (SELECT count(*) FROM public.messages),
    'records', (SELECT count(*) FROM app.records),
    'files', (SELECT count(*) FROM app.project_files),
    'waitlist', (SELECT count(*) FROM public.waitlist)),
  'storage', jsonb_build_object(
    'files', coalesce((SELECT sum(size) FROM app.project_files), 0),
    'attachments', coalesce((SELECT sum(CASE WHEN attachment->>'size' ~ '^[0-9]{1,12}$' THEN (attachment->>'size')::bigint ELSE 0 END)
       FROM app.message_details WHERE attachment IS NOT NULL), 0),
    'trash', (SELECT count(*) FROM app.storage_trash)),
  'lee', jsonb_build_object(
    'today', CASE WHEN lee.key IS NOT NULL AND lee.started > now() - interval '1 day' THEN lee.hits ELSE 0 END,
    'since', CASE WHEN lee.key IS NOT NULL AND lee.started > now() - interval '1 day' THEN lee.started END,
    'people', (SELECT count(*) FROM app.rate_limits r WHERE r.key LIKE 'lee:%:day' AND r.key <> 'lee:all:day'
       AND r.started > now() - interval '1 day' AND r.hits > 0),
    -- People who used up their 150 a day.
    'limited', (SELECT count(*) FROM app.rate_limits r WHERE r.key LIKE 'lee:%:day' AND r.key <> 'lee:all:day'
       AND r.started > now() - interval '1 day' AND r.hits >= 150)),
  'connections', jsonb_build_object(
    'google', (SELECT count(*) FROM app.oauth_tokens WHERE provider = 'google'),
    'zoom', (SELECT count(*) FROM app.oauth_tokens WHERE provider = 'zoom')),
  'portal', jsonb_build_object(
    'links', (SELECT count(*) FROM public.client_links WHERE revoked_at IS NULL),
    'approved', (SELECT count(*) FROM public.client_devices WHERE status = 'approved'),
    'pending', (SELECT count(*) FROM public.client_devices WHERE status = 'pending' AND created_at > now() - interval '15 minutes')),
  'pages', (SELECT count(*) FROM app.pages),
  'founders', (SELECT count(*) FROM app.founders)
 );
END $$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.founder_billing(boolean), app.founder_system() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.founder_billing(boolean), app.founder_system() TO app_user;
