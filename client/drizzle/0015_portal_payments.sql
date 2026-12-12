-- Where the studio gets paid (Money → Methods) and its marketing (planned posts, review asks),
-- kept with the workspace like the other records. "marketing" falls to its own section.
CREATE OR REPLACE FUNCTION app.record_scope(b text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT CASE
 WHEN b IN ('profile','tickets','connections','automations') THEN m.user_id::text
 WHEN m.role='owner' OR (CASE b WHEN 'meetings' THEN 'clients' WHEN 'payments' THEN 'money' WHEN 'methods' THEN 'money'
   WHEN 'docs' THEN 'documents' WHEN 'counters' THEN 'documents' ELSE b END)=ANY(m.sections)
 THEN 'shared' END
 FROM public.members m WHERE m.user_id=app.user_id() AND m.status='active'
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION app.read_records() RETURNS SETOF app.records
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT r.* FROM app.records r WHERE workspace_id=app.workspace_id()
 AND (bucket,audience) IN (
   SELECT b,app.record_scope(b) FROM unnest(ARRAY['leads','docs','payments','counters','meetings','profile','tickets','connections','automations','methods','marketing']) AS b
 ) ORDER BY created DESC,id
$$;--> statement-breakpoint
-- A document saved before it had a portal recipient may be shared once; a recipient never changes.
CREATE OR REPLACE FUNCTION app.bind_recipient() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.bucket='docs' THEN
   IF TG_OP='INSERT' THEN NEW.recipient:=NEW.payload->>'clientId';
   ELSIF NEW.payload->>'clientId' IS DISTINCT FROM OLD.payload->>'clientId' THEN
     IF OLD.payload->>'clientId' IS NOT NULL THEN RAISE insufficient_privilege; END IF;
     NEW.recipient:=NEW.payload->>'clientId';
   END IF;
 END IF;
 RETURN NEW;
END $$;--> statement-breakpoint
-- The ways a client can pay the studio: never cards (those are the studio's own), only with "payments".
CREATE FUNCTION app.portal_methods(device text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE s record; result jsonb;
BEGIN
 SELECT * INTO s FROM app.device_state(device);
 IF s.status IS DISTINCT FROM 'approved' OR NOT coalesce('payments'=ANY(s.permissions),false) THEN RETURN '[]'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',m->>'id','kind',m->>'kind','label',m->>'label','detail',m->>'detail',
   'holder',m->>'holder','isDefault',coalesce((m->>'isDefault')::boolean,false))),'[]')
 INTO result FROM app.records r, jsonb_array_elements(CASE WHEN jsonb_typeof(r.payload)='array' THEN r.payload ELSE '[]' END) m
 WHERE r.workspace_id=s.workspace_id AND r.audience='shared' AND r.bucket='methods' AND r.id='single' AND m->>'kind' IN ('upi','bank','qr');
 RETURN result;
END $$;--> statement-breakpoint
-- Adds "paid": the client says an invoice is paid (how, a reference, an optional proof message).
-- The invoice stays open until the studio confirms it.
CREATE OR REPLACE FUNCTION app.portal_documents(device text, doc text DEFAULT NULL, op text DEFAULT NULL, note text DEFAULT '')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s record; d jsonb; stamp timestamptz:=clock_timestamp(); label text; result jsonb; claim jsonb;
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
     -- One "opened" line per document, not one per visit.
     IF d->>'stage'='viewed' THEN RETURN app.portal_documents(device); END IF;
     label:='Opened by client';
     d:=d||jsonb_build_object('stage','viewed','views',coalesce((d->>'views')::int,0)+1);
   ELSIF op='sign' AND (d->>'needsSignature')::boolean AND d->>'kind' IN ('contract','proposal','nda') AND length(trim(note)) BETWEEN 1 AND 150 THEN
     label:='Signed by '||trim(note);
     d:=d||jsonb_build_object('stage','signed','signedAt',stamp,'signedBy',trim(note));
   ELSIF op IN ('changes','decline') AND d->>'kind'<>'invoice' AND length(trim(note)) BETWEEN 1 AND 3000 THEN
     label:=CASE WHEN op='changes' THEN 'Asked for changes: “'||trim(note)||'”' ELSE 'Declined: “'||trim(note)||'”' END;
     d:=d||jsonb_build_object('stage',CASE WHEN op='changes' THEN 'changes' ELSE 'declined' END,'note',trim(note));
   ELSIF op='paid' AND d->>'kind'='invoice' THEN
     BEGIN claim:=note::jsonb; EXCEPTION WHEN others THEN RAISE insufficient_privilege; END;
     IF jsonb_typeof(claim) IS DISTINCT FROM 'object'
       OR coalesce(claim->>'via','') NOT IN ('upi','bank','netbanking','cash')
       OR length(coalesce(claim->>'method',''))>80 OR length(coalesce(claim->>'ref',''))>100
       OR coalesce(claim->>'proof','') !~ '^[A-Za-z0-9_-]{0,64}$' THEN RAISE insufficient_privilege; END IF;
     -- A proof must be a file this client sent in their own conversation.
     IF coalesce(claim->>'proof','')<>'' AND NOT EXISTS(SELECT FROM app.message_details WHERE workspace_id=s.workspace_id
       AND client_id=s.client_id AND id=claim->>'proof' AND identity_key='client' AND attachment IS NOT NULL) THEN RAISE insufficient_privilege; END IF;
     label:='Says it is paid';
     d:=d||jsonb_build_object('claim',jsonb_strip_nulls(jsonb_build_object('at',stamp,'via',claim->>'via',
       'method',nullif(trim(coalesce(claim->>'method','')),''),'ref',nullif(trim(coalesce(claim->>'ref','')),''),'proof',nullif(claim->>'proof',''))));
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
REVOKE ALL ON FUNCTION app.portal_methods(text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.portal_methods(text) TO app_user;
