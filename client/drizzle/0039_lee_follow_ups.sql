-- Lee follows up (stage 3, src/data/lee-autopilot.ts): besides payment reminders, Lee can email a new
-- website enquiry back, nudge a proposal or contract with no reply, remind a client of tomorrow's
-- meeting and ask for a review after a project is done. Each has Off / Ask me / Autopilot.
-- "Ask me" queues the email as 'held': it only goes once the owner taps Send.

ALTER TABLE app.lee_outbox DROP CONSTRAINT lee_outbox_kind_check;--> statement-breakpoint
ALTER TABLE app.lee_outbox ADD CONSTRAINT lee_outbox_kind_check CHECK (kind IN ('reminder', 'summary', 'enquiry', 'paper', 'meeting', 'review'));--> statement-breakpoint
ALTER TABLE app.lee_outbox DROP CONSTRAINT lee_outbox_status_check;--> statement-breakpoint
ALTER TABLE app.lee_outbox ADD CONSTRAINT lee_outbox_status_check CHECK (status IN ('held', 'queued', 'sending', 'sent', 'failed', 'skipped', 'stopped'));--> statement-breakpoint

-- One-off tokens for replying to a website enquiry right away, tied to that page's workspace.
CREATE TABLE app.lee_page_run (
  token uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces ON DELETE CASCADE,
  created timestamptz NOT NULL DEFAULT clock_timestamp()
);--> statement-breakpoint
CREATE INDEX lee_page_run_ws ON app.lee_page_run (workspace_id, created);--> statement-breakpoint
ALTER TABLE app.lee_page_run ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
REVOKE ALL ON app.lee_page_run FROM PUBLIC;--> statement-breakpoint

-- Right after an enquiry is saved: a token good for 3 minutes, for that page's workspace only.
CREATE FUNCTION app.brain_page_token(p_slug text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE ws uuid; t uuid;
BEGIN
  SELECT workspace_id INTO ws FROM app.pages WHERE slug = lower(p_slug);
  IF ws IS NULL THEN RETURN NULL; END IF;
  DELETE FROM app.lee_page_run WHERE created < clock_timestamp() - interval '1 day';
  IF (SELECT count(*) FROM app.lee_page_run WHERE workspace_id = ws AND created > clock_timestamp() - interval '1 hour') >= 30 THEN RETURN NULL; END IF;
  INSERT INTO app.lee_page_run (workspace_id) VALUES (ws) RETURNING token INTO t;
  RETURN jsonb_build_object('token', t, 'workspace', ws);
END $$;--> statement-breakpoint

-- The hourly run's token works for every workspace; an enquiry token only for its own, for 3 minutes.
CREATE FUNCTION app.brain_check_for(p_token uuid, p_ws uuid) RETURNS void
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF p_token IS NULL OR NOT (
       EXISTS (SELECT FROM app.lee_brain_run WHERE token = p_token AND started > clock_timestamp() - interval '15 minutes')
    OR EXISTS (SELECT FROM app.lee_page_run WHERE token = p_token AND workspace_id = p_ws AND created > clock_timestamp() - interval '3 minutes'))
  THEN RAISE EXCEPTION 'lee_brain:token' USING ERRCODE = 'insufficient_privilege'; END IF;
END $$;--> statement-breakpoint

-- Facts now also carry meeting clients and links, recently completed projects and who already reviewed.
CREATE OR REPLACE FUNCTION app.brain_facts_for(p_ws uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'docs', coalesce((SELECT jsonb_agg(d.payload) FROM (
      SELECT payload FROM app.records WHERE workspace_id = p_ws AND audience = 'shared' AND bucket = 'docs'
        AND payload->>'stage' IN ('sent', 'viewed') AND payload->>'kind' IN ('invoice', 'proposal', 'contract', 'nda')
      ORDER BY created DESC LIMIT 300) d), '[]'),
    'leads', coalesce((SELECT jsonb_agg(l.payload) FROM (
      SELECT payload FROM app.records WHERE workspace_id = p_ws AND audience = 'shared' AND bucket = 'leads'
        AND payload->>'stage' IN ('new', 'contacted')
      ORDER BY created DESC LIMIT 300) l), '[]'),
    'projects', coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name,
        'client', coalesce(nullif(c.company, ''), c.name), 'status', p.status, 'progress', p.progress, 'due', p.due_date))
      FROM public.projects p JOIN public.clients c ON c.workspace_id = p.workspace_id AND c.id = p.client_id
      WHERE p.workspace_id = p_ws AND p.archived_at IS NULL AND p.due_date IS NOT NULL
        AND p.status NOT IN ('completed', 'on-hold')), '[]'),
    'done', coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'clientId', p.client_id, 'at', p.updated_at))
      FROM public.projects p WHERE p.workspace_id = p_ws AND p.status = 'completed' AND p.updated_at > now() - interval '14 days'), '[]'),
    'reviewed', coalesce((SELECT jsonb_agg(payload->>'clientId') FROM app.records
      WHERE workspace_id = p_ws AND audience = 'shared' AND bucket = 'reviews'), '[]'),
    'meetings', coalesce((SELECT jsonb_agg(jsonb_build_object('id', payload->>'id', 'clientId', payload->>'clientId',
        'client', coalesce(nullif(payload->>'company', ''), payload->>'clientName', ''), 'title', coalesce(payload->>'title', ''),
        'start', payload->>'start', 'status', payload->>'status', 'link', payload->>'link', 'mode', payload->>'mode'))
      FROM app.records WHERE workspace_id = p_ws AND audience = 'shared' AND bucket = 'meetings'
        AND payload->>'status' = 'scheduled'
        AND payload->>'start' BETWEEN to_char(now() - interval '1 day', 'YYYY-MM-DD') AND to_char(now() + interval '2 days', 'YYYY-MM-DD')), '[]'),
    'auto', (SELECT payload->'leeAuto' FROM app.records WHERE workspace_id = p_ws AND audience = 'shared' AND bucket = 'business' AND id = 'single'),
    'off', (SELECT payload->'leeOff' FROM app.records WHERE workspace_id = p_ws AND audience = 'shared' AND bucket = 'business' AND id = 'single'),
    'studio', (SELECT coalesce(nullif(brand_name, ''), nullif(studio, ''), '') FROM public.workspaces WHERE id = p_ws),
    'ownerEmail', (SELECT m.email FROM public.members m JOIN public.workspaces w ON w.id = m.workspace_id
                   WHERE m.workspace_id = p_ws AND m.user_id = w.owner_user_id LIMIT 1),
    'clients', coalesce((SELECT jsonb_agg(jsonb_build_object('id', id, 'name', name, 'company', company, 'email', email))
      FROM (SELECT id, name, company, email FROM public.clients WHERE workspace_id = p_ws AND email <> '' LIMIT 500) c), '[]'),
    'outbox', coalesce((SELECT jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'ref', ref, 'step', step, 'to', to_email,
        'status', status, 'created', created, 'subject', subject))
      FROM app.lee_outbox WHERE workspace_id = p_ws AND created > now() - interval '60 days'), '[]')
  )
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.brain_facts(p_token uuid, p_ws uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM app.brain_check_for(p_token, p_ws);
  RETURN app.brain_facts_for(p_ws);
END $$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.brain_outbox_add(p_token uuid, p_ws uuid, p_mails jsonb) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE m jsonb; n integer := 0; v_today integer;
BEGIN
  PERFORM app.brain_check_for(p_token, p_ws);
  IF jsonb_typeof(p_mails) <> 'array' OR jsonb_array_length(p_mails) > 30 THEN RAISE EXCEPTION 'lee_outbox:mails'; END IF;
  FOR m IN SELECT * FROM jsonb_array_elements(p_mails) LOOP
    IF m->>'kind' <> 'summary' THEN
      SELECT count(*) INTO v_today FROM app.lee_outbox
       WHERE workspace_id = p_ws AND kind <> 'summary' AND (created AT TIME ZONE 'Asia/Kolkata')::date = (now() AT TIME ZONE 'Asia/Kolkata')::date;
      CONTINUE WHEN v_today >= 10;
    END IF;
    INSERT INTO app.lee_outbox (workspace_id, kind, ref, step, to_email, client, subject, body, send_after, status)
    VALUES (p_ws, m->>'kind', m->>'ref', (m->>'step')::smallint, m->>'to', m->>'client', m->>'subject', m->>'text',
            greatest((m->>'sendAfter')::timestamptz, now()), CASE WHEN (m->>'hold')::boolean THEN 'held' ELSE 'queued' END)
    ON CONFLICT (workspace_id, kind, ref, step) DO NOTHING;
    IF FOUND THEN n := n + 1; END IF;
  END LOOP;
  RETURN n;
END $$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.brain_outbox_take(p_token uuid, p_ws uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v jsonb;
BEGIN
  PERFORM app.brain_check_for(p_token, p_ws);
  -- Emails waiting for the owner's Send expire after 3 days.
  UPDATE app.lee_outbox SET status = 'skipped', error = 'Not sent: nobody tapped Send within 3 days.', done = clock_timestamp()
   WHERE workspace_id = p_ws AND status = 'held' AND created < now() - interval '3 days';
  WITH due AS (
    SELECT id FROM app.lee_outbox WHERE workspace_id = p_ws AND status = 'queued' AND send_after <= now()
    ORDER BY send_after LIMIT 15 FOR UPDATE SKIP LOCKED
  ), taken AS (
    UPDATE app.lee_outbox o SET status = 'sending' FROM due WHERE o.id = due.id
    RETURNING o.id, o.kind, o.ref, o.step, o.to_email, o.client, o.subject, o.body, o.created
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'ref', ref, 'step', step, 'to', to_email,
    'client', client, 'subject', subject, 'text', body, 'created', created, 'status', 'sending')), '[]') INTO v FROM taken;
  RETURN v;
END $$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.brain_outbox_done(p_token uuid, p_id uuid, p_status text, p_provider text, p_error text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM app.brain_check_for(p_token, (SELECT workspace_id FROM app.lee_outbox WHERE id = p_id));
  -- 'queued' hands a taken email back (it was taken outside the hours it may go).
  IF p_status NOT IN ('sent', 'failed', 'skipped', 'queued') THEN RAISE EXCEPTION 'lee_outbox:status'; END IF;
  UPDATE app.lee_outbox SET status = p_status, provider_id = left(p_provider, 200), error = left(p_error, 300),
         done = CASE WHEN p_status = 'queued' THEN NULL ELSE clock_timestamp() END
   WHERE id = p_id AND status = 'sending';
  RETURN FOUND;
END $$;--> statement-breakpoint

-- A review link made by Lee for the email he's about to send (only its hash is kept, as usual).
CREATE FUNCTION app.brain_review_ask(p_token uuid, p_ws uuid, p_client text, p_hash text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE c record;
BEGIN
  PERFORM app.brain_check_for(p_token, p_ws);
  IF p_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'bad_token'; END IF;
  SELECT name, company INTO c FROM public.clients WHERE workspace_id = p_ws AND id = p_client;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO app.review_asks (token_hash, workspace_id, client_id, name, company) VALUES (p_hash, p_ws, p_client, c.name, c.company);
  RETURN true;
END $$;--> statement-breakpoint

-- The owner (or an admin) sends an email Lee wrote and held for them: it goes with the next run.
CREATE FUNCTION app.lee_outbox_send(p_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT coalesce(app.has_role('owner', 'admin'), false) THEN RAISE EXCEPTION 'lee_outbox:role' USING ERRCODE = 'insufficient_privilege'; END IF;
  UPDATE app.lee_outbox SET status = 'queued', send_after = now()
   WHERE id = p_id AND workspace_id = app.workspace_id() AND status = 'held';
  RETURN FOUND;
END $$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.lee_outbox_stop(p_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT coalesce(app.has_role('owner', 'admin'), false) THEN RAISE EXCEPTION 'lee_outbox:role' USING ERRCODE = 'insufficient_privilege'; END IF;
  UPDATE app.lee_outbox SET status = 'stopped', done = clock_timestamp()
   WHERE id = p_id AND workspace_id = app.workspace_id() AND status IN ('queued', 'held');
  RETURN FOUND;
END $$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.brain_page_token(text), app.brain_check_for(uuid, uuid), app.brain_review_ask(uuid, uuid, text, text), app.lee_outbox_send(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.brain_page_token(text), app.brain_review_ask(uuid, uuid, text, text), app.lee_outbox_send(uuid) TO app_user;
