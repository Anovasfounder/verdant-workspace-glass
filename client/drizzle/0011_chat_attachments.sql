-- Only the authenticated file lookup exposes the private storage key to the server.
ALTER TABLE app.messages ADD COLUMN attachment jsonb;--> statement-breakpoint
CREATE OR REPLACE FUNCTION app.chat(cid text, device text, cmd jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE ws uuid; sender text; s record; room app.conversations; mid uuid:=(cmd->>'id')::uuid; op text:=cmd->>'op'; page jsonb; removed text;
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
 IF op='prepare' THEN RETURN jsonb_build_object('topic',room.topic); END IF;
 IF op='file' THEN
   SELECT attachment INTO page FROM app.messages WHERE workspace_id=ws AND client_id=cid AND id=mid;
   IF page IS NULL THEN RAISE insufficient_privilege; END IF;
   RETURN page;
 END IF;
 IF op IN ('send','edit','delete','resolve') THEN
   UPDATE app.conversations SET version=version+1 WHERE workspace_id=ws AND client_id=cid RETURNING * INTO room;
   IF op='send' THEN
     INSERT INTO app.messages(workspace_id,client_id,id,seq,author,body,kind,attachment)
     VALUES(ws,cid,mid,room.version,sender,cmd->>'text',cmd->>'kind',cmd->'attachment') ON CONFLICT(workspace_id,client_id,id) DO NOTHING;
   ELSIF op='resolve' AND device IS NULL THEN
     UPDATE app.messages SET done=(cmd->>'done')::boolean WHERE workspace_id=ws AND client_id=cid AND id=mid AND kind='revision';
   ELSIF op='edit' THEN
     UPDATE app.messages SET body=cmd->>'text' WHERE workspace_id=ws AND client_id=cid AND id=mid AND author=sender;
   ELSIF op='delete' THEN
     DELETE FROM app.messages WHERE workspace_id=ws AND client_id=cid AND id=mid AND author=sender RETURNING attachment->>'path' INTO removed;
   ELSE RAISE insufficient_privilege;
   END IF;
   IF NOT FOUND AND op<>'send' THEN RAISE insufficient_privilege; END IF;
 END IF;
 IF op='read' AND (cmd->>'version')::bigint=room.version THEN RETURN jsonb_build_object('topic',room.topic,'version',room.version); END IF;
 SELECT coalesce(jsonb_agg(t ORDER BY t.seq),'[]') INTO page FROM (
   SELECT id,seq,body AS text,kind,sent,done,(author='client') AS client,(author=sender) AS mine,attachment-'path' AS attachment FROM app.messages
   WHERE workspace_id=ws AND client_id=cid AND seq<coalesce((cmd->>'before')::bigint,9223372036854775807)
   ORDER BY seq DESC LIMIT 50
 ) t;
 RETURN jsonb_build_object('topic',room.topic,'version',room.version,'messages',page,'removed',removed);
END $$;--> statement-breakpoint
