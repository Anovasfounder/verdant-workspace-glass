-- Lee on autopilot (stage 2, src/data/lee-autopilot.ts): payment reminders emailed to clients and a
-- morning summary emailed to the owner. Every email goes through app.lee_outbox: queued (reminders
-- wait 10 minutes so the owner can stop them), then sent / failed / skipped / stopped. The same
-- reminder step for the same invoice can only ever be queued once, and at most 10 a day per workspace.

CREATE TABLE app.lee_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('reminder', 'summary')),
  ref text NOT NULL CHECK (length(ref) BETWEEN 1 AND 200),
  step smallint NOT NULL CHECK (step BETWEEN 0 AND 3),
  to_email text NOT NULL CHECK (length(to_email) BETWEEN 3 AND 254),
  client text CHECK (length(client) <= 200),
  subject text NOT NULL CHECK (length(subject) BETWEEN 1 AND 200),
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 8000),
  send_after timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sending', 'sent', 'failed', 'skipped', 'stopped')),
  provider_id text CHECK (length(provider_id) <= 200),
  error text CHECK (length(error) <= 300),
  created timestamptz NOT NULL DEFAULT clock_timestamp(),
  done timestamptz,
  UNIQUE (workspace_id, kind, ref, step)
);--> statement-breakpoint
CREATE INDEX lee_outbox_due ON app.lee_outbox (workspace_id, status, send_after);--> statement-breakpoint
ALTER TABLE app.lee_outbox ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
REVOKE ALL ON app.lee_outbox FROM PUBLIC;--> statement-breakpoint

-- The brain now also reads the autopilot settings, who to email and what was already emailed.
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
    'meetings', coalesce((SELECT jsonb_agg(jsonb_build_object('id', payload->>'id',
        'client', coalesce(nullif(payload->>'company', ''), payload->>'clientName', ''), 'title', coalesce(payload->>'title', ''),
        'start', payload->>'start', 'status', payload->>'status'))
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

-- Every workspace with work in it; what to do (Today list, autopilot) is decided from its settings.
CREATE OR REPLACE FUNCTION app.brain_queue(p_token uuid, p_limit integer) RETURNS TABLE (workspace_id uuid, user_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM app.brain_check(p_token);
  RETURN QUERY
    SELECT w.id, w.owner_user_id FROM public.workspaces w
    LEFT JOIN app.lee_brain b ON b.workspace_id = w.id
    WHERE EXISTS (SELECT FROM app.records r WHERE r.workspace_id = w.id AND r.bucket IN ('docs', 'leads', 'meetings'))
       OR EXISTS (SELECT FROM public.projects p WHERE p.workspace_id = w.id)
    ORDER BY b.scanned NULLS FIRST
    LIMIT least(greatest(p_limit, 1), 500);
END $$;--> statement-breakpoint

CREATE FUNCTION app.brain_outbox_add(p_token uuid, p_ws uuid, p_mails jsonb) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE m jsonb; n integer := 0; v_today integer;
BEGIN
  PERFORM app.brain_check(p_token);
  IF jsonb_typeof(p_mails) <> 'array' OR jsonb_array_length(p_mails) > 20 THEN RAISE EXCEPTION 'lee_outbox:mails'; END IF;
  FOR m IN SELECT * FROM jsonb_array_elements(p_mails) LOOP
    IF m->>'kind' = 'reminder' THEN
      SELECT count(*) INTO v_today FROM app.lee_outbox
       WHERE workspace_id = p_ws AND kind = 'reminder' AND (created AT TIME ZONE 'Asia/Kolkata')::date = (now() AT TIME ZONE 'Asia/Kolkata')::date;
      CONTINUE WHEN v_today >= 10;
    END IF;
    INSERT INTO app.lee_outbox (workspace_id, kind, ref, step, to_email, client, subject, body, send_after)
    VALUES (p_ws, m->>'kind', m->>'ref', (m->>'step')::smallint, m->>'to', m->>'client', m->>'subject', m->>'text',
            greatest((m->>'sendAfter')::timestamptz, now()))
    ON CONFLICT (workspace_id, kind, ref, step) DO NOTHING;
    IF FOUND THEN n := n + 1; END IF;
  END LOOP;
  RETURN n;
END $$;--> statement-breakpoint

-- Hands the run what's due for one workspace (each row once: it moves to 'sending').
CREATE FUNCTION app.brain_outbox_take(p_token uuid, p_ws uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v jsonb;
BEGIN
  PERFORM app.brain_check(p_token);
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

CREATE FUNCTION app.brain_outbox_done(p_token uuid, p_id uuid, p_status text, p_provider text, p_error text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM app.brain_check(p_token);
  IF p_status NOT IN ('sent', 'failed', 'skipped') THEN RAISE EXCEPTION 'lee_outbox:status'; END IF;
  UPDATE app.lee_outbox SET status = p_status, provider_id = left(p_provider, 200), error = left(p_error, 300), done = clock_timestamp()
   WHERE id = p_id AND status = 'sending';
  RETURN FOUND;
END $$;--> statement-breakpoint

-- The owner and admins see the last 30 days of Lee's emails and can stop one that's waiting.
CREATE FUNCTION app.lee_outbox() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT coalesce(app.has_role('owner', 'admin'), false) THEN RETURN '[]'::jsonb; END IF;
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'ref', ref, 'step', step, 'to', to_email,
      'client', client, 'subject', subject, 'status', status, 'sendAfter', send_after, 'created', created, 'done', done, 'error', error)
      ORDER BY created DESC)
    FROM (SELECT * FROM app.lee_outbox WHERE workspace_id = app.workspace_id() AND created > now() - interval '30 days'
          ORDER BY created DESC LIMIT 100) o), '[]');
END $$;--> statement-breakpoint

CREATE FUNCTION app.lee_outbox_stop(p_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT coalesce(app.has_role('owner', 'admin'), false) THEN RAISE EXCEPTION 'lee_outbox:role' USING ERRCODE = 'insufficient_privilege'; END IF;
  UPDATE app.lee_outbox SET status = 'stopped', done = clock_timestamp()
   WHERE id = p_id AND workspace_id = app.workspace_id() AND status = 'queued';
  RETURN FOUND;
END $$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.brain_outbox_add(uuid, uuid, jsonb), app.brain_outbox_take(uuid, uuid),
  app.brain_outbox_done(uuid, uuid, text, text, text), app.lee_outbox(), app.lee_outbox_stop(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.brain_outbox_add(uuid, uuid, jsonb), app.brain_outbox_take(uuid, uuid),
  app.brain_outbox_done(uuid, uuid, text, text, text), app.lee_outbox(), app.lee_outbox_stop(uuid) TO app_user;
