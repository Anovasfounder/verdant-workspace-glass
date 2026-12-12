-- Both APIs use public.messages. Keep private storage keys and per-thread cursors in app.
ALTER TABLE app.messages RENAME TO messages_before_merge;--> statement-breakpoint
CREATE TABLE app.message_details (
 workspace_id uuid, client_id text NOT NULL, id text, seq bigint NOT NULL,
 identity_key text NOT NULL, attachment jsonb, payment boolean NOT NULL DEFAULT false,
 PRIMARY KEY(workspace_id,id), UNIQUE(workspace_id,client_id,seq),
 FOREIGN KEY(workspace_id,id) REFERENCES public.messages ON DELETE CASCADE
);--> statement-breakpoint
ALTER TABLE app.message_details ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
INSERT INTO app.conversations(workspace_id,client_id)
 SELECT DISTINCT workspace_id,client_id FROM public.messages ON CONFLICT DO NOTHING;--> statement-breakpoint
ALTER TABLE public.messages DISABLE TRIGGER messages_defaults;--> statement-breakpoint
INSERT INTO public.messages(workspace_id,client_id,id,sender,member_id,author,kind,body,round,status,created_at)
 SELECT m.workspace_id,m.client_id,m.id::text,
 (CASE WHEN m.author='client' THEN 'client' ELSE 'studio' END)::public.message_sender,
 mb.id,CASE WHEN m.author='client' THEN c.name ELSE coalesce(mb.name,'') END,
 (CASE WHEN m.kind IN ('normal','payment') THEN 'text' ELSE m.kind END)::public.message_kind,
 m.body,CASE WHEN m.kind='revision' THEN count(*) FILTER(WHERE m.kind='revision') OVER
 (PARTITION BY m.workspace_id,m.client_id ORDER BY m.seq) END,
 CASE WHEN m.kind='revision' THEN (CASE WHEN m.done THEN 'done' ELSE 'open' END)::public.revision_status END,m.sent
 FROM app.messages_before_merge m
 JOIN public.clients c ON c.workspace_id=m.workspace_id AND c.id=m.client_id
 LEFT JOIN public.members mb ON mb.workspace_id=m.workspace_id AND mb.user_id::text=m.author;--> statement-breakpoint
ALTER TABLE public.messages ENABLE TRIGGER messages_defaults;--> statement-breakpoint
INSERT INTO app.message_details(workspace_id,client_id,id,seq,identity_key,attachment,payment)
 SELECT m.workspace_id,m.client_id,m.id,
 row_number() OVER (PARTITION BY m.workspace_id,m.client_id ORDER BY m.created_at,m.id),
 coalesce(old.author,CASE WHEN m.sender='client' THEN 'client' ELSE coalesce(mb.user_id::text,'legacy') END),
 old.attachment,coalesce(old.kind='payment',false)
 FROM public.messages m
 LEFT JOIN app.messages_before_merge old ON old.workspace_id=m.workspace_id AND old.client_id=m.client_id AND old.id::text=m.id
 LEFT JOIN public.members mb ON mb.workspace_id=m.workspace_id AND mb.id=m.member_id;--> statement-breakpoint
UPDATE app.inbox_state i SET seen=coalesce((
 SELECT max(d.seq) FROM app.messages_before_merge old JOIN app.message_details d
 ON d.workspace_id=old.workspace_id AND d.id=old.id::text
 WHERE old.workspace_id=i.workspace_id AND old.client_id=i.client_id AND old.seq<=i.seen),0);--> statement-breakpoint
UPDATE app.conversations c SET version=greatest(version,coalesce((
 SELECT max(d.seq) FROM app.message_details d WHERE d.workspace_id=c.workspace_id AND d.client_id=c.client_id),0))+1;--> statement-breakpoint
-- Seed read positions for the earlier shared read receipts.
INSERT INTO app.inbox_state(workspace_id,client_id,user_id,seen)
 SELECT d.workspace_id,d.client_id,mb.user_id,max(d.seq)
 FROM app.message_details d JOIN public.messages m USING(workspace_id,client_id,id)
 JOIN public.members mb ON mb.workspace_id=d.workspace_id
 WHERE mb.user_id IS NOT NULL AND m.sender='client' AND m.read_at IS NOT NULL
 GROUP BY d.workspace_id,d.client_id,mb.user_id ON CONFLICT DO NOTHING;--> statement-breakpoint
CREATE VIEW app.messages AS
 SELECT d.workspace_id,d.client_id,d.id,d.seq,d.identity_key AS author,d.attachment,
 m.body,m.created_at AS sent,m.round,m.author AS display_name,m.read_at,
 coalesce(m.status='done',false) AS done,
 CASE WHEN d.payment THEN 'payment' WHEN m.kind='text' THEN 'normal' ELSE m.kind::text END AS kind
 FROM app.message_details d JOIN public.messages m USING(workspace_id,id,client_id);--> statement-breakpoint
CREATE OR REPLACE FUNCTION app.can_chat() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT app.record_scope('chats') IS NOT NULL
$$;--> statement-breakpoint
CREATE FUNCTION app.track_message() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE cursor_value bigint;
BEGIN
 INSERT INTO app.conversations AS c(workspace_id,client_id,version) VALUES(NEW.workspace_id,NEW.client_id,1)
 ON CONFLICT(workspace_id,client_id) DO UPDATE SET version=c.version+1 RETURNING version INTO cursor_value;
 IF TG_OP='INSERT' THEN
   INSERT INTO app.message_details(workspace_id,client_id,id,seq,identity_key)
   VALUES(NEW.workspace_id,NEW.client_id,NEW.id,cursor_value,CASE WHEN NEW.sender='client' THEN 'client' ELSE app.user_id()::text END);
 END IF;
 RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER track_message AFTER INSERT OR UPDATE OF body,status ON public.messages FOR EACH ROW EXECUTE FUNCTION app.track_message();--> statement-breakpoint
CREATE OR REPLACE FUNCTION app.chat(cid text, device text, cmd jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE ws uuid; actor text; s record; room app.conversations; mid text:=cmd->>'id'; op text:=cmd->>'op'; page jsonb; removed text;
BEGIN
 IF device IS NOT NULL THEN
   SELECT * INTO s FROM app.device_client(device,'messages');
   IF s.client_id IS DISTINCT FROM cid THEN RAISE insufficient_privilege; END IF;
   ws:=s.workspace_id; actor:='client';
 ELSE
   ws:=app.workspace_id(); actor:=app.user_id()::text;
   IF NOT app.can_chat() OR NOT EXISTS(SELECT FROM public.clients WHERE workspace_id=ws AND id=cid) THEN RAISE insufficient_privilege; END IF;
 END IF;
 SELECT * INTO room FROM app.conversations WHERE workspace_id=ws AND client_id=cid;
 IF NOT FOUND THEN
   INSERT INTO app.conversations(workspace_id,client_id) VALUES(ws,cid) ON CONFLICT DO NOTHING;
   SELECT * INTO room FROM app.conversations WHERE workspace_id=ws AND client_id=cid;
 END IF;
 IF op='prepare' THEN RETURN jsonb_build_object('topic',room.topic); END IF;
 IF op='file' THEN
   SELECT attachment INTO page FROM app.message_details WHERE workspace_id=ws AND client_id=cid AND id=mid;
   IF page IS NULL THEN RAISE insufficient_privilege; END IF;
   RETURN page;
 END IF;
 IF op='send' THEN
   IF NOT EXISTS(SELECT FROM app.message_details WHERE workspace_id=ws AND client_id=cid AND id=mid AND identity_key=actor) THEN
     IF device IS NOT NULL THEN
       PERFORM app.client_send_message(device,mid,CASE WHEN cmd->>'kind'='normal' THEN 'text' ELSE cmd->>'kind' END,cmd->>'text');
     ELSE
       INSERT INTO public.messages(workspace_id,client_id,id,sender,member_id,body,kind)
       VALUES(ws,cid,mid,'studio',app.member_id(),cmd->>'text',
        (CASE WHEN cmd->>'kind' IN ('normal','payment') THEN 'text' ELSE cmd->>'kind' END)::public.message_kind);
     END IF;
     UPDATE app.message_details SET attachment=cmd->'attachment',payment=cmd->>'kind'='payment'
       WHERE workspace_id=ws AND client_id=cid AND id=mid;
   END IF;
 ELSIF op='resolve' AND device IS NULL THEN
   UPDATE public.messages SET status=(CASE WHEN (cmd->>'done')::boolean THEN 'done' ELSE 'open' END)::public.revision_status
    WHERE workspace_id=ws AND client_id=cid AND id=mid AND kind='revision';
   IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
 ELSIF op IN ('edit','delete') THEN
   SELECT attachment->>'path' INTO removed FROM app.message_details
    WHERE workspace_id=ws AND client_id=cid AND id=mid AND identity_key=actor FOR UPDATE;
   IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
   IF op='edit' THEN
     removed:=NULL;
     UPDATE public.messages SET body=cmd->>'text' WHERE workspace_id=ws AND client_id=cid AND id=mid;
   ELSE
     DELETE FROM public.messages WHERE workspace_id=ws AND client_id=cid AND id=mid;
     UPDATE app.conversations SET version=version+1 WHERE workspace_id=ws AND client_id=cid;
   END IF;
 ELSIF op<>'read' THEN RAISE insufficient_privilege;
 END IF;
 IF op='read' AND device IS NOT NULL THEN PERFORM app.client_mark_read(device); END IF;
 SELECT * INTO room FROM app.conversations WHERE workspace_id=ws AND client_id=cid;
 IF op='read' AND (cmd->>'version')::bigint=room.version THEN RETURN jsonb_build_object('topic',room.topic,'version',room.version); END IF;
 SELECT coalesce(jsonb_agg(t ORDER BY t.seq),'[]') INTO page FROM (
   SELECT id,seq,body AS text,kind,sent,done,round,display_name AS name,(author='client') AS client,(author=actor) AS mine,attachment-'path' AS attachment FROM app.messages
   WHERE workspace_id=ws AND client_id=cid AND seq<coalesce((cmd->>'before')::bigint,9223372036854775807)
   ORDER BY seq DESC LIMIT 50
 ) t;
 RETURN jsonb_build_object('topic',room.topic,'version',room.version,'messages',page,'removed',removed);
END $$;--> statement-breakpoint
-- Keep the shared receipt visible to older studio clients and the portal.
CREATE FUNCTION app.sync_thread_read() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 UPDATE public.messages m SET read_at=now() FROM app.message_details d
 WHERE d.workspace_id=NEW.workspace_id AND d.client_id=NEW.client_id AND d.seq<=NEW.seen
   AND m.workspace_id=d.workspace_id AND m.id=d.id AND m.sender='client' AND m.read_at IS NULL;
 RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER sync_thread_read AFTER INSERT OR UPDATE OF seen ON app.inbox_state
 FOR EACH ROW EXECUTE FUNCTION app.sync_thread_read();--> statement-breakpoint
-- Remove the redundant copy only after checking the migrated body and private attachment.
DO $$ BEGIN
 IF EXISTS (
   SELECT FROM app.messages_before_merge old LEFT JOIN app.messages m
    ON m.workspace_id=old.workspace_id AND m.client_id=old.client_id AND m.id=old.id::text
   WHERE m.id IS NULL OR m.body IS DISTINCT FROM old.body OR m.attachment IS DISTINCT FROM old.attachment
 ) THEN RAISE EXCEPTION 'incomplete chat migration'; END IF;
END $$;--> statement-breakpoint
DROP TABLE app.messages_before_merge;
