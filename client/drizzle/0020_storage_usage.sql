-- Bytes this workspace keeps in storage: project files plus chat attachments. For the Storage
-- meter in Settings → Subscription. Any active member may read the total; nothing else leaks.
CREATE FUNCTION app.storage_used() RETURNS bigint
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT CASE WHEN app.workspace_id() IS NULL THEN 0 ELSE
   coalesce((SELECT sum(size) FROM app.project_files WHERE workspace_id = app.workspace_id()), 0)
   + coalesce((SELECT sum(CASE WHEN attachment->>'size' ~ '^[0-9]{1,12}$' THEN (attachment->>'size')::bigint ELSE 0 END)
       FROM app.message_details WHERE workspace_id = app.workspace_id() AND attachment IS NOT NULL), 0)
 END::bigint
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.storage_used() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.storage_used() TO app_user;
