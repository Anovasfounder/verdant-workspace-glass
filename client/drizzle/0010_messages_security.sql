-- Messages: who can read and write a client's conversation.
--
-- Studio side (app_user under RLS): the roles that have Chats (owner, admin, manager,
-- designer, developer, sales) read every client thread in their workspace and write as
-- themselves. They can mark a revision done and mark a thread read; nothing can be edited
-- or deleted.
-- Client side (a device allowed through a portal link): only the app.client_* functions
-- below, which check the device and the client's "messages" permission on every call
-- ("revisions" too, to log a revision).
-- A trigger fills in what nobody should choose: the author's name, revision round and
-- status, the time sent, and read_at.

CREATE FUNCTION app.can_chat() RETURNS boolean
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT app.has_role('owner', 'admin', 'manager', 'designer', 'developer', 'sales')
$$;--> statement-breakpoint

CREATE FUNCTION app.message_defaults() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.kind = 'revision' THEN
    -- Serialise rounds per thread so two revisions sent at once can't share a number.
    PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(NEW.workspace_id::text || '/' || NEW.client_id, 0));
    NEW.round := coalesce((SELECT max(m.round) FROM public.messages m
                           WHERE m.workspace_id = NEW.workspace_id AND m.client_id = NEW.client_id AND m.kind = 'revision'), 0) + 1;
    NEW.status := 'open';
  ELSE
    NEW.round := NULL;
    NEW.status := NULL;
  END IF;
  IF NEW.sender = 'studio' THEN
    NEW.author := coalesce((SELECT mb.name FROM public.members mb WHERE mb.workspace_id = NEW.workspace_id AND mb.id = NEW.member_id), '');
  ELSE
    NEW.member_id := NULL;
    NEW.author := coalesce((SELECT c.name FROM public.clients c WHERE c.workspace_id = NEW.workspace_id AND c.id = NEW.client_id), '');
  END IF;
  NEW.created_at := now();
  NEW.read_at := NULL;
  RETURN NEW;
END
$$;--> statement-breakpoint
CREATE TRIGGER messages_defaults BEFORE INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION app.message_defaults();--> statement-breakpoint

-- The studio opened a thread: the client's messages in it are now read.
CREATE FUNCTION app.mark_thread_read(p_client text) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF app.workspace_id() IS NULL OR NOT app.can_chat() THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  UPDATE public.messages m SET read_at = now()
    WHERE m.workspace_id = app.workspace_id() AND m.client_id = p_client AND m.sender = 'client' AND m.read_at IS NULL;
END
$$;--> statement-breakpoint

/* ---------------- client side (devices) ---------------- */

-- The device's client, when it is allowed in and has `perm`; otherwise an error.
CREATE FUNCTION app.device_client(p_session_hash text, perm text, OUT workspace_id uuid, OUT client_id text, OUT permissions text[])
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  s record;
BEGIN
  SELECT * INTO s FROM app.device_state(p_session_hash);
  IF s.status IS DISTINCT FROM 'approved' THEN RAISE EXCEPTION 'not_allowed'; END IF;
  IF NOT (perm = ANY (s.permissions)) THEN RAISE EXCEPTION 'not_allowed'; END IF;
  workspace_id := s.workspace_id; client_id := s.client_id; permissions := s.permissions;
END
$$;--> statement-breakpoint

CREATE FUNCTION app.message_json(m public.messages) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT jsonb_build_object('id', m.id, 'sender', m.sender, 'author', m.author, 'kind', m.kind, 'body', m.body,
    'round', m.round, 'status', m.status, 'createdAt', m.created_at, 'readAt', m.read_at)
$$;--> statement-breakpoint

-- The client's conversation: the latest 200 messages, oldest first.
CREATE FUNCTION app.client_messages(p_session_hash text) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  d record;
BEGIN
  SELECT * INTO d FROM app.device_client(p_session_hash, 'messages');
  RETURN coalesce((
    SELECT jsonb_agg(app.message_json(x) ORDER BY x.created_at, x.id) FROM (
      SELECT * FROM public.messages m WHERE m.workspace_id = d.workspace_id AND m.client_id = d.client_id
      ORDER BY m.created_at DESC, m.id DESC LIMIT 200
    ) x
  ), '[]'::jsonb);
END
$$;--> statement-breakpoint

-- The client writes. kind: text, or revision (needs the "revisions" permission).
-- At most 30 messages per client in 10 minutes.
CREATE FUNCTION app.client_send_message(p_session_hash text, p_id text, p_kind text, p_body text) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  d record;
  b text := btrim(coalesce(p_body, ''));
  row public.messages;
BEGIN
  SELECT * INTO d FROM app.device_client(p_session_hash, 'messages');
  IF p_kind NOT IN ('text', 'revision') THEN RAISE EXCEPTION 'invalid_message'; END IF;
  IF p_kind = 'revision' AND NOT ('revisions' = ANY (d.permissions)) THEN RAISE EXCEPTION 'not_allowed'; END IF;
  IF p_id !~ '^[A-Za-z0-9_-]{1,64}$' OR char_length(b) NOT BETWEEN 1 AND 4000 THEN RAISE EXCEPTION 'invalid_message'; END IF;
  IF (SELECT count(*) FROM public.messages m WHERE m.workspace_id = d.workspace_id AND m.client_id = d.client_id
        AND m.sender = 'client' AND m.created_at > now() - interval '10 minutes') >= 30 THEN
    RAISE EXCEPTION 'too_many_messages';
  END IF;
  INSERT INTO public.messages (workspace_id, id, client_id, sender, kind, body)
    VALUES (d.workspace_id, p_id, d.client_id, 'client', p_kind::public.message_kind, b)
    RETURNING * INTO row;
  RETURN app.message_json(row);
END
$$;--> statement-breakpoint

-- The client opened Messages: the studio's messages are now read.
CREATE FUNCTION app.client_mark_read(p_session_hash text) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  d record;
BEGIN
  SELECT * INTO d FROM app.device_client(p_session_hash, 'messages');
  UPDATE public.messages m SET read_at = now()
    WHERE m.workspace_id = d.workspace_id AND m.client_id = d.client_id AND m.sender = 'studio' AND m.read_at IS NULL;
END
$$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.can_chat(), app.message_defaults(), app.mark_thread_read(text), app.device_client(text, text),
  app.message_json(public.messages), app.client_messages(text), app.client_send_message(text, text, text, text), app.client_mark_read(text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.can_chat(), app.mark_thread_read(text), app.client_messages(text),
  app.client_send_message(text, text, text, text), app.client_mark_read(text) TO app_user;--> statement-breakpoint

/* ---------------- studio side (RLS) ---------------- */

GRANT SELECT, INSERT ON public.messages TO app_user;--> statement-breakpoint
GRANT UPDATE (status) ON public.messages TO app_user;--> statement-breakpoint
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY messages_select ON public.messages FOR SELECT TO app_user
  USING (workspace_id = (SELECT app.workspace_id()) AND (SELECT app.can_chat()));--> statement-breakpoint
CREATE POLICY messages_insert ON public.messages FOR INSERT TO app_user
  WITH CHECK (workspace_id = (SELECT app.workspace_id()) AND (SELECT app.can_chat()) AND sender = 'studio' AND member_id = (SELECT app.member_id()));--> statement-breakpoint
CREATE POLICY messages_update ON public.messages FOR UPDATE TO app_user
  USING (workspace_id = (SELECT app.workspace_id()) AND (SELECT app.can_chat()) AND kind = 'revision')
  WITH CHECK (workspace_id = (SELECT app.workspace_id()));
