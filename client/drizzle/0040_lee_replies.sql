-- Lee reads client replies (stage 4, src/data/lee-replies.ts, src/server/lee-inbound.ts). Lee's emails to
-- clients reply to lee+<outbox id>@<LEE_REPLY_DOMAIN>; Resend receives the reply and calls
-- /api/resend/inbound, which forwards it to the owner and stores only what Lee understood from it:
-- a verdict (paid / will pay on a date / yes / question / reschedule / no / other), a date and a
-- one-line summary. The reply itself is never stored.

CREATE TABLE app.lee_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces ON DELETE CASCADE,
  outbox_id uuid REFERENCES app.lee_outbox ON DELETE SET NULL,
  kind text NOT NULL CHECK (kind IN ('reminder', 'enquiry', 'paper', 'meeting', 'review')),
  ref text NOT NULL CHECK (length(ref) BETWEEN 1 AND 200),
  client text CHECK (length(client) <= 200),
  verdict text NOT NULL CHECK (verdict IN ('paid', 'will_pay', 'yes', 'question', 'reschedule', 'no', 'other', 'auto')),
  until date,
  summary text NOT NULL CHECK (length(summary) BETWEEN 1 AND 300),
  provider_id text UNIQUE CHECK (length(provider_id) <= 200),
  created timestamptz NOT NULL DEFAULT clock_timestamp()
);--> statement-breakpoint
CREATE INDEX lee_replies_ws ON app.lee_replies (workspace_id, created);--> statement-breakpoint
ALTER TABLE app.lee_replies ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
REVOKE ALL ON app.lee_replies FROM PUBLIC;--> statement-breakpoint

-- Where a reply belongs: the email Lee sent (by its id, which only that email's reply address carries).
CREATE FUNCTION app.lee_inbound_target(p_outbox uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('workspace', o.workspace_id, 'kind', o.kind, 'ref', o.ref, 'client', o.client, 'to', o.to_email,
    'subject', o.subject, 'studio', coalesce(nullif(w.brand_name, ''), nullif(w.studio, ''), ''),
    'ownerEmail', (SELECT m.email FROM public.members m WHERE m.workspace_id = o.workspace_id AND m.user_id = w.owner_user_id LIMIT 1))
  FROM app.lee_outbox o JOIN public.workspaces w ON w.id = o.workspace_id
  WHERE o.id = p_outbox AND o.kind <> 'summary' AND o.status = 'sent' AND o.created > now() - interval '90 days'
$$;--> statement-breakpoint

-- What Lee understood from one reply. Once per received email; 300 a day per workspace.
CREATE FUNCTION app.lee_inbound_save(p_outbox uuid, p_provider text, p_verdict text, p_until date, p_summary text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE o record;
BEGIN
  SELECT * INTO o FROM app.lee_outbox WHERE id = p_outbox AND kind <> 'summary' AND status = 'sent';
  IF NOT FOUND THEN RETURN false; END IF;
  IF (SELECT count(*) FROM app.lee_replies WHERE workspace_id = o.workspace_id AND created > now() - interval '1 day') >= 300 THEN RETURN false; END IF;
  INSERT INTO app.lee_replies (workspace_id, outbox_id, kind, ref, client, verdict, until, summary, provider_id)
  VALUES (o.workspace_id, o.id, o.kind, o.ref, o.client, p_verdict,
          CASE WHEN p_until BETWEEN current_date - 7 AND current_date + 120 THEN p_until END, left(p_summary, 300), p_provider)
  ON CONFLICT (provider_id) DO NOTHING;
  RETURN FOUND;
END $$;--> statement-breakpoint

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
    'replies', coalesce((SELECT jsonb_agg(jsonb_build_object('kind', kind, 'ref', ref, 'verdict', verdict, 'until', until,
        'summary', summary, 'client', client, 'at', created))
      FROM app.lee_replies WHERE workspace_id = p_ws AND created > now() - interval '60 days'), '[]'),
    'outbox', coalesce((SELECT jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'ref', ref, 'step', step, 'to', to_email,
        'status', status, 'created', created, 'subject', subject))
      FROM app.lee_outbox WHERE workspace_id = p_ws AND created > now() - interval '60 days'), '[]')
  )
$$;--> statement-breakpoint

-- The owner's list of Lee's emails now says what the client answered.
CREATE OR REPLACE FUNCTION app.lee_outbox() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT coalesce(app.has_role('owner', 'admin'), false) THEN RETURN '[]'::jsonb; END IF;
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'ref', ref, 'step', step, 'to', to_email,
      'client', client, 'subject', subject, 'status', status, 'sendAfter', send_after, 'created', created, 'done', done, 'error', error,
      'reply', (SELECT jsonb_build_object('verdict', r.verdict, 'summary', r.summary, 'at', r.created) FROM app.lee_replies r
                WHERE r.outbox_id = o.id ORDER BY r.created DESC LIMIT 1))
      ORDER BY created DESC)
    FROM (SELECT * FROM app.lee_outbox WHERE workspace_id = app.workspace_id() AND created > now() - interval '30 days'
          ORDER BY created DESC LIMIT 100) o), '[]');
END $$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.lee_inbound_target(uuid), app.lee_inbound_save(uuid, text, text, date, text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.lee_inbound_target(uuid), app.lee_inbound_save(uuid, text, text, date, text) TO app_user;
