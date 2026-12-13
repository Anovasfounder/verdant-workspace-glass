-- Include the latest client message even after a studio reply or a read receipt.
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
   'pinned',coalesce(i.pinned,false),'last',last_msg,'lastIncoming',incoming_msg,
   'unread',(SELECT count(*) FROM app.messages m WHERE m.workspace_id=ws AND m.client_id=c.client_id AND m.author='client' AND m.seq>coalesce(i.seen,0))
 )), '{}') INTO result
 FROM app.conversations c LEFT JOIN app.inbox_state i ON i.workspace_id=ws AND i.client_id=c.client_id AND i.user_id=app.user_id()
 LEFT JOIN LATERAL (SELECT id,seq,CASE WHEN body LIKE 'e2e1.%' THEN body ELSE left(body,160) END AS text,kind,sent,done,
   (author='client') AS client,(author=app.user_id()::text) AS mine
 FROM app.messages m WHERE m.workspace_id=ws AND m.client_id=c.client_id ORDER BY seq DESC LIMIT 1) last_msg ON true
 LEFT JOIN LATERAL (SELECT id,seq,kind,sent FROM app.messages m WHERE m.workspace_id=ws AND m.client_id=c.client_id AND m.author='client' ORDER BY seq DESC LIMIT 1) incoming_msg ON true
 WHERE c.workspace_id=ws;
 RETURN result;
END $$;--> statement-breakpoint
