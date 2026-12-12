-- End-to-end encrypted chats (studio <-> client).
-- Every browser that can open a conversation (a teammate's browser, a client's approved device)
-- has its own key pair; the private half never leaves that browser. Each conversation has
-- a chat key, wrapped separately for every participant's public key. The server keeps only
-- public keys, wrapped keys and sealed message bodies ("e2e1.<key id>.<iv>.<ciphertext>"),
-- so it can't read new messages or files. Messages sent before this migration stay as they were.

CREATE TABLE app.chat_devices (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
 -- A teammate's browser (user_id), or a client's approved device (client_id + device_id).
 user_id uuid, client_id text, device_id text,
 -- P-256 public key, raw, base64url without padding.
 public_key text NOT NULL CHECK (public_key ~ '^[A-Za-z0-9_-]{87}$'),
 created_at timestamptz NOT NULL DEFAULT now(), seen_at timestamptz NOT NULL DEFAULT now(),
 CHECK ((user_id IS NULL) = (device_id IS NOT NULL) AND (device_id IS NULL) = (client_id IS NULL)),
 FOREIGN KEY (workspace_id, device_id) REFERENCES public.client_devices(workspace_id, id) ON DELETE CASCADE
);--> statement-breakpoint
CREATE UNIQUE INDEX chat_devices_studio_key ON app.chat_devices (workspace_id, user_id, public_key) WHERE user_id IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX chat_devices_portal_key ON app.chat_devices (workspace_id, device_id) WHERE device_id IS NOT NULL;--> statement-breakpoint
-- One row per chat key. The newest is the one new messages use.
CREATE TABLE app.chat_epochs (
 workspace_id uuid, client_id text, key_id uuid,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(), created_by uuid,
 PRIMARY KEY (workspace_id, client_id, key_id),
 FOREIGN KEY (workspace_id, client_id) REFERENCES app.conversations ON DELETE CASCADE
);--> statement-breakpoint
-- A chat key wrapped for one device by another (ECDH between the two key pairs). The sender's
-- public key is kept so history stays readable after the sender's browser is gone.
CREATE TABLE app.chat_keys (
 workspace_id uuid, client_id text, key_id uuid,
 device uuid REFERENCES app.chat_devices ON DELETE CASCADE,
 sender_key text NOT NULL CHECK (sender_key ~ '^[A-Za-z0-9_-]{87}$'),
 wrapped text NOT NULL CHECK (wrapped ~ '^[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{64}$'),
 PRIMARY KEY (workspace_id, client_id, key_id, device),
 FOREIGN KEY (workspace_id, client_id, key_id) REFERENCES app.chat_epochs ON DELETE CASCADE
);--> statement-breakpoint
CREATE INDEX chat_keys_device_idx ON app.chat_keys (device);--> statement-breakpoint
ALTER TABLE app.chat_devices ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE app.chat_epochs ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE app.chat_keys ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

-- Who may hold a conversation's key right now: browsers of active teammates with Chats
-- (seen in the last 90 days), and the client's approved devices while the portal shares messages.
CREATE FUNCTION app.chat_participants(ws uuid, cid text) RETURNS TABLE (id uuid, public_key text, side text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT d.id, d.public_key, 'studio' FROM app.chat_devices d
  JOIN public.members m ON m.workspace_id = d.workspace_id AND m.user_id = d.user_id
  WHERE d.workspace_id = ws AND m.status = 'active' AND (m.role = 'owner' OR 'chats' = ANY (m.sections))
    AND d.seen_at > now() - interval '90 days'
 UNION ALL
 SELECT d.id, d.public_key, 'client' FROM app.chat_devices d
  JOIN public.client_devices cd ON cd.workspace_id = d.workspace_id AND cd.id = d.device_id
  JOIN public.client_links l ON l.workspace_id = cd.workspace_id AND l.id = cd.link_id
  JOIN public.clients c ON c.workspace_id = cd.workspace_id AND c.id = cd.client_id
  WHERE d.workspace_id = ws AND cd.client_id = cid AND cd.status = 'approved' AND cd.expires_at > now()
    AND l.revoked_at IS NULL AND coalesce((c.portal ->> 'enabled')::boolean, false)
    AND coalesce(c.portal -> 'permissions', '[]'::jsonb) ? 'messages'
$$;--> statement-breakpoint

-- Registers (or refreshes) the calling browser's public key; returns its device id.
CREATE FUNCTION app.chat_device(ws uuid, cid text, portal_device text, pub text) RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE me uuid;
BEGIN
 IF pub IS NULL OR pub !~ '^[A-Za-z0-9_-]{87}$' THEN RAISE EXCEPTION 'invalid_key' USING ERRCODE = '22023'; END IF;
 IF portal_device IS NOT NULL THEN
   -- A new key on the same device (its storage was cleared): the old wraps are useless.
   DELETE FROM app.chat_devices WHERE workspace_id = ws AND device_id = portal_device AND public_key <> pub;
   INSERT INTO app.chat_devices (workspace_id, client_id, device_id, public_key) VALUES (ws, cid, portal_device, pub)
   ON CONFLICT (workspace_id, device_id) WHERE device_id IS NOT NULL DO UPDATE SET seen_at = now()
   RETURNING id INTO me;
 ELSE
   INSERT INTO app.chat_devices (workspace_id, user_id, public_key) VALUES (ws, app.user_id(), pub)
   ON CONFLICT (workspace_id, user_id, public_key) WHERE user_id IS NOT NULL DO UPDATE SET seen_at = now()
   RETURNING id INTO me;
   -- At most 20 browsers per teammate: the longest unused go first.
   DELETE FROM app.chat_devices WHERE id IN (
     SELECT id FROM app.chat_devices WHERE workspace_id = ws AND user_id = app.user_id() ORDER BY seen_at DESC OFFSET 20);
 END IF;
 RETURN me;
END $$;--> statement-breakpoint

-- One conversation's keys, for the calling browser.
--   {op:"state", publicKey}                      → register, then the state below
--   {op:"share", publicKey, create?, keys:[{keyId,to,wrapped}]}
--       create: a new chat key id (this browser made a new key); keys: wraps for participants.
-- State: me, participants, current key id, my wrapped keys, and the wraps others still need from me.
CREATE FUNCTION app.chat_e2e(cid text, device text, cmd jsonb) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE ws uuid; s record; portal_device text; me uuid; pub text := cmd ->> 'publicKey'; k jsonb; cur uuid;
BEGIN
 IF device IS NOT NULL THEN
   SELECT * INTO s FROM app.device_client(device, 'messages');
   IF s.client_id IS DISTINCT FROM cid THEN RAISE insufficient_privilege; END IF;
   ws := s.workspace_id;
   SELECT id INTO portal_device FROM public.client_devices WHERE session_hash = device;
 ELSE
   ws := app.workspace_id();
   IF NOT app.can_chat() OR NOT EXISTS (SELECT FROM public.clients WHERE workspace_id = ws AND id = cid) THEN RAISE insufficient_privilege; END IF;
 END IF;
 me := app.chat_device(ws, cid, portal_device, pub);
 INSERT INTO app.conversations (workspace_id, client_id) VALUES (ws, cid) ON CONFLICT DO NOTHING;

 IF cmd ->> 'op' = 'share' THEN
   IF jsonb_typeof(cmd -> 'keys') IS DISTINCT FROM 'array' OR jsonb_array_length(cmd -> 'keys') > 200 THEN
     RAISE EXCEPTION 'invalid_keys' USING ERRCODE = '22023';
   END IF;
   IF cmd ? 'create' THEN
     INSERT INTO app.chat_epochs (workspace_id, client_id, key_id, created_by) VALUES (ws, cid, (cmd ->> 'create')::uuid, me);
   END IF;
   FOR k IN SELECT * FROM jsonb_array_elements(cmd -> 'keys') LOOP
     -- Only a key this browser holds (or just made), only to a current participant, and never
     -- over a wrap that is already there.
     IF NOT coalesce(k ->> 'keyId' = cmd ->> 'create', false) AND NOT EXISTS (SELECT FROM app.chat_keys x
          WHERE x.workspace_id = ws AND x.client_id = cid AND x.key_id = (k ->> 'keyId')::uuid AND x.device = me)
        OR NOT EXISTS (SELECT FROM app.chat_participants(ws, cid) p WHERE p.id = (k ->> 'to')::uuid) THEN
       RAISE insufficient_privilege;
     END IF;
     INSERT INTO app.chat_keys (workspace_id, client_id, key_id, device, sender_key, wrapped)
     VALUES (ws, cid, (k ->> 'keyId')::uuid, (k ->> 'to')::uuid, pub, k ->> 'wrapped') ON CONFLICT DO NOTHING;
   END LOOP;
 ELSIF cmd ->> 'op' IS DISTINCT FROM 'state' THEN
   RAISE insufficient_privilege;
 END IF;

 SELECT key_id INTO cur FROM app.chat_epochs WHERE workspace_id = ws AND client_id = cid ORDER BY created_at DESC, key_id LIMIT 1;
 RETURN jsonb_build_object(
   'me', me,
   'current', cur,
   'participants', coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'publicKey', p.public_key, 'side', p.side) ORDER BY p.side DESC, p.id)
     FROM app.chat_participants(ws, cid) p), '[]'::jsonb),
   'keys', coalesce((SELECT jsonb_agg(jsonb_build_object('keyId', x.key_id, 'senderKey', x.sender_key, 'wrapped', x.wrapped))
     FROM app.chat_keys x WHERE x.workspace_id = ws AND x.client_id = cid AND x.device = me), '[]'::jsonb),
   -- Someone holds the current key who no longer belongs here: the next sender makes a new one.
   'stale', EXISTS (SELECT FROM app.chat_keys x WHERE x.workspace_id = ws AND x.client_id = cid AND x.key_id = cur
     AND x.device NOT IN (SELECT p.id FROM app.chat_participants(ws, cid) p)),
   'missing', coalesce((SELECT jsonb_agg(jsonb_build_object('keyId', q.key_id, 'to', q.id)) FROM (
       SELECT mine.key_id, p.id FROM app.chat_keys mine CROSS JOIN app.chat_participants(ws, cid) p
       WHERE mine.workspace_id = ws AND mine.client_id = cid AND mine.device = me
         AND NOT EXISTS (SELECT FROM app.chat_keys x WHERE x.workspace_id = ws AND x.client_id = cid AND x.key_id = mine.key_id AND x.device = p.id)
       LIMIT 200) q), '[]'::jsonb)
 );
END $$;--> statement-breakpoint

-- The studio's key ring: every wrapped key this browser holds (for chat list previews), and the
-- conversations where someone is still waiting for a key this browser can give them.
CREATE FUNCTION app.chat_e2e_ring(pub text) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE ws uuid := app.workspace_id(); me uuid;
BEGIN
 IF ws IS NULL OR NOT app.can_chat() THEN RAISE insufficient_privilege; END IF;
 me := app.chat_device(ws, NULL, NULL, pub);
 RETURN jsonb_build_object(
   'me', me,
   'keys', coalesce((SELECT jsonb_agg(jsonb_build_object('clientId', x.client_id, 'keyId', x.key_id, 'senderKey', x.sender_key, 'wrapped', x.wrapped))
     FROM (SELECT * FROM app.chat_keys WHERE workspace_id = ws AND device = me LIMIT 3000) x), '[]'::jsonb),
   'waiting', coalesce((SELECT jsonb_agg(w.client_id) FROM (
     SELECT DISTINCT mine.client_id FROM app.chat_keys mine
     CROSS JOIN LATERAL app.chat_participants(ws, mine.client_id) p
     WHERE mine.workspace_id = ws AND mine.device = me
       AND NOT EXISTS (SELECT FROM app.chat_keys x WHERE x.workspace_id = ws AND x.client_id = mine.client_id AND x.key_id = mine.key_id AND x.device = p.id)
     LIMIT 50) w), '[]'::jsonb)
 );
END $$;--> statement-breakpoint

-- New and edited message bodies must be sealed, with a chat key of their own conversation.
-- Older plain messages are left as they were (changing only a revision's status is fine).
CREATE FUNCTION app.require_sealed() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 IF NEW.body !~ '^e2e1\.[0-9a-f-]{36}\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{24,}$'
   OR NOT EXISTS (SELECT FROM app.chat_epochs e WHERE e.workspace_id = NEW.workspace_id AND e.client_id = NEW.client_id
     AND e.key_id::text = split_part(NEW.body, '.', 2)
     -- Membership may change between sealing and saving.
     AND NOT EXISTS (SELECT FROM app.chat_keys k WHERE k.workspace_id = e.workspace_id
       AND k.client_id = e.client_id AND k.key_id = e.key_id
       AND k.device NOT IN (SELECT p.id FROM app.chat_participants(e.workspace_id, e.client_id) p))) THEN
   RAISE EXCEPTION 'message_not_encrypted' USING ERRCODE = '22023';
 END IF;
 RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER require_sealed BEFORE INSERT OR UPDATE OF body ON public.messages FOR EACH ROW EXECUTE FUNCTION app.require_sealed();--> statement-breakpoint

-- A sealed body is longer than its text (4000 characters can be up to 16 KB of UTF-8).
ALTER TABLE public.messages DROP CONSTRAINT messages_body_length;--> statement-breakpoint
ALTER TABLE public.messages ADD CONSTRAINT messages_body_length CHECK (char_length(body) BETWEEN 1 AND 24000);--> statement-breakpoint
CREATE OR REPLACE FUNCTION app.client_send_message(p_session_hash text, p_id text, p_kind text, p_body text) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  d record;
  b text := btrim(coalesce(p_body, ''));
  row public.messages;
BEGIN
  SELECT * INTO d FROM app.device_client(p_session_hash, 'messages');
  IF p_kind NOT IN ('text', 'revision') THEN RAISE EXCEPTION 'invalid_message'; END IF;
  IF p_kind = 'revision' AND NOT ('revisions' = ANY (d.permissions)) THEN RAISE EXCEPTION 'not_allowed'; END IF;
  IF p_id !~ '^[A-Za-z0-9_-]{1,64}$' OR char_length(b) NOT BETWEEN 1 AND 24000 THEN RAISE EXCEPTION 'invalid_message'; END IF;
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

-- The chat list's last message: a sealed body is sent whole (a cut one can't be opened).
CREATE OR REPLACE FUNCTION app.inbox(cid text, pin boolean, upto bigint) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE ws uuid:=app.workspace_id(); result jsonb;
BEGIN
 IF app.record_scope('chats') IS NULL THEN RAISE insufficient_privilege; END IF;
 IF cid IS NOT NULL THEN
   INSERT INTO app.inbox_state AS i(workspace_id,client_id,user_id,seen,pinned)
   SELECT ws,cid,app.user_id(),least(coalesce(upto,0),version),coalesce(pin,false)
   FROM app.conversations WHERE workspace_id=ws AND client_id=cid
   ON CONFLICT(workspace_id,client_id,user_id) DO UPDATE
   SET seen=greatest(i.seen,excluded.seen),pinned=coalesce(pin,i.pinned)
   WHERE i.seen<excluded.seen OR (pin IS NOT NULL AND pin<>i.pinned);
 END IF;
 SELECT coalesce(jsonb_object_agg(c.client_id,jsonb_build_object(
   'pinned',coalesce(i.pinned,false),'last',last_msg,
   'unread',(SELECT count(*) FROM app.messages m WHERE m.workspace_id=ws AND m.client_id=c.client_id AND m.author='client' AND m.seq>coalesce(i.seen,0))
 )), '{}') INTO result
 FROM app.conversations c LEFT JOIN app.inbox_state i ON i.workspace_id=ws AND i.client_id=c.client_id AND i.user_id=app.user_id()
 LEFT JOIN LATERAL (SELECT id,seq,CASE WHEN body LIKE 'e2e1.%' THEN body ELSE left(body,160) END AS text,kind,sent,done,
   (author='client') AS client,(author=app.user_id()::text) AS mine
 FROM app.messages m WHERE m.workspace_id=ws AND m.client_id=c.client_id ORDER BY seq DESC LIMIT 1) last_msg ON true
 WHERE c.workspace_id=ws;
 RETURN result;
END $$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.chat_participants(uuid, text), app.chat_device(uuid, text, text, text), app.require_sealed() FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.chat_e2e(text, text, jsonb), app.chat_e2e_ring(text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.chat_e2e(text, text, jsonb), app.chat_e2e_ring(text) TO app_user;
