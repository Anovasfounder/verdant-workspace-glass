-- Lee runs Autopilot from chat: the owner (or an admin) asks Lee to email a client now, or to send or
-- stop an email he has waiting, and it goes at once instead of with the hourly run.

-- A one-off email the owner asked for in chat ("direct"): read like any other when the client replies.
ALTER TABLE app.lee_outbox DROP CONSTRAINT lee_outbox_kind_check;--> statement-breakpoint
ALTER TABLE app.lee_outbox ADD CONSTRAINT lee_outbox_kind_check CHECK (kind IN ('reminder', 'summary', 'enquiry', 'paper', 'meeting', 'review', 'direct'));--> statement-breakpoint
ALTER TABLE app.lee_replies DROP CONSTRAINT lee_replies_kind_check;--> statement-breakpoint
ALTER TABLE app.lee_replies ADD CONSTRAINT lee_replies_kind_check CHECK (kind IN ('reminder', 'enquiry', 'paper', 'meeting', 'review', 'direct'));--> statement-breakpoint

-- Autopilot's 10-a-day cap counts only the emails Lee decides on his own, not ones the owner asked for.
CREATE OR REPLACE FUNCTION app.brain_outbox_add(p_token uuid, p_ws uuid, p_mails jsonb) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE m jsonb; n integer := 0; v_today integer;
BEGIN
  PERFORM app.brain_check_for(p_token, p_ws);
  IF jsonb_typeof(p_mails) <> 'array' OR jsonb_array_length(p_mails) > 30 THEN RAISE EXCEPTION 'lee_outbox:mails'; END IF;
  FOR m IN SELECT * FROM jsonb_array_elements(p_mails) LOOP
    IF m->>'kind' = 'direct' THEN RAISE EXCEPTION 'lee_outbox:kind'; END IF;
    IF m->>'kind' <> 'summary' THEN
      SELECT count(*) INTO v_today FROM app.lee_outbox
       WHERE workspace_id = p_ws AND kind NOT IN ('summary', 'direct') AND (created AT TIME ZONE 'Asia/Kolkata')::date = (now() AT TIME ZONE 'Asia/Kolkata')::date;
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

-- The owner's own run token: good for 3 minutes, their workspace only (brain_check_for accepts it),
-- shared with the enquiry tokens' 30 an hour.
CREATE FUNCTION app.brain_owner_token() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE ws uuid := app.workspace_id(); t uuid;
BEGIN
  IF ws IS NULL OR NOT coalesce(app.has_role('owner', 'admin'), false) THEN RAISE EXCEPTION 'lee_outbox:role' USING ERRCODE = 'insufficient_privilege'; END IF;
  IF (SELECT count(*) FROM app.lee_page_run WHERE workspace_id = ws AND created > clock_timestamp() - interval '1 hour') >= 30 THEN RETURN NULL; END IF;
  INSERT INTO app.lee_page_run (workspace_id) VALUES (ws) RETURNING token INTO t;
  RETURN jsonb_build_object('token', t, 'workspace', ws);
END $$;--> statement-breakpoint

-- "Send it now": a waiting or held email goes with the owner's own run, not the next hourly one.
CREATE FUNCTION app.lee_outbox_now(p_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT coalesce(app.has_role('owner', 'admin'), false) THEN RAISE EXCEPTION 'lee_outbox:role' USING ERRCODE = 'insufficient_privilege'; END IF;
  UPDATE app.lee_outbox SET status = 'queued', send_after = now()
   WHERE id = p_id AND workspace_id = app.workspace_id() AND status IN ('held', 'queued');
  RETURN FOUND;
END $$;--> statement-breakpoint

-- An email to one of the studio's clients, written in chat and confirmed by the owner or an admin.
-- Only to the address saved on that client; 20 a day per workspace. Returns the outbox id.
CREATE FUNCTION app.lee_mail_client(p_client text, p_subject text, p_body text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE ws uuid := app.workspace_id(); c record; studio text; id uuid;
BEGIN
  IF ws IS NULL OR NOT coalesce(app.has_role('owner', 'admin'), false) THEN RAISE EXCEPTION 'lee_outbox:role' USING ERRCODE = 'insufficient_privilege'; END IF;
  IF length(trim(coalesce(p_subject, ''))) NOT BETWEEN 1 AND 200 OR length(trim(coalesce(p_body, ''))) NOT BETWEEN 1 AND 6000 THEN RAISE EXCEPTION 'lee_outbox:text'; END IF;
  SELECT name, company, trim(email) AS email INTO c FROM public.clients WHERE workspace_id = ws AND clients.id = p_client AND status <> 'past';
  IF c IS NULL OR c.email !~ '^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$' OR length(c.email) > 254 THEN RAISE EXCEPTION 'lee_outbox:client'; END IF;
  IF (SELECT count(*) FROM app.lee_outbox WHERE workspace_id = ws AND kind = 'direct'
       AND (created AT TIME ZONE 'Asia/Kolkata')::date = (now() AT TIME ZONE 'Asia/Kolkata')::date) >= 20 THEN RAISE EXCEPTION 'lee_outbox:cap'; END IF;
  SELECT coalesce(nullif(brand_name, ''), nullif(workspaces.studio, ''), 'your studio') INTO studio FROM public.workspaces WHERE workspaces.id = ws;
  INSERT INTO app.lee_outbox (workspace_id, kind, ref, step, to_email, client, subject, body, send_after, status)
  VALUES (ws, 'direct', gen_random_uuid()::text, 0, c.email, left(coalesce(nullif(c.company, ''), c.name), 200), left(trim(p_subject), 200),
          trim(p_body) || E'\n\n—\nSent by Lee for ' || studio || E' on Quicklee. Reply to this email to reach ' || studio || '.', now(), 'queued')
  RETURNING lee_outbox.id INTO id;
  RETURN id;
END $$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.brain_owner_token(), app.lee_outbox_now(uuid), app.lee_mail_client(text, text, text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.brain_owner_token(), app.lee_outbox_now(uuid), app.lee_mail_client(text, text, text) TO app_user;
