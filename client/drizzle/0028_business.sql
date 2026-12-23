-- Settings → Business: the studio's own services and whether it charges GST (bucket 'business',
-- one record). Everyone in the workspace reads it, because forms and documents follow it; only the
-- owner and admins change it. The public page shows this list once it has been saved.
CREATE OR REPLACE FUNCTION app.record_scope(b text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT CASE
 WHEN b IN ('profile','tickets','connections','automations') THEN m.user_id::text
 WHEN b = 'business' THEN 'shared'
 WHEN m.role='owner' OR (CASE b WHEN 'meetings' THEN 'clients' WHEN 'payments' THEN 'money' WHEN 'methods' THEN 'money'
   WHEN 'docs' THEN 'documents' WHEN 'counters' THEN 'documents' WHEN 'reviews' THEN 'marketing' ELSE b END)=ANY(m.sections)
 THEN 'shared' END
 FROM public.members m WHERE m.user_id=app.user_id() AND m.status='active'
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION app.read_records() RETURNS SETOF app.records
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT r.* FROM app.records r WHERE workspace_id=app.workspace_id()
 AND (bucket,audience) IN (
   SELECT b,app.record_scope(b) FROM unnest(ARRAY['leads','docs','payments','counters','meetings','profile','tickets','connections','automations','methods','marketing','reviews','business']) AS b
 ) ORDER BY created DESC,id
$$;--> statement-breakpoint
CREATE FUNCTION app.guard_business() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.bucket = 'business' AND NOT coalesce(app.has_role('owner', 'admin'), false) THEN RAISE insufficient_privilege; END IF;
 RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER guard_business BEFORE INSERT OR UPDATE ON app.records FOR EACH ROW EXECUTE FUNCTION app.guard_business();--> statement-breakpoint
CREATE OR REPLACE FUNCTION app.public_page(p_slug text, p_count boolean) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE ws uuid; m jsonb; result jsonb;
BEGIN
 SELECT workspace_id INTO ws FROM app.pages WHERE slug = lower(p_slug);
 IF ws IS NULL THEN RETURN NULL; END IF;
 m := app.marketing_of(ws);
 IF m IS NULL OR NOT coalesce((m #>> '{page,published}')::boolean, false) THEN RETURN NULL; END IF;
 IF p_count THEN
   INSERT INTO app.page_views(workspace_id, day, views) VALUES (ws, current_date, 1)
   ON CONFLICT (workspace_id, day) DO UPDATE SET views = app.page_views.views + 1;
 END IF;
 SELECT jsonb_build_object(
   'studio', w.studio, 'logo', w.brand_logo,
   'tagline', coalesce(m #>> '{page,tagline}', ''), 'city', coalesce(m #>> '{page,city}', ''),
   'services', coalesce((SELECT b.payload -> 'services' FROM app.records b WHERE b.workspace_id = ws AND b.audience = 'shared'
       AND b.bucket = 'business' AND b.id = 'single'), m #> '{page,services}', '[]'),
   'available', coalesce((m ->> 'available')::boolean, true),
   'referral', CASE WHEN coalesce((m #>> '{referral,on}')::boolean, false) THEN (m #>> '{referral,reward}')::int END,
   'reviews', coalesce((SELECT jsonb_agg(jsonb_build_object('name', r.payload->>'name', 'company', r.payload->>'company',
       'rating', (r.payload->>'rating')::int, 'quote', r.payload->>'quote') ORDER BY r.payload->>'at' DESC)
     FROM app.records r WHERE r.workspace_id = ws AND r.audience = 'shared' AND r.bucket = 'reviews'
       AND NOT (coalesce(m->'hidden', '[]') ? r.id)), '[]'))
 INTO result FROM public.workspaces w WHERE w.id = ws;
 RETURN result;
END $$;
