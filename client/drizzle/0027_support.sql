-- Keep bytes out of workspace snapshots and founder inbox responses.
CREATE TABLE app.support_files (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL,
  audience text NOT NULL,
  bucket text NOT NULL DEFAULT 'tickets' CHECK (bucket='tickets'),
  ticket_id text NOT NULL,
  filename text NOT NULL,
  content bytea NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 3145728),
  UNIQUE(workspace_id,audience,ticket_id),
  FOREIGN KEY(workspace_id,audience,bucket,ticket_id)
    REFERENCES app.records(workspace_id,audience,bucket,id) ON DELETE CASCADE
);--> statement-breakpoint
ALTER TABLE app.support_files ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

CREATE FUNCTION app.create_support(p jsonb, data text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE ws uuid := app.workspace_id(); me text := app.record_scope('tickets');
BEGIN
 IF ws IS NULL OR me IS NULL THEN RAISE insufficient_privilege; END IF;
 INSERT INTO app.records(workspace_id,audience,bucket,id,payload) VALUES(ws,me,'tickets',p->>'id',p);
 IF data IS NOT NULL THEN
   INSERT INTO app.support_files(id,workspace_id,audience,ticket_id,filename,content)
   VALUES((p#>>'{attachment,id}')::uuid,ws,me,p->>'id',p#>>'{attachment,name}',decode(data,'base64'));
 END IF;
END $$;--> statement-breakpoint

CREATE FUNCTION app.support_file(file_id uuid) RETURNS TABLE(filename text, data text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT f.filename,encode(f.content,'base64') FROM app.support_files f
 WHERE f.id=file_id AND (app.is_founder() OR
   (f.workspace_id=app.workspace_id() AND f.audience=app.record_scope('tickets')))
$$;--> statement-breakpoint

-- A resolved conversation can be reopened by replying. Older sender-closed tickets stay closed.
CREATE FUNCTION app.finish_support(ticket text, discard boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE ws uuid := app.workspace_id(); me text := app.record_scope('tickets'); closed boolean;
BEGIN
 SELECT payload->>'status'='closed' INTO closed FROM app.records
 WHERE workspace_id=ws AND audience=me AND bucket='tickets' AND id=ticket FOR UPDATE;
 IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
 IF discard THEN
   IF NOT coalesce(closed,false) AND NOT EXISTS (SELECT FROM app.support_state
     WHERE workspace_id=ws AND audience=me AND ticket_id=ticket AND status='resolved')
     THEN RAISE insufficient_privilege; END IF;
   DELETE FROM app.support_messages WHERE workspace_id=ws AND audience=me AND ticket_id=ticket;
   DELETE FROM app.support_state WHERE workspace_id=ws AND audience=me AND ticket_id=ticket;
   DELETE FROM app.records WHERE workspace_id=ws AND audience=me AND bucket='tickets' AND id=ticket;
 ELSE
   INSERT INTO app.support_state(workspace_id,audience,ticket_id,status) VALUES(ws,me,ticket,'resolved')
     ON CONFLICT(workspace_id,audience,ticket_id) DO UPDATE SET status='resolved';
 END IF;
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.create_support(jsonb,text),app.support_file(uuid),app.finish_support(text,boolean) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.create_support(jsonb,text),app.support_file(uuid),app.finish_support(text,boolean) TO app_user;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.founder_tickets() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT app.is_founder() THEN RAISE insufficient_privilege; END IF;
 RETURN (
   SELECT coalesce(jsonb_agg(jsonb_build_object(
     'workspace', r.workspace_id, 'audience', r.audience, 'id', r.id,
     'studio', coalesce(nullif(w.brand_name, ''), nullif(w.studio, ''), o.name, 'Unnamed'),
     'person', coalesce(m.name, o.name, ''), 'email', coalesce(m.email, o.email, ''),
     'closedBySender', r.payload->>'status'='closed', 'issue', r.payload->>'issue', 'attachment', r.payload->'attachment',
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

CREATE OR REPLACE FUNCTION app.my_support() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_object_agg(r.id, jsonb_build_object(
   'ticket', r.payload, 'status', CASE WHEN r.payload->>'status'='closed' THEN 'resolved' ELSE coalesce(s.status,'open') END,
   'messages', (SELECT coalesce(jsonb_agg(jsonb_build_object('founder', x.from_founder, 'body', x.body, 'at', x.created) ORDER BY x.created), '[]')
      FROM app.support_messages x WHERE x.workspace_id = r.workspace_id AND x.audience = r.audience AND x.ticket_id = r.id AND NOT x.note)
 )), '{}')
 FROM app.records r
 LEFT JOIN app.support_state s ON s.workspace_id = r.workspace_id AND s.audience = r.audience AND s.ticket_id = r.id
 WHERE r.bucket = 'tickets' AND r.workspace_id = app.workspace_id() AND r.audience = app.user_id()::text
$$;--> statement-breakpoint
