-- Private application tables, accessed only through the functions below.
CREATE TABLE app.records (
  workspace_id uuid REFERENCES public.workspaces ON DELETE CASCADE,
  audience text NOT NULL, bucket text NOT NULL, id text NOT NULL,
  revision uuid NOT NULL DEFAULT gen_random_uuid(), payload jsonb NOT NULL,
  created timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(workspace_id,audience,bucket,id)
);--> statement-breakpoint
ALTER TABLE app.records ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE FUNCTION app.record_scope(b text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT CASE
 WHEN b IN ('profile','tickets','connections','automations') THEN m.user_id::text
 WHEN m.role='owner' OR (CASE b WHEN 'meetings' THEN 'clients' WHEN 'payments' THEN 'money'
   WHEN 'docs' THEN 'documents' WHEN 'counters' THEN 'documents' ELSE b END)=ANY(m.sections)
 THEN 'shared' END
 FROM public.members m WHERE m.user_id=app.user_id() AND m.status='active'
$$;--> statement-breakpoint
CREATE FUNCTION app.read_records() RETURNS SETOF app.records
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT r.* FROM app.records r WHERE workspace_id=app.workspace_id()
 AND (bucket,audience) IN (
   SELECT b,app.record_scope(b) FROM unnest(ARRAY['leads','docs','payments','counters','meetings','profile','tickets','connections','automations']) AS b
 ) ORDER BY created DESC,id
$$;--> statement-breakpoint
CREATE FUNCTION app.write_records(changes jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE c record; scope text; ws uuid:=app.workspace_id();
BEGIN
 FOR c IN SELECT * FROM jsonb_to_recordset(changes) AS x(bucket text,id text,previous uuid,revision uuid,payload jsonb) ORDER BY bucket,id LOOP
   scope:=app.record_scope(c.bucket);
   IF ws IS NULL OR scope IS NULL THEN RAISE insufficient_privilege; END IF;
   IF c.previous IS NULL THEN
     INSERT INTO app.records(workspace_id,audience,bucket,id,revision,payload)
     VALUES(ws,scope,c.bucket,c.id,c.revision,c.payload);
   ELSIF c.payload IS NULL THEN
     DELETE FROM app.records WHERE workspace_id=ws AND audience=scope AND bucket=c.bucket AND id=c.id AND revision=c.previous;
   ELSE
     UPDATE app.records SET payload=c.payload,revision=c.revision
     WHERE workspace_id=ws AND audience=scope AND bucket=c.bucket AND id=c.id AND revision=c.previous;
   END IF;
   IF NOT FOUND THEN RAISE serialization_failure; END IF;
 END LOOP;
END $$;--> statement-breakpoint
-- Invite acceptance may discard a newly provisioned workspace only while empty.
CREATE FUNCTION app.protect_records() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF EXISTS(SELECT FROM app.records WHERE workspace_id=OLD.id) THEN RAISE EXCEPTION 'has_workspace'; END IF;
 RETURN OLD;
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.protect_records() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER protect_records BEFORE DELETE ON public.workspaces FOR EACH ROW EXECUTE FUNCTION app.protect_records();--> statement-breakpoint
CREATE TABLE app.conversations (
 workspace_id uuid, client_id text, topic uuid NOT NULL DEFAULT gen_random_uuid(), version bigint NOT NULL DEFAULT 0,
 PRIMARY KEY(workspace_id,client_id),
 FOREIGN KEY(workspace_id,client_id) REFERENCES public.clients(workspace_id,id) ON DELETE CASCADE
);--> statement-breakpoint
CREATE TABLE app.messages (
 workspace_id uuid, client_id text, id uuid, seq bigint NOT NULL, author text NOT NULL,
 body text NOT NULL CHECK(length(body) BETWEEN 1 AND 4000),
 kind text NOT NULL CHECK(kind IN ('normal','update','revision','payment')),
 sent timestamptz NOT NULL DEFAULT clock_timestamp(), done boolean NOT NULL DEFAULT false,
 PRIMARY KEY(workspace_id,client_id,id), UNIQUE(workspace_id,client_id,seq),
 FOREIGN KEY(workspace_id,client_id) REFERENCES app.conversations ON DELETE CASCADE
);--> statement-breakpoint
ALTER TABLE app.conversations ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE app.messages ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE app.inbox_state (
 workspace_id uuid, client_id text, user_id uuid, seen bigint NOT NULL DEFAULT 0, pinned boolean NOT NULL DEFAULT false,
 PRIMARY KEY(workspace_id,client_id,user_id),
 FOREIGN KEY(workspace_id,client_id) REFERENCES app.conversations ON DELETE CASCADE
);--> statement-breakpoint
ALTER TABLE app.inbox_state ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE FUNCTION app.inbox(cid text, pin boolean, upto bigint) RETURNS jsonb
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
 LEFT JOIN LATERAL (SELECT id,seq,left(body,160) AS text,kind,sent,done,(author='client') AS client,(author=app.user_id()::text) AS mine
 FROM app.messages m WHERE m.workspace_id=ws AND m.client_id=c.client_id ORDER BY seq DESC LIMIT 1) last_msg ON true
 WHERE c.workspace_id=ws;
 RETURN result;
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.inbox(text,boolean,bigint) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.inbox(text,boolean,bigint) TO app_user;--> statement-breakpoint
CREATE FUNCTION app.chat(cid text, device text, cmd jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE ws uuid; sender text; s record; room app.conversations; mid uuid:=(cmd->>'id')::uuid; op text:=cmd->>'op'; page jsonb;
BEGIN
 IF device IS NOT NULL THEN
   SELECT * INTO s FROM app.device_state(device);
   IF s.status IS DISTINCT FROM 'approved' OR s.client_id IS DISTINCT FROM cid OR NOT coalesce('messages'=ANY(s.permissions),false) THEN RAISE insufficient_privilege; END IF;
   ws:=s.workspace_id; sender:='client';
 ELSE
   ws:=app.workspace_id(); sender:=app.user_id()::text;
   IF app.record_scope('chats') IS NULL OR NOT EXISTS(SELECT FROM public.clients WHERE workspace_id=ws AND id=cid) THEN RAISE insufficient_privilege; END IF;
 END IF;
 SELECT * INTO room FROM app.conversations WHERE workspace_id=ws AND client_id=cid;
 IF NOT FOUND THEN
   INSERT INTO app.conversations(workspace_id,client_id) VALUES(ws,cid) ON CONFLICT DO NOTHING;
   SELECT * INTO room FROM app.conversations WHERE workspace_id=ws AND client_id=cid;
 END IF;
 IF op IN ('send','edit','delete','resolve') THEN
   UPDATE app.conversations SET version=version+1 WHERE workspace_id=ws AND client_id=cid RETURNING * INTO room;
   IF op='send' THEN
     INSERT INTO app.messages(workspace_id,client_id,id,seq,author,body,kind)
     VALUES(ws,cid,mid,room.version,sender,cmd->>'text',cmd->>'kind') ON CONFLICT(workspace_id,client_id,id) DO NOTHING;
   ELSIF op='resolve' AND device IS NULL THEN
     UPDATE app.messages SET done=(cmd->>'done')::boolean WHERE workspace_id=ws AND client_id=cid AND id=mid AND kind='revision';
   ELSIF op='edit' THEN
     UPDATE app.messages SET body=cmd->>'text' WHERE workspace_id=ws AND client_id=cid AND id=mid AND author=sender;
   ELSIF op='delete' THEN
     DELETE FROM app.messages WHERE workspace_id=ws AND client_id=cid AND id=mid AND author=sender;
   ELSE RAISE insufficient_privilege;
   END IF;
   IF NOT FOUND AND op<>'send' THEN RAISE insufficient_privilege; END IF;
 END IF;
 IF op='read' AND (cmd->>'version')::bigint=room.version THEN RETURN jsonb_build_object('topic',room.topic,'version',room.version); END IF;
 SELECT coalesce(jsonb_agg(t ORDER BY t.seq),'[]') INTO page FROM (
   SELECT id,seq,body AS text,kind,sent,done,(author='client') AS client,(author=sender) AS mine FROM app.messages
   WHERE workspace_id=ws AND client_id=cid AND seq<coalesce((cmd->>'before')::bigint,9223372036854775807)
   ORDER BY seq DESC LIMIT 50
 ) t;
 RETURN jsonb_build_object('topic',room.topic,'version',room.version,'messages',page);
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.record_scope(text),app.read_records(),app.write_records(jsonb),app.chat(text,text,jsonb) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.read_records(),app.write_records(jsonb),app.chat(text,text,jsonb) TO app_user;
