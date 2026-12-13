-- Project files in object storage (Cloudflare R2). The database keeps the details and the private
-- object key; files never pass through the app server. Only the app.* functions below reach the
-- tables (no grants): the studio through app.project_files, a client device through app.portal_files.

-- "Share in the client portal": a project the studio keeps private never reaches a client device.
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS portal_shared boolean NOT NULL DEFAULT true;--> statement-breakpoint

-- status: private (studio only), shared (client can download), review (client asked to approve),
-- approved / changes (the client's answer, with `note` for changes).
CREATE TABLE app.project_files (
  workspace_id uuid NOT NULL,
  project_id text NOT NULL,
  id uuid NOT NULL,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 240),
  size bigint NOT NULL CHECK (size BETWEEN 1 AND 524288000),
  mime text NOT NULL DEFAULT '' CHECK (length(mime) <= 120),
  kind text NOT NULL CHECK (kind IN ('proposal','contract','nda','brief','design','other')),
  object_key text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'private' CHECK (status IN ('private','shared','review','approved','changes')),
  note text CHECK (length(note) <= 3000),
  uploaded_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  PRIMARY KEY (workspace_id, id),
  FOREIGN KEY (workspace_id, project_id) REFERENCES public.projects(workspace_id, id) ON DELETE CASCADE
);--> statement-breakpoint
CREATE INDEX project_files_project_idx ON app.project_files (workspace_id, project_id, created_at DESC);--> statement-breakpoint
ALTER TABLE app.project_files ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

-- Objects to delete from storage: every removed file row lands here (also when its project is
-- deleted), and the server empties it after the change.
CREATE TABLE app.storage_trash (
  workspace_id uuid NOT NULL,
  object_key text PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now()
);--> statement-breakpoint
ALTER TABLE app.storage_trash ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE FUNCTION app.trash_project_file() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 INSERT INTO app.storage_trash(workspace_id, object_key) VALUES (OLD.workspace_id, OLD.object_key) ON CONFLICT DO NOTHING;
 RETURN OLD;
END $$;--> statement-breakpoint
CREATE TRIGGER project_files_trash AFTER DELETE ON app.project_files FOR EACH ROW EXECUTE FUNCTION app.trash_project_file();--> statement-breakpoint

-- Hands the server up to 200 keys of this workspace to delete from storage, and forgets them.
CREATE FUNCTION app.take_trash() RETURNS text[]
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path='' AS $$
 WITH gone AS (
   DELETE FROM app.storage_trash WHERE object_key IN (
     SELECT object_key FROM app.storage_trash WHERE workspace_id = app.workspace_id() ORDER BY at LIMIT 200
   ) RETURNING object_key
 ) SELECT coalesce(array_agg(object_key), '{}') FROM gone
$$;--> statement-breakpoint

-- The studio's side. Everyone who can see the project lists, uploads, downloads and changes who
-- sees a file; removing one takes its uploader or someone who can edit the project, and only
-- they show or hide the whole project in the portal.
CREATE FUNCTION app.project_files(cmd jsonb) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE ws uuid := app.workspace_id(); pid text := cmd->>'project'; op text := cmd->>'op'; fid uuid; f app.project_files; edit boolean; shared boolean;
BEGIN
 IF ws IS NULL OR pid IS NULL OR NOT app.can_see_project(ws, pid) THEN RAISE insufficient_privilege; END IF;
 SELECT p.portal_shared INTO shared FROM public.projects p WHERE p.workspace_id = ws AND p.id = pid;
 IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
 edit := app.can_edit_project(ws, pid);
 IF op <> 'list' AND op <> 'portal' THEN fid := (cmd->>'id')::uuid; END IF;
 IF op = 'add' THEN
   IF coalesce(cmd->>'status','private') NOT IN ('private','shared','review') THEN RAISE insufficient_privilege; END IF;
   INSERT INTO app.project_files(workspace_id, project_id, id, name, size, mime, kind, object_key, status, uploaded_by)
   VALUES (ws, pid, fid, cmd->>'name', (cmd->>'size')::bigint, coalesce(cmd->>'mime',''), cmd->>'kind', cmd->>'key',
           coalesce(cmd->>'status','private'), app.member_id());
 ELSIF op = 'status' THEN
   IF cmd->>'status' NOT IN ('private','shared','review') THEN RAISE insufficient_privilege; END IF;
   UPDATE app.project_files SET status = cmd->>'status', note = NULL, decided_at = NULL
   WHERE workspace_id = ws AND project_id = pid AND id = fid;
   IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
 ELSIF op = 'remove' THEN
   DELETE FROM app.project_files WHERE workspace_id = ws AND project_id = pid AND id = fid
     AND (edit OR uploaded_by IS NOT DISTINCT FROM app.member_id());
   IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
 ELSIF op = 'key' THEN
   SELECT * INTO f FROM app.project_files WHERE workspace_id = ws AND project_id = pid AND id = fid;
   IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
   RETURN jsonb_build_object('key', f.object_key, 'name', f.name, 'mime', f.mime);
 ELSIF op = 'portal' THEN
   IF NOT edit THEN RAISE insufficient_privilege; END IF;
   shared := (cmd->>'shared')::boolean;
   UPDATE public.projects SET portal_shared = shared WHERE workspace_id = ws AND id = pid;
 ELSIF op <> 'list' THEN RAISE insufficient_privilege;
 END IF;
 RETURN jsonb_build_object('shared', shared, 'canEdit', edit, 'me', app.member_id(), 'files', coalesce((
   SELECT jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'size', x.size, 'mime', x.mime, 'kind', x.kind,
     'status', x.status, 'note', x.note, 'uploadedBy', x.uploaded_by,
     'uploader', (SELECT m.name FROM public.members m WHERE m.workspace_id = ws AND m.id = x.uploaded_by),
     'createdAt', x.created_at, 'decidedAt', x.decided_at) ORDER BY x.created_at DESC)
   FROM app.project_files x WHERE x.workspace_id = ws AND x.project_id = pid), '[]'::jsonb));
END $$;--> statement-breakpoint

-- The client's side (device link, "projects" permission): files the studio shared on projects it
-- shows in the portal. A file sent for approval can be approved or sent back with a note, once;
-- the studio sees the answer on the file and in the client's updates.
CREATE FUNCTION app.portal_files(device text, op text DEFAULT NULL, file uuid DEFAULT NULL, answer text DEFAULT '')
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE s record; f app.project_files; label text;
BEGIN
 SELECT * INTO s FROM app.device_state(device);
 IF s.status IS DISTINCT FROM 'approved' OR NOT coalesce('projects' = ANY (s.permissions), false) THEN
   IF op IS NULL THEN RETURN '[]'; END IF;
   RAISE insufficient_privilege;
 END IF;
 IF op IS NOT NULL THEN
   SELECT x.* INTO f FROM app.project_files x JOIN public.projects p ON p.workspace_id = x.workspace_id AND p.id = x.project_id
   WHERE x.workspace_id = s.workspace_id AND x.id = file AND p.client_id = s.client_id
     AND p.portal_shared AND p.archived_at IS NULL AND x.status <> 'private'
   FOR UPDATE OF x;
   IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
   IF op = 'key' THEN RETURN jsonb_build_object('key', f.object_key, 'name', f.name, 'mime', f.mime); END IF;
   IF op = 'approve' AND f.status = 'review' THEN
     UPDATE app.project_files SET status = 'approved', note = NULL, decided_at = now() WHERE workspace_id = f.workspace_id AND id = f.id;
     label := 'Approved ' || f.name;
   ELSIF op = 'changes' AND f.status = 'review' AND length(trim(answer)) BETWEEN 1 AND 3000 THEN
     UPDATE app.project_files SET status = 'changes', note = trim(answer), decided_at = now() WHERE workspace_id = f.workspace_id AND id = f.id;
     label := 'Asked for changes on ' || f.name;
   ELSE RAISE insufficient_privilege;
   END IF;
   INSERT INTO public.client_updates(workspace_id, id, client_id, text, kind)
   VALUES (s.workspace_id, 'file-' || gen_random_uuid(), s.client_id, left(label, 300), 'project');
 END IF;
 RETURN coalesce((
   SELECT jsonb_agg(jsonb_build_object('id', x.id, 'projectId', x.project_id, 'project', p.name, 'name', x.name, 'size', x.size,
     'mime', x.mime, 'kind', x.kind, 'status', x.status, 'note', x.note, 'createdAt', x.created_at, 'decidedAt', x.decided_at)
     ORDER BY x.created_at DESC)
   FROM app.project_files x JOIN public.projects p ON p.workspace_id = x.workspace_id AND p.id = x.project_id
   WHERE x.workspace_id = s.workspace_id AND p.client_id = s.client_id AND p.portal_shared AND p.archived_at IS NULL
     AND x.status <> 'private'), '[]'::jsonb);
END $$;--> statement-breakpoint

-- As in 0008, plus: projects the studio keeps out of the portal are left out.
CREATE OR REPLACE FUNCTION app.client_view(p_session_hash text) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  s record;
  pays boolean;
BEGIN
  SELECT * INTO s FROM app.device_state(p_session_hash);
  IF s.status IS DISTINCT FROM 'approved' THEN RETURN NULL; END IF;
  pays := 'payments' = ANY (s.permissions);
  RETURN jsonb_build_object(
    'studio', s.studio,
    'permissions', to_jsonb(s.permissions),
    'client', (SELECT jsonb_build_object('id', c.id, 'name', c.name, 'company', c.company, 'email', c.email)
               FROM public.clients c WHERE c.workspace_id = s.workspace_id AND c.id = s.client_id),
    'projects', CASE WHEN 'projects' = ANY (s.permissions) THEN coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'type', p.type, 'status', p.status, 'stage', p.stage, 'progress', p.progress,
        'startDate', p.start_date, 'dueDate', p.due_date, 'createdAt', p.created_at,
        'deliverables', to_jsonb(p.deliverables),
        'stageDetails', p.stage_details,
        'revisions', coalesce((p.commitments ->> 'revisions')::int, 0),
        'revisionsUsed', coalesce((p.commitments ->> 'revisionsUsed')::int, 0),
        'lead', (SELECT m.name FROM public.members m WHERE m.workspace_id = p.workspace_id AND m.id = p.lead_member_id),
        'requirements', coalesce((SELECT jsonb_agg(jsonb_build_object('text', r.text, 'done', r.done) ORDER BY r.position, r.id)
                                  FROM public.project_requirements r WHERE r.workspace_id = p.workspace_id AND r.project_id = p.id), '[]'::jsonb),
        'quote', CASE WHEN pays THEN p.quote END,
        'milestones', CASE WHEN pays THEN p.milestones END,
        'paymentTerms', CASE WHEN pays THEN p.payment_terms END
      ) ORDER BY p.created_at DESC)
      FROM public.projects p
      WHERE p.workspace_id = s.workspace_id AND p.client_id = s.client_id AND p.archived_at IS NULL AND p.portal_shared
    ), '[]'::jsonb) ELSE '[]'::jsonb END
  );
END
$$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.trash_project_file() FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.take_trash() FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.project_files(jsonb) FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.portal_files(text, text, uuid, text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.take_trash() TO app_user;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.project_files(jsonb) TO app_user;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.portal_files(text, text, uuid, text) TO app_user;
