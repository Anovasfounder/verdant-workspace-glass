-- Founder console (/admin). Only accounts listed in app.founders can read across workspaces,
-- and only through the SECURITY DEFINER functions below: counts, money totals and the support
-- requests people sent us. Never client names, documents or messages.
-- Add a founder with scripts/add-founder.mjs. Written to be safe to run twice.

CREATE TABLE IF NOT EXISTS app.founders (user_id uuid PRIMARY KEY, created timestamptz NOT NULL DEFAULT now());--> statement-breakpoint
ALTER TABLE app.founders ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

-- One row per workspace per day it was opened (India time).
CREATE TABLE IF NOT EXISTS app.activity (
  workspace_id uuid NOT NULL REFERENCES public.workspaces ON DELETE CASCADE,
  day date NOT NULL, seen timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, day)
);--> statement-breakpoint
ALTER TABLE app.activity ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

-- Support requests stay in app.records (bucket 'tickets', audience = the sender). Replies and
-- our status live here, so answering never clashes with the sender's own copy.
CREATE TABLE IF NOT EXISTS app.support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces ON DELETE CASCADE,
  audience text NOT NULL, ticket_id text NOT NULL,
  from_founder boolean NOT NULL, note boolean NOT NULL DEFAULT false,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 4000),
  created timestamptz NOT NULL DEFAULT clock_timestamp()
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS support_messages_ticket ON app.support_messages(workspace_id, audience, ticket_id, created);--> statement-breakpoint
ALTER TABLE app.support_messages ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

CREATE TABLE IF NOT EXISTS app.support_state (
  workspace_id uuid NOT NULL REFERENCES public.workspaces ON DELETE CASCADE,
  audience text NOT NULL, ticket_id text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','waiting','resolved')),
  -- Where a "Feature idea" request stands.
  stage text NOT NULL DEFAULT 'review' CHECK (stage IN ('review','planned','building','shipped')),
  PRIMARY KEY (workspace_id, audience, ticket_id)
);--> statement-breakpoint
ALTER TABLE app.support_state ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.touch_activity() RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 INSERT INTO app.activity (workspace_id, day)
 SELECT app.workspace_id(), (now() AT TIME ZONE 'Asia/Kolkata')::date WHERE app.workspace_id() IS NOT NULL
 ON CONFLICT (workspace_id, day) DO UPDATE SET seen = now()
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.is_founder() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS (SELECT 1 FROM app.founders f WHERE f.user_id = app.user_id())
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.founder_overview() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE today date := (now() AT TIME ZONE 'Asia/Kolkata')::date; result jsonb;
BEGIN
 IF NOT app.is_founder() THEN RAISE insufficient_privilege; END IF;
 WITH docs AS (
   SELECT workspace_id, created FROM app.records
   WHERE bucket = 'docs' AND payload->>'kind' = 'invoice' AND payload->>'stage' NOT IN ('draft','void')
 ), pays AS (
   SELECT workspace_id, created,
     CASE WHEN jsonb_typeof(payload->'amount') = 'number' THEN (payload->>'amount')::numeric ELSE 0 END AS amount
   FROM app.records WHERE bucket = 'payments'
 ), open_tickets AS (
   SELECT r.workspace_id FROM app.records r
   LEFT JOIN app.support_state s ON s.workspace_id = r.workspace_id AND s.audience = r.audience AND s.ticket_id = r.id
   WHERE r.bucket = 'tickets' AND r.payload->>'status' <> 'closed' AND coalesce(s.status, 'open') <> 'resolved'
 ), list AS (
   SELECT w.id, w.created_at, jsonb_build_object(
     'id', w.id,
     'studio', coalesce(nullif(w.brand_name, ''), nullif(w.studio, ''), o.name, 'Unnamed'),
     'owner', coalesce(o.name, ''), 'email', coalesce(o.email, ''),
     'seats', (SELECT count(*) FROM public.members m WHERE m.workspace_id = w.id AND m.status = 'active'),
     'joined', w.created_at,
     'lastActive', (SELECT max(a.seen) FROM app.activity a WHERE a.workspace_id = w.id),
     'activeDays', (SELECT count(*) FROM app.activity a WHERE a.workspace_id = w.id AND a.day > today - 30),
     'clients', (SELECT count(*) FROM public.clients c WHERE c.workspace_id = w.id),
     'projects', (SELECT count(*) FROM public.projects p WHERE p.workspace_id = w.id),
     'invoices', (SELECT count(*) FROM docs d WHERE d.workspace_id = w.id AND d.created > now() - interval '30 days'),
     'invoicesAll', (SELECT count(*) FROM docs d WHERE d.workspace_id = w.id),
     'paymentsAll', (SELECT count(*) FROM pays y WHERE y.workspace_id = w.id),
     'gmv', (SELECT coalesce(sum(y.amount), 0) FROM pays y WHERE y.workspace_id = w.id AND y.created > now() - interval '30 days'),
     'portalDevices', (SELECT count(*) FROM public.client_devices v WHERE v.workspace_id = w.id AND v.status = 'approved' AND v.last_seen_at > now() - interval '30 days'),
     'tickets', (SELECT count(*) FROM open_tickets t WHERE t.workspace_id = w.id)
   ) AS row
   FROM public.workspaces w
   LEFT JOIN public.members o ON o.workspace_id = w.id AND o.id = 'owner'
 ), weeks AS (
   SELECT start, start + 7 AS stop FROM (SELECT date_trunc('week', today)::date - 7 * g AS start FROM generate_series(0, 11) g) x
 )
 SELECT jsonb_build_object(
   'measuredSince', (SELECT min(day) FROM app.activity),
   'workspaces', (SELECT coalesce(jsonb_agg(row ORDER BY created_at DESC), '[]') FROM list),
   'weeks', (SELECT jsonb_agg(jsonb_build_object(
       'start', k.start,
       'signups', (SELECT count(*) FROM public.workspaces w WHERE (w.created_at AT TIME ZONE 'Asia/Kolkata')::date >= k.start AND (w.created_at AT TIME ZONE 'Asia/Kolkata')::date < k.stop),
       'paid', (SELECT count(*) FROM pays y WHERE (y.created AT TIME ZONE 'Asia/Kolkata')::date >= k.start AND (y.created AT TIME ZONE 'Asia/Kolkata')::date < k.stop),
       'value', (SELECT coalesce(sum(y.amount), 0) FROM pays y WHERE (y.created AT TIME ZONE 'Asia/Kolkata')::date >= k.start AND (y.created AT TIME ZONE 'Asia/Kolkata')::date < k.stop)
     ) ORDER BY k.start) FROM weeks k),
   'recent', (SELECT coalesce(jsonb_agg(e ORDER BY e.at DESC), '[]') FROM (
       SELECT * FROM (
         SELECT 'signup' AS kind, l.row->>'studio' AS studio, NULL::numeric AS amount, l.created_at AS at FROM list l
         UNION ALL SELECT 'payment', l.row->>'studio', y.amount, y.created FROM pays y JOIN list l ON l.id = y.workspace_id
         UNION ALL SELECT 'ticket', l.row->>'studio', NULL, r.created FROM app.records r JOIN list l ON l.id = r.workspace_id WHERE r.bucket = 'tickets'
       ) u ORDER BY at DESC LIMIT 12
     ) e),
   'waitlist', jsonb_build_object(
     'total', (SELECT count(*) FROM public.waitlist),
     'week', (SELECT count(*) FROM public.waitlist WHERE created_at > now() - interval '7 days'))
 ) INTO result;
 RETURN result;
END $$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.founder_tickets() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT app.is_founder() THEN RAISE insufficient_privilege; END IF;
 RETURN (
   SELECT coalesce(jsonb_agg(jsonb_build_object(
     'workspace', r.workspace_id, 'audience', r.audience, 'id', r.id,
     'studio', coalesce(nullif(w.brand_name, ''), nullif(w.studio, ''), o.name, 'Unnamed'),
     'person', coalesce(m.name, o.name, ''), 'email', coalesce(m.email, o.email, ''),
     'topic', r.payload->>'topic', 'text', r.payload->>'text', 'created', r.created,
     'status', CASE WHEN r.payload->>'status' = 'closed' THEN 'resolved' ELSE coalesce(s.status, 'open') END,
     'stage', coalesce(s.stage, 'review'),
     'messages', (SELECT coalesce(jsonb_agg(jsonb_build_object('founder', x.from_founder, 'note', x.note, 'body', x.body, 'at', x.created) ORDER BY x.created), '[]')
        FROM app.support_messages x WHERE x.workspace_id = r.workspace_id AND x.audience = r.audience AND x.ticket_id = r.id)
   ) ORDER BY r.created DESC), '[]')
   FROM app.records r
   JOIN public.workspaces w ON w.id = r.workspace_id
   LEFT JOIN public.members o ON o.workspace_id = w.id AND o.id = 'owner'
   LEFT JOIN public.members m ON m.workspace_id = w.id AND m.user_id::text = r.audience
   LEFT JOIN app.support_state s ON s.workspace_id = r.workspace_id AND s.audience = r.audience AND s.ticket_id = r.id
   WHERE r.bucket = 'tickets'
 );
END $$;--> statement-breakpoint

-- p_body writes a reply or an internal note; p_status / p_stage move the request.
CREATE OR REPLACE FUNCTION app.founder_ticket(p_ws uuid, p_audience text, p_ticket text, p_body text, p_note boolean, p_status text, p_stage text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT app.is_founder() THEN RAISE insufficient_privilege; END IF;
 IF NOT EXISTS (SELECT 1 FROM app.records WHERE workspace_id = p_ws AND audience = p_audience AND bucket = 'tickets' AND id = p_ticket) THEN
   RAISE EXCEPTION 'no_ticket';
 END IF;
 IF p_body IS NOT NULL THEN
   INSERT INTO app.support_messages (workspace_id, audience, ticket_id, from_founder, note, body)
   VALUES (p_ws, p_audience, p_ticket, true, coalesce(p_note, false), p_body);
   IF NOT coalesce(p_note, false) THEN p_status := coalesce(p_status, 'waiting'); END IF;
 END IF;
 INSERT INTO app.support_state AS s (workspace_id, audience, ticket_id, status, stage)
 VALUES (p_ws, p_audience, p_ticket, coalesce(p_status, 'open'), coalesce(p_stage, 'review'))
 ON CONFLICT (workspace_id, audience, ticket_id)
 DO UPDATE SET status = coalesce(p_status, s.status), stage = coalesce(p_stage, s.stage);
END $$;--> statement-breakpoint

-- The sender's side: our replies and status for their own requests (never our notes).
CREATE OR REPLACE FUNCTION app.my_support() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_object_agg(r.id, jsonb_build_object(
   'status', coalesce(s.status, 'open'),
   'messages', (SELECT coalesce(jsonb_agg(jsonb_build_object('founder', x.from_founder, 'body', x.body, 'at', x.created) ORDER BY x.created), '[]')
      FROM app.support_messages x WHERE x.workspace_id = r.workspace_id AND x.audience = r.audience AND x.ticket_id = r.id AND NOT x.note)
 )), '{}')
 FROM app.records r
 LEFT JOIN app.support_state s ON s.workspace_id = r.workspace_id AND s.audience = r.audience AND s.ticket_id = r.id
 WHERE r.bucket = 'tickets' AND r.workspace_id = app.workspace_id() AND r.audience = app.user_id()::text
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.my_support_reply(p_ticket text, p_body text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE ws uuid := app.workspace_id(); me text := app.user_id()::text;
BEGIN
 IF NOT EXISTS (SELECT 1 FROM app.records WHERE workspace_id = ws AND audience = me AND bucket = 'tickets' AND id = p_ticket) THEN
   RAISE insufficient_privilege;
 END IF;
 IF (SELECT count(*) FROM app.support_messages WHERE workspace_id = ws AND audience = me AND NOT from_founder AND created > now() - interval '1 hour') >= 20 THEN
   RAISE EXCEPTION 'too_many';
 END IF;
 INSERT INTO app.support_messages (workspace_id, audience, ticket_id, from_founder, body) VALUES (ws, me, p_ticket, false, p_body);
 INSERT INTO app.support_state (workspace_id, audience, ticket_id) VALUES (ws, me, p_ticket)
 ON CONFLICT (workspace_id, audience, ticket_id) DO UPDATE SET status = 'open';
END $$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.touch_activity(), app.is_founder(), app.founder_overview(), app.founder_tickets(),
  app.founder_ticket(uuid, text, text, text, boolean, text, text), app.my_support(), app.my_support_reply(text, text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.touch_activity(), app.is_founder(), app.founder_overview(), app.founder_tickets(),
  app.founder_ticket(uuid, text, text, text, boolean, text, text), app.my_support(), app.my_support_reply(text, text) TO app_user;
