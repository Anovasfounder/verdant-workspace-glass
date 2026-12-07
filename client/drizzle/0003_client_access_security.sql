-- Client access: a shared link plus freelancer approval of each device.
--
-- Clients have no Supabase account. A browser that opens a link becomes a pending device;
-- the freelancer allows or denies it (comparing a short code shown on both screens). An
-- allowed device holds a random cookie secret; only its SHA-256 is stored here.
-- Devices never touch tables directly: everything they can do is one of the SECURITY
-- DEFINER functions below, which check the device first and return client-safe fields only.

-- Workspaces remember the studio name clients see; ensure_workspace now keeps it current.
DROP FUNCTION app.ensure_workspace(text, text);--> statement-breakpoint
CREATE FUNCTION app.ensure_workspace(p_name text, p_email text, p_studio text) RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid uuid := app.user_id();
  ws uuid;
  nm text := left(coalesce(nullif(btrim(p_name), ''), 'Owner'), 200);
  em text := left(coalesce(btrim(p_email), ''), 320);
  st text := left(coalesce(btrim(p_studio), ''), 200);
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'app.user_id is not set' USING ERRCODE = '28000'; END IF;
  SELECT m.workspace_id INTO ws FROM public.members m WHERE m.user_id = uid;
  IF ws IS NULL THEN
    INSERT INTO public.workspaces (owner_user_id, studio) VALUES (uid, st)
      ON CONFLICT (owner_user_id) DO UPDATE SET owner_user_id = EXCLUDED.owner_user_id
      RETURNING id INTO ws;
    INSERT INTO public.members (workspace_id, id, user_id, name, email, role, title, sections, status, tint, joined_at)
      VALUES (ws, 'owner', uid, nm, em, 'owner', 'Owner',
              ARRAY['home','projects','chats','clients','leads','marketing','documents','money','tools','team'],
              'active', 'mint', current_date)
      ON CONFLICT DO NOTHING;
  ELSE
    UPDATE public.members SET name = nm, email = em
      WHERE workspace_id = ws AND user_id = uid AND (name IS DISTINCT FROM nm OR email IS DISTINCT FROM em);
  END IF;
  UPDATE public.workspaces SET studio = st WHERE id = ws AND owner_user_id = uid AND studio IS DISTINCT FROM st;
  RETURN ws;
END
$$;--> statement-breakpoint

-- The active link for a token, if the client's portal is switched on.
CREATE FUNCTION app.active_link(p_token_hash text, OUT workspace_id uuid, OUT link_id text, OUT client_id text, OUT company text, OUT studio text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT l.workspace_id, l.id, l.client_id, c.company, w.studio
  FROM public.client_links l
  JOIN public.clients c ON c.workspace_id = l.workspace_id AND c.id = l.client_id
  JOIN public.workspaces w ON w.id = l.workspace_id
  WHERE l.token_hash = p_token_hash AND l.revoked_at IS NULL
    AND coalesce((c.portal ->> 'enabled')::boolean, false)
$$;--> statement-breakpoint

-- Who a link is for, to greet the visitor before they ask for access.
CREATE FUNCTION app.link_info(p_token_hash text, OUT company text, OUT studio text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT company, studio FROM app.active_link(p_token_hash)
$$;--> statement-breakpoint

-- A browser asks for access through a link. At most 10 requests per link per hour.
CREATE FUNCTION app.request_device(p_token_hash text, p_device_id text, p_session_hash text, p_pair_code text, p_label text, p_place text)
RETURNS void LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  l record;
BEGIN
  SELECT * INTO l FROM app.active_link(p_token_hash);
  IF NOT FOUND OR l.link_id IS NULL THEN RAISE EXCEPTION 'link_inactive'; END IF;
  IF (SELECT count(*) FROM public.client_devices d WHERE d.link_id = l.link_id AND d.workspace_id = l.workspace_id AND d.created_at > now() - interval '1 hour') >= 10 THEN
    RAISE EXCEPTION 'too_many_requests';
  END IF;
  INSERT INTO public.client_devices (workspace_id, id, client_id, link_id, status, pair_code, session_hash, label, place, expires_at)
  VALUES (l.workspace_id, p_device_id, l.client_id, l.link_id, 'pending', p_pair_code, p_session_hash,
          left(coalesce(p_label, ''), 80), left(coalesce(p_place, ''), 80), now() + interval '15 minutes');
END
$$;--> statement-breakpoint

-- A device's state as its own browser sees it: pending (with the code), approved, denied,
-- expired (a request nobody answered in time) or ended (revoked, link reset, portal off).
-- Approved devices are kept alive for 90 days from their last visit.
CREATE FUNCTION app.device_state(p_session_hash text, OUT status text, OUT pair_code text, OUT company text, OUT studio text, OUT workspace_id uuid, OUT client_id text, OUT permissions text[])
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  d record;
BEGIN
  SELECT dv.*, c.company AS c_company, w.studio AS w_studio, c.portal AS c_portal,
         (l.revoked_at IS NULL) AS link_ok
    INTO d
  FROM public.client_devices dv
  JOIN public.client_links l ON l.workspace_id = dv.workspace_id AND l.id = dv.link_id
  JOIN public.clients c ON c.workspace_id = dv.workspace_id AND c.id = dv.client_id
  JOIN public.workspaces w ON w.id = dv.workspace_id
  WHERE dv.session_hash = p_session_hash;
  IF NOT FOUND THEN status := 'unknown'; RETURN; END IF;
  company := d.c_company; studio := d.w_studio;
  IF d.status = 'pending' THEN
    IF d.expires_at < now() THEN status := 'expired'; ELSE status := 'pending'; pair_code := d.pair_code; END IF;
    RETURN;
  END IF;
  IF d.status <> 'approved' THEN status := d.status::text; RETURN; END IF;
  IF d.expires_at < now() OR NOT d.link_ok OR NOT coalesce((d.c_portal ->> 'enabled')::boolean, false) THEN status := 'ended'; RETURN; END IF;
  status := 'approved';
  workspace_id := d.workspace_id;
  client_id := d.client_id;
  SELECT coalesce(array_agg(p), '{}') INTO permissions FROM jsonb_array_elements_text(coalesce(d.c_portal -> 'permissions', '[]'::jsonb)) p;
  IF d.last_seen_at IS NULL OR d.last_seen_at < now() - interval '10 minutes' THEN
    UPDATE public.client_devices SET last_seen_at = now(), expires_at = now() + interval '90 days'
      WHERE client_devices.workspace_id = d.workspace_id AND id = d.id;
  END IF;
END
$$;--> statement-breakpoint

-- Everything an approved device may see, as one JSON document: the client, the studio and,
-- with the "projects" permission, their projects. Money fields only with "payments".
-- Internal fields (notes, chat, rates, other clients, the team list) are never included.
CREATE FUNCTION app.client_view(p_session_hash text) RETURNS jsonb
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

REVOKE ALL ON FUNCTION app.ensure_workspace(text, text, text), app.active_link(text), app.link_info(text),
  app.request_device(text, text, text, text, text, text), app.device_state(text), app.client_view(text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.ensure_workspace(text, text, text), app.link_info(text),
  app.request_device(text, text, text, text, text, text), app.device_state(text), app.client_view(text) TO app_user;--> statement-breakpoint

-- Freelancer side: owners, admins, managers and sales (the people who manage clients) see
-- and manage links and devices in their own workspace.
GRANT SELECT, INSERT ON public.client_links TO app_user;--> statement-breakpoint
GRANT UPDATE (revoked_at) ON public.client_links TO app_user;--> statement-breakpoint
GRANT SELECT ON public.client_devices TO app_user;--> statement-breakpoint
GRANT UPDATE (status, pair_code, decided_by, decided_at, expires_at) ON public.client_devices TO app_user;--> statement-breakpoint

ALTER TABLE public.client_links ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.client_devices ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

CREATE POLICY client_links_select ON public.client_links FOR SELECT TO app_user
  USING (workspace_id = (SELECT app.workspace_id()) AND (SELECT app.has_role('owner', 'admin', 'manager', 'sales')));--> statement-breakpoint
CREATE POLICY client_links_insert ON public.client_links FOR INSERT TO app_user
  WITH CHECK (workspace_id = (SELECT app.workspace_id()) AND (SELECT app.has_role('owner', 'admin', 'manager', 'sales')));--> statement-breakpoint
CREATE POLICY client_links_update ON public.client_links FOR UPDATE TO app_user
  USING (workspace_id = (SELECT app.workspace_id()) AND (SELECT app.has_role('owner', 'admin', 'manager', 'sales')))
  WITH CHECK (workspace_id = (SELECT app.workspace_id()));--> statement-breakpoint
CREATE POLICY client_devices_select ON public.client_devices FOR SELECT TO app_user
  USING (workspace_id = (SELECT app.workspace_id()) AND (SELECT app.has_role('owner', 'admin', 'manager', 'sales')));--> statement-breakpoint
CREATE POLICY client_devices_update ON public.client_devices FOR UPDATE TO app_user
  USING (workspace_id = (SELECT app.workspace_id()) AND (SELECT app.has_role('owner', 'admin', 'manager', 'sales')))
  WITH CHECK (workspace_id = (SELECT app.workspace_id()));
