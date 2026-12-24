-- Lee's brain (stage 1 of the autonomous Lee, src/data/lee-brain.ts): every hour the server reads each
-- workspace and keeps a short "Today" list for its owner (money owed, papers with no reply, new
-- enquiries, quiet leads, slipping projects, today's meetings). Rules only, no AI.
-- The hourly run reads any workspace, so its functions need a run token that app.brain_claim hands
-- out at most once every 45 minutes; the owner's own refresh only reaches their own workspace.

CREATE TABLE app.lee_today (
  workspace_id uuid NOT NULL REFERENCES public.workspaces ON DELETE CASCADE,
  user_id uuid NOT NULL,
  key text NOT NULL CHECK (length(key) BETWEEN 1 AND 300),
  item jsonb NOT NULL CHECK (jsonb_typeof(item) = 'object' AND octet_length(item::text) <= 4000),
  rank int NOT NULL DEFAULT 0,
  -- open: show it · later: hidden until `until` · done: the owner acted or dismissed it · gone: no longer true
  state text NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'later', 'done', 'gone')),
  until timestamptz,
  seen timestamptz NOT NULL DEFAULT clock_timestamp(),
  created timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (workspace_id, user_id, key)
);--> statement-breakpoint
ALTER TABLE app.lee_today ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
REVOKE ALL ON app.lee_today FROM PUBLIC;--> statement-breakpoint

CREATE TABLE app.lee_brain (
  workspace_id uuid PRIMARY KEY REFERENCES public.workspaces ON DELETE CASCADE,
  scanned timestamptz NOT NULL
);--> statement-breakpoint
ALTER TABLE app.lee_brain ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
REVOKE ALL ON app.lee_brain FROM PUBLIC;--> statement-breakpoint

CREATE TABLE app.lee_brain_run (
  one boolean PRIMARY KEY DEFAULT true CHECK (one),
  token uuid NOT NULL,
  started timestamptz NOT NULL
);--> statement-breakpoint
ALTER TABLE app.lee_brain_run ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
REVOKE ALL ON app.lee_brain_run FROM PUBLIC;--> statement-breakpoint

-- What the brain reads: open papers, live leads, projects with a due date, meetings around today.
CREATE FUNCTION app.brain_facts_for(p_ws uuid) RETURNS jsonb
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
        AND payload->>'start' BETWEEN to_char(now() - interval '1 day', 'YYYY-MM-DD') AND to_char(now() + interval '2 days', 'YYYY-MM-DD')), '[]')
  )
$$;--> statement-breakpoint

-- Saves one owner's list: new and still-true items stay (keeping later/done), the rest become gone.
CREATE FUNCTION app.brain_store(p_ws uuid, p_user uuid, p_items jsonb) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_now timestamptz := clock_timestamp(); v_item jsonb; n integer := 0;
BEGIN
  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) > 20 THEN RAISE EXCEPTION 'lee_today:items'; END IF;
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    INSERT INTO app.lee_today (workspace_id, user_id, key, item, rank, seen)
    VALUES (p_ws, p_user, v_item->>'key', v_item, coalesce((v_item->>'rank')::int, 0), v_now)
    ON CONFLICT (workspace_id, user_id, key) DO UPDATE
      SET item = excluded.item, rank = excluded.rank, seen = v_now,
          state = CASE WHEN app.lee_today.state = 'gone' THEN 'open' ELSE app.lee_today.state END;
    n := n + 1;
  END LOOP;
  UPDATE app.lee_today SET state = 'gone'
   WHERE workspace_id = p_ws AND user_id = p_user AND seen < v_now AND state IN ('open', 'later');
  DELETE FROM app.lee_today WHERE workspace_id = p_ws AND user_id = p_user AND state IN ('gone', 'done') AND seen < v_now - interval '30 days';
  INSERT INTO app.lee_brain VALUES (p_ws, v_now) ON CONFLICT (workspace_id) DO UPDATE SET scanned = v_now;
  RETURN n;
END $$;--> statement-breakpoint

-- The hourly run: one token per 45 minutes, valid for 15.
CREATE FUNCTION app.brain_claim() RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_token uuid := gen_random_uuid();
BEGIN
  INSERT INTO app.lee_brain_run VALUES (true, v_token, clock_timestamp())
  ON CONFLICT (one) DO UPDATE SET token = v_token, started = clock_timestamp()
    WHERE app.lee_brain_run.started < clock_timestamp() - interval '45 minutes';
  IF NOT FOUND THEN RETURN NULL; END IF;
  RETURN v_token;
END $$;--> statement-breakpoint

CREATE FUNCTION app.brain_check(p_token uuid) RETURNS void
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF p_token IS NULL OR NOT EXISTS (SELECT FROM app.lee_brain_run WHERE token = p_token AND started > clock_timestamp() - interval '15 minutes')
  THEN RAISE EXCEPTION 'lee_brain:token' USING ERRCODE = 'insufficient_privilege'; END IF;
END $$;--> statement-breakpoint

-- Owners whose Lee hasn't been switched off ("today" in Settings → Lee), least recently scanned first.
CREATE FUNCTION app.brain_queue(p_token uuid, p_limit integer) RETURNS TABLE (workspace_id uuid, user_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM app.brain_check(p_token);
  RETURN QUERY
    SELECT w.id, w.owner_user_id FROM public.workspaces w
    LEFT JOIN app.lee_brain b ON b.workspace_id = w.id
    WHERE NOT coalesce((SELECT r.payload->'leeOff' ? 'today' FROM app.records r
                        WHERE r.workspace_id = w.id AND r.audience = 'shared' AND r.bucket = 'business' LIMIT 1), false)
      AND (EXISTS (SELECT FROM app.records r WHERE r.workspace_id = w.id AND r.bucket IN ('docs', 'leads', 'meetings'))
           OR EXISTS (SELECT FROM public.projects p WHERE p.workspace_id = w.id))
    ORDER BY b.scanned NULLS FIRST
    LIMIT least(greatest(p_limit, 1), 500);
END $$;--> statement-breakpoint

CREATE FUNCTION app.brain_facts(p_token uuid, p_ws uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM app.brain_check(p_token);
  RETURN app.brain_facts_for(p_ws);
END $$;--> statement-breakpoint

CREATE FUNCTION app.brain_save(p_token uuid, p_ws uuid, p_user uuid, p_items jsonb) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM app.brain_check(p_token);
  IF NOT EXISTS (SELECT FROM public.workspaces WHERE id = p_ws AND owner_user_id = p_user) THEN RAISE EXCEPTION 'lee_brain:owner'; END IF;
  RETURN app.brain_store(p_ws, p_user, p_items);
END $$;--> statement-breakpoint

-- The owner's own refresh (when they open Lee): only their workspace.
CREATE FUNCTION app.my_brain_facts() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT coalesce(app.has_role('owner'), false) THEN RAISE EXCEPTION 'lee_brain:owner' USING ERRCODE = 'insufficient_privilege'; END IF;
  RETURN app.brain_facts_for(app.workspace_id());
END $$;--> statement-breakpoint

CREATE FUNCTION app.my_brain_save(p_items jsonb) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT coalesce(app.has_role('owner'), false) THEN RAISE EXCEPTION 'lee_brain:owner' USING ERRCODE = 'insufficient_privilege'; END IF;
  RETURN app.brain_store(app.workspace_id(), app.user_id(), p_items);
END $$;--> statement-breakpoint

CREATE FUNCTION app.lee_today() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'scanned', (SELECT scanned FROM app.lee_brain WHERE workspace_id = app.workspace_id()),
    'items', coalesce((SELECT jsonb_agg(t.item || jsonb_build_object('state', t.state) ORDER BY t.rank DESC)
      FROM app.lee_today t
      WHERE t.workspace_id = app.workspace_id() AND t.user_id = app.user_id()
        AND (t.state = 'open' OR (t.state = 'later' AND t.until <= now()))), '[]'))
  WHERE app.user_id() IS NOT NULL
$$;--> statement-breakpoint

CREATE FUNCTION app.lee_today_set(p_key text, p_state text, p_until timestamptz) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF p_state NOT IN ('open', 'later', 'done') THEN RAISE EXCEPTION 'lee_today:state'; END IF;
  IF p_state = 'later' AND (p_until IS NULL OR p_until <= now() OR p_until > now() + interval '30 days') THEN RAISE EXCEPTION 'lee_today:until'; END IF;
  UPDATE app.lee_today SET state = p_state, until = CASE WHEN p_state = 'later' THEN p_until END
   WHERE workspace_id = app.workspace_id() AND user_id = app.user_id() AND key = p_key AND state <> 'gone';
  RETURN FOUND;
END $$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.brain_facts_for(uuid), app.brain_store(uuid, uuid, jsonb), app.brain_check(uuid),
  app.brain_claim(), app.brain_queue(uuid, integer), app.brain_facts(uuid, uuid), app.brain_save(uuid, uuid, uuid, jsonb),
  app.my_brain_facts(), app.my_brain_save(jsonb), app.lee_today(), app.lee_today_set(text, text, timestamptz) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.brain_claim(), app.brain_queue(uuid, integer), app.brain_facts(uuid, uuid), app.brain_save(uuid, uuid, uuid, jsonb),
  app.my_brain_facts(), app.my_brain_save(jsonb), app.lee_today(), app.lee_today_set(text, text, timestamptz) TO app_user;
