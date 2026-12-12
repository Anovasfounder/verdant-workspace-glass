-- Marketing that works outside the dashboard: a public studio page (/p/<slug>) with an
-- enquiry form that drops leads into the pipeline, review links (/r/<token>) clients answer,
-- and page views. Visitors never touch tables: only the SECURITY DEFINER functions below.
-- Written to be safe to run twice.

-- 1. One public page link per workspace. The page's words live in the marketing record.
CREATE TABLE IF NOT EXISTS app.pages (
  slug text PRIMARY KEY CHECK (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$'),
  workspace_id uuid NOT NULL UNIQUE REFERENCES public.workspaces ON DELETE CASCADE
);--> statement-breakpoint
ALTER TABLE app.pages ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

CREATE TABLE IF NOT EXISTS app.page_views (
  workspace_id uuid REFERENCES public.workspaces ON DELETE CASCADE,
  day date NOT NULL, views integer NOT NULL DEFAULT 0,
  PRIMARY KEY (workspace_id, day)
);--> statement-breakpoint
ALTER TABLE app.page_views ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

-- 2. Review links. Only the SHA-256 of the token is stored.
CREATE TABLE IF NOT EXISTS app.review_asks (
  token_hash text PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES public.workspaces ON DELETE CASCADE,
  client_id text NOT NULL, name text NOT NULL, company text NOT NULL,
  created timestamptz NOT NULL DEFAULT now(), answered timestamptz
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS review_asks_workspace ON app.review_asks(workspace_id, created);--> statement-breakpoint
ALTER TABLE app.review_asks ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

-- 3. Reviews are records (bucket 'reviews') that only app.submit_review writes; members with
--    Marketing read them. write_records refuses the bucket (the app's zod schema does too).
CREATE OR REPLACE FUNCTION app.record_scope(b text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT CASE
 WHEN b IN ('profile','tickets','connections','automations') THEN m.user_id::text
 WHEN m.role='owner' OR (CASE b WHEN 'meetings' THEN 'clients' WHEN 'payments' THEN 'money' WHEN 'methods' THEN 'money'
   WHEN 'docs' THEN 'documents' WHEN 'counters' THEN 'documents' WHEN 'reviews' THEN 'marketing' ELSE b END)=ANY(m.sections)
 THEN 'shared' END
 FROM public.members m WHERE m.user_id=app.user_id() AND m.status='active'
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION app.read_records() RETURNS SETOF app.records
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT r.* FROM app.records r WHERE workspace_id=app.workspace_id()
 AND (bucket,audience) IN (
   SELECT b,app.record_scope(b) FROM unnest(ARRAY['leads','docs','payments','counters','meetings','profile','tickets','connections','automations','methods','marketing','reviews']) AS b
 ) ORDER BY created DESC,id
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION app.guard_reviews() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.bucket = 'reviews' AND coalesce(current_setting('app.review_writer', true), '') <> 'on' THEN RAISE insufficient_privilege; END IF;
 RETURN NEW;
END $$;--> statement-breakpoint
DROP TRIGGER IF EXISTS guard_reviews ON app.records;--> statement-breakpoint
CREATE TRIGGER guard_reviews BEFORE INSERT OR UPDATE ON app.records FOR EACH ROW EXECUTE FUNCTION app.guard_reviews();--> statement-breakpoint

-- 4. Studio side (signed in, needs Marketing).
CREATE OR REPLACE FUNCTION app.can_market() RETURNS boolean
LANGUAGE sql STABLE SET search_path='' AS $$ SELECT app.record_scope('marketing') = 'shared' $$;--> statement-breakpoint

-- Claims (or changes) the workspace's page link. Returns false when another studio has it.
CREATE OR REPLACE FUNCTION app.claim_page(p_slug text) RETURNS boolean
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE ws uuid := app.workspace_id(); s text := lower(btrim(coalesce(p_slug, '')));
BEGIN
 IF ws IS NULL OR NOT app.can_market() THEN RAISE insufficient_privilege; END IF;
 IF s !~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$' OR s IN ('admin','api','app','demo','login','portal','quicklee','signup','support','www') THEN RAISE EXCEPTION 'bad_slug'; END IF;
 IF EXISTS (SELECT FROM app.pages WHERE slug = s AND workspace_id <> ws) THEN RETURN false; END IF;
 DELETE FROM app.pages WHERE workspace_id = ws AND slug <> s;
 INSERT INTO app.pages(slug, workspace_id) VALUES (s, ws) ON CONFLICT DO NOTHING;
 RETURN true;
END $$;--> statement-breakpoint

-- The page link and the last 7 days of views (oldest first).
CREATE OR REPLACE FUNCTION app.page_stats() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT CASE WHEN app.can_market() THEN jsonb_build_object(
   'slug', (SELECT slug FROM app.pages WHERE workspace_id = app.workspace_id()),
   'views', (SELECT jsonb_agg(coalesce(v.views, 0) ORDER BY d)
     FROM generate_series(current_date - 6, current_date, interval '1 day') AS d
     LEFT JOIN app.page_views v ON v.workspace_id = app.workspace_id() AND v.day = d::date)
 ) END
$$;--> statement-breakpoint

-- A review link for one of the studio's clients. At most 60 an hour per workspace.
CREATE OR REPLACE FUNCTION app.create_review_ask(p_token_hash text, p_client_id text) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE ws uuid := app.workspace_id(); c record;
BEGIN
 IF ws IS NULL OR NOT app.can_market() THEN RAISE insufficient_privilege; END IF;
 IF p_token_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'bad_token'; END IF;
 IF (SELECT count(*) FROM app.review_asks WHERE workspace_id = ws AND created > now() - interval '1 hour') >= 60 THEN RAISE EXCEPTION 'too_many_requests'; END IF;
 SELECT name, company INTO c FROM public.clients WHERE workspace_id = ws AND id = p_client_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'no_client'; END IF;
 INSERT INTO app.review_asks(token_hash, workspace_id, client_id, name, company) VALUES (p_token_hash, ws, p_client_id, c.name, c.company);
END $$;--> statement-breakpoint

-- 5. Visitor side (no account).
CREATE OR REPLACE FUNCTION app.marketing_of(ws uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT payload FROM app.records WHERE workspace_id = ws AND audience = 'shared' AND bucket = 'marketing' AND id = 'single'
$$;--> statement-breakpoint

-- The published page: brand, words, availability, referral offer and the shown reviews. Counts a view.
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
   'services', coalesce(m #> '{page,services}', '[]'),
   'available', coalesce((m ->> 'available')::boolean, true),
   'referral', CASE WHEN coalesce((m #>> '{referral,on}')::boolean, false) THEN (m #>> '{referral,reward}')::int END,
   'reviews', coalesce((SELECT jsonb_agg(jsonb_build_object('name', r.payload->>'name', 'company', r.payload->>'company',
       'rating', (r.payload->>'rating')::int, 'quote', r.payload->>'quote') ORDER BY r.payload->>'at' DESC)
     FROM app.records r WHERE r.workspace_id = ws AND r.audience = 'shared' AND r.bucket = 'reviews'
       AND NOT (coalesce(m->'hidden', '[]') ? r.id)), '[]'))
 INTO result FROM public.workspaces w WHERE w.id = ws;
 RETURN result;
END $$;--> statement-breakpoint

-- An enquiry from the page becomes a new lead. At most 30 an hour per page.
CREATE OR REPLACE FUNCTION app.page_enquiry(p_slug text, p_name text, p_company text, p_contact text, p_need text, p_budget numeric, p_referred_by text)
RETURNS void LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE ws uuid; m jsonb; lid text := 'web-' || gen_random_uuid(); ref boolean := p_referred_by IS NOT NULL;
BEGIN
 SELECT workspace_id INTO ws FROM app.pages WHERE slug = lower(p_slug);
 m := app.marketing_of(ws);
 IF ws IS NULL OR m IS NULL OR NOT coalesce((m #>> '{page,published}')::boolean, false) THEN RAISE EXCEPTION 'no_page'; END IF;
 IF length(btrim(coalesce(p_name, ''))) < 2 OR length(btrim(coalesce(p_contact, ''))) < 5 THEN RAISE EXCEPTION 'invalid'; END IF;
 IF (SELECT count(*) FROM app.records WHERE workspace_id = ws AND bucket = 'leads' AND id LIKE 'web-%' AND created > now() - interval '1 hour') >= 30 THEN
   RAISE EXCEPTION 'too_many_requests';
 END IF;
 INSERT INTO app.records(workspace_id, audience, bucket, id, payload) VALUES (ws, 'shared', 'leads', lid, jsonb_build_object(
   'id', lid, 'name', left(btrim(p_name), 120), 'company', coalesce(nullif(left(btrim(coalesce(p_company, '')), 120), ''), '—'),
   'need', coalesce(nullif(left(btrim(coalesce(p_need, '')), 1000), ''), 'New enquiry'),
   'value', greatest(0, least(coalesce(p_budget, 0), 100000000)),
   'source', CASE WHEN ref THEN 'Referral' ELSE 'Website' END, 'quality', 'warm', 'stage', 'new',
   'next', 'Reply to their enquiry', 'added', 'From your page',
   'note', 'Contact: ' || left(btrim(p_contact), 200) || CASE WHEN ref THEN E'\nReferred by: ' || coalesce(nullif(left(btrim(p_referred_by), 120), ''), 'a past client') ELSE '' END,
   'addedAt', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')));
END $$;--> statement-breakpoint

-- Who a review link is for, and their review if they already wrote one. Links last 60 days.
CREATE OR REPLACE FUNCTION app.review_ask_info(p_token_hash text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('studio', w.studio, 'logo', w.brand_logo, 'name', a.name, 'company', a.company,
   'rating', (r.payload->>'rating')::int, 'quote', r.payload->>'quote')
 FROM app.review_asks a JOIN public.workspaces w ON w.id = a.workspace_id
 LEFT JOIN app.records r ON r.workspace_id = a.workspace_id AND r.audience = 'shared' AND r.bucket = 'reviews' AND r.id = 'rev-' || a.client_id
 WHERE a.token_hash = p_token_hash AND a.created > now() - interval '60 days'
$$;--> statement-breakpoint

-- Saves the client's review (one per client; writing again replaces it).
CREATE OR REPLACE FUNCTION app.submit_review(p_token_hash text, p_rating int, p_quote text) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE a record; rid text; body jsonb;
BEGIN
 SELECT * INTO a FROM app.review_asks WHERE token_hash = p_token_hash AND created > now() - interval '60 days';
 IF NOT FOUND THEN RAISE EXCEPTION 'link_inactive'; END IF;
 IF p_rating NOT BETWEEN 1 AND 5 OR length(btrim(coalesce(p_quote, ''))) NOT BETWEEN 5 AND 600 THEN RAISE EXCEPTION 'invalid'; END IF;
 rid := 'rev-' || a.client_id;
 body := jsonb_build_object('id', rid, 'clientId', a.client_id, 'name', a.name, 'company', a.company,
   'rating', p_rating, 'quote', btrim(p_quote), 'at', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));
 PERFORM set_config('app.review_writer', 'on', true);
 INSERT INTO app.records(workspace_id, audience, bucket, id, payload) VALUES (a.workspace_id, 'shared', 'reviews', rid, body)
 ON CONFLICT (workspace_id, audience, bucket, id) DO UPDATE SET payload = EXCLUDED.payload, revision = gen_random_uuid();
 PERFORM set_config('app.review_writer', '', true);
 UPDATE app.review_asks SET answered = now() WHERE token_hash = p_token_hash;
END $$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.guard_reviews(), app.can_market(), app.claim_page(text), app.page_stats(), app.create_review_ask(text, text),
  app.marketing_of(uuid), app.public_page(text, boolean), app.page_enquiry(text, text, text, text, text, numeric, text),
  app.review_ask_info(text), app.submit_review(text, int, text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.claim_page(text), app.page_stats(), app.create_review_ask(text, text),
  app.public_page(text, boolean), app.page_enquiry(text, text, text, text, text, numeric, text),
  app.review_ask_info(text), app.submit_review(text, int, text) TO app_user;
