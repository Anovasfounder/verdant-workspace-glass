-- A deleted client cannot pass their documents to a new client reusing the id.
ALTER TABLE app.records ADD COLUMN recipient text,
 ADD FOREIGN KEY(workspace_id,recipient) REFERENCES public.clients(workspace_id,id) ON DELETE SET NULL (recipient);--> statement-breakpoint
CREATE INDEX records_recipient ON app.records(workspace_id,recipient) WHERE recipient IS NOT NULL;--> statement-breakpoint
CREATE FUNCTION app.bind_recipient() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.bucket='docs' THEN
   IF TG_OP='INSERT' THEN NEW.recipient:=NEW.payload->>'clientId';
   ELSIF NEW.payload->>'clientId' IS DISTINCT FROM OLD.payload->>'clientId' THEN
     RAISE insufficient_privilege;
   END IF;
 END IF;
 RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER bind_recipient BEFORE INSERT OR UPDATE OF payload ON app.records
FOR EACH ROW EXECUTE FUNCTION app.bind_recipient();--> statement-breakpoint
CREATE FUNCTION app.portal_documents(device text, doc text DEFAULT NULL, op text DEFAULT NULL, note text DEFAULT '')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s record; d jsonb; stamp timestamptz:=clock_timestamp(); label text; result jsonb;
BEGIN
 SELECT * INTO s FROM app.device_state(device);
 IF s.status IS DISTINCT FROM 'approved' THEN RETURN '[]'; END IF;
 IF doc IS NOT NULL THEN
   SELECT payload INTO d FROM app.records WHERE workspace_id=s.workspace_id AND audience='shared'
     AND bucket='docs' AND id=doc AND recipient=s.client_id
     AND (CASE WHEN payload->>'kind' IN ('invoice','receipt') THEN 'payments' ELSE 'documents' END)=ANY(s.permissions)
     AND payload->>'stage' IN ('sent','viewed') FOR UPDATE;
   IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
   IF op='view' THEN
     label:='Opened by client';
     d:=d||jsonb_build_object('stage','viewed','views',(d->>'views')::int+1);
   ELSIF op='sign' AND (d->>'needsSignature')::boolean AND d->>'kind' IN ('contract','proposal','nda') AND length(trim(note)) BETWEEN 1 AND 150 THEN
     label:='Signed by '||trim(note);
     d:=d||jsonb_build_object('stage','signed','signedAt',stamp,'signedBy',trim(note));
   ELSIF op IN ('changes','decline') AND length(trim(note)) BETWEEN 1 AND 3000 THEN
     label:=CASE WHEN op='changes' THEN 'Requested changes' ELSE 'Declined' END;
     d:=d||jsonb_build_object('stage',CASE WHEN op='changes' THEN 'changes' ELSE 'declined' END,'note',trim(note));
   ELSE RAISE insufficient_privilege;
   END IF;
   UPDATE app.records SET revision=gen_random_uuid(),payload=d||jsonb_build_object('history',
     (d->'history')||jsonb_build_array(jsonb_build_object('who','client','at',stamp,'text',label)))
     WHERE workspace_id=s.workspace_id AND audience='shared' AND bucket='docs' AND id=doc;
 END IF;
 SELECT coalesce(jsonb_agg((payload-'leadId')||jsonb_build_object('client',s.company) ORDER BY created DESC),'[]')
 INTO result FROM app.records WHERE workspace_id=s.workspace_id AND audience='shared' AND bucket='docs'
   AND recipient=s.client_id AND payload->>'stage' NOT IN ('draft','void')
   AND (CASE WHEN payload->>'kind' IN ('invoice','receipt') THEN 'payments' ELSE 'documents' END)=ANY(s.permissions);
 RETURN result;
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.portal_documents(text,text,text,text),app.bind_recipient() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.portal_documents(text,text,text,text) TO app_user;
