ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "stage_details" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint

-- Stage details contain only the status, progress and tasks shared with the client.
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
      WHERE p.workspace_id = s.workspace_id AND p.client_id = s.client_id AND p.archived_at IS NULL
    ), '[]'::jsonb) ELSE '[]'::jsonb END
  );
END
$$;--> statement-breakpoint
