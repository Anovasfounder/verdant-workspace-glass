-- Security layer: the runtime role, helper functions, row-level security and grants.
--
-- How it works: every request runs as app_user inside one transaction that starts with
--   select set_config('app.user_id', '<verified Supabase user id>', true)
-- The policies below then limit every statement to that user's workspace and role.
-- The table owner (the migration role) is exempt from RLS; it is never used by the app.

-- Runtime role. Created without a password: set one in the Neon SQL editor with
--   ALTER ROLE app_user WITH LOGIN PASSWORD '<a long random password>';
-- Don't create it in the Neon console instead: console roles can bypass RLS.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'app_user') THEN
    CREATE ROLE app_user NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
END
$$;--> statement-breakpoint

CREATE SCHEMA IF NOT EXISTS app;--> statement-breakpoint
REVOKE ALL ON SCHEMA app FROM PUBLIC;--> statement-breakpoint

-- The Supabase user id this transaction acts for (null when unset).
CREATE FUNCTION app.user_id() RETURNS uuid
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT nullif(pg_catalog.current_setting('app.user_id', true), '')::uuid
$$;--> statement-breakpoint

-- The signed-in user's member row: workspace, member id and role. Runs as the owner so it
-- can read members without going through the members policies.
CREATE FUNCTION app.me(OUT workspace_id uuid, OUT member_id text, OUT role public.member_role)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT m.workspace_id, m.id, m.role FROM public.members m WHERE m.user_id = app.user_id()
$$;--> statement-breakpoint

CREATE FUNCTION app.workspace_id() RETURNS uuid
LANGUAGE sql STABLE SET search_path = '' AS $$ SELECT workspace_id FROM app.me() $$;--> statement-breakpoint

CREATE FUNCTION app.member_id() RETURNS text
LANGUAGE sql STABLE SET search_path = '' AS $$ SELECT member_id FROM app.me() $$;--> statement-breakpoint

CREATE FUNCTION app.has_role(VARIADIC roles public.member_role[]) RETURNS boolean
LANGUAGE sql STABLE SET search_path = '' AS $$ SELECT coalesce((SELECT role FROM app.me()) = ANY (roles), false) $$;--> statement-breakpoint

-- Is the signed-in member assigned to this project? (Owners, admins and finance see all.)
CREATE FUNCTION app.on_project(ws uuid, project text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.project_members pm
    WHERE pm.workspace_id = ws AND pm.project_id = project AND pm.member_id = app.member_id()
  )
$$;--> statement-breakpoint

-- Can the signed-in member see / edit this project? Mirrors canSeeProject / canEditProject in src/lib/access.ts.
CREATE FUNCTION app.can_see_project(ws uuid, project text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT ws = app.workspace_id() AND (app.has_role('owner', 'admin', 'finance') OR app.on_project(ws, project))
$$;--> statement-breakpoint

CREATE FUNCTION app.can_edit_project(ws uuid, project text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT ws = app.workspace_id() AND (
    app.has_role('owner', 'admin', 'manager')
    OR EXISTS (SELECT 1 FROM public.projects p WHERE p.workspace_id = ws AND p.id = project AND p.lead_member_id = app.member_id())
  )
$$;--> statement-breakpoint

-- First visit: create the workspace and its owner member; later visits keep the owner's
-- name and email in step with the Supabase profile. Safe to run on every page load.
CREATE FUNCTION app.ensure_workspace(p_name text, p_email text) RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid uuid := app.user_id();
  ws uuid;
  nm text := left(coalesce(nullif(btrim(p_name), ''), 'Owner'), 200);
  em text := left(coalesce(btrim(p_email), ''), 320);
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'app.user_id is not set' USING ERRCODE = '28000'; END IF;
  SELECT m.workspace_id INTO ws FROM public.members m WHERE m.user_id = uid;
  IF ws IS NULL THEN
    INSERT INTO public.workspaces (owner_user_id) VALUES (uid)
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
  RETURN ws;
END
$$;--> statement-breakpoint

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA app FROM PUBLIC;--> statement-breakpoint
GRANT USAGE ON SCHEMA app TO app_user;--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO app_user;--> statement-breakpoint
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app TO app_user;--> statement-breakpoint

-- updated_at stays honest without the app having to remember it.
CREATE FUNCTION app.touch_updated_at() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$ BEGIN NEW.updated_at := now(); RETURN NEW; END $$;--> statement-breakpoint
CREATE TRIGGER projects_touch BEFORE UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();--> statement-breakpoint
CREATE TRIGGER clients_touch BEFORE UPDATE ON public.clients FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();--> statement-breakpoint

-- Table privileges for the runtime role. Members: user_id, workspace_id and id can never be
-- written by the app, so nobody can attach a Supabase account to another workspace.
GRANT SELECT ON public.workspaces TO app_user;--> statement-breakpoint
GRANT SELECT, DELETE ON public.members TO app_user;--> statement-breakpoint
GRANT INSERT (workspace_id, id, name, email, role, title, sections, status, tint, joined_at) ON public.members TO app_user;--> statement-breakpoint
GRANT UPDATE (name, email, role, title, sections, status, tint, joined_at) ON public.members TO app_user;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON public.clients, public.client_updates, public.projects, public.project_requirements, public.project_members TO app_user;--> statement-breakpoint

ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.client_updates ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.project_requirements ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

-- workspaces: read your own; created only through app.ensure_workspace.
CREATE POLICY workspaces_select ON public.workspaces FOR SELECT TO app_user
  USING (id = (SELECT app.workspace_id()));--> statement-breakpoint

-- members: everyone in the workspace sees the team; owners and admins manage it. The owner row is untouchable.
CREATE POLICY members_select ON public.members FOR SELECT TO app_user
  USING (workspace_id = (SELECT app.workspace_id()));--> statement-breakpoint
CREATE POLICY members_insert ON public.members FOR INSERT TO app_user
  WITH CHECK (workspace_id = (SELECT app.workspace_id()) AND (SELECT app.has_role('owner', 'admin')) AND role <> 'owner' AND user_id IS NULL);--> statement-breakpoint
CREATE POLICY members_update ON public.members FOR UPDATE TO app_user
  USING (workspace_id = (SELECT app.workspace_id()) AND (SELECT app.has_role('owner', 'admin')) AND role <> 'owner')
  WITH CHECK (workspace_id = (SELECT app.workspace_id()) AND role <> 'owner');--> statement-breakpoint
CREATE POLICY members_delete ON public.members FOR DELETE TO app_user
  USING (workspace_id = (SELECT app.workspace_id()) AND (SELECT app.has_role('owner', 'admin')) AND role <> 'owner');--> statement-breakpoint

-- clients: the workspace reads; owners, admins, managers and sales write; owners and admins delete.
CREATE POLICY clients_select ON public.clients FOR SELECT TO app_user
  USING (workspace_id = (SELECT app.workspace_id()));--> statement-breakpoint
CREATE POLICY clients_insert ON public.clients FOR INSERT TO app_user
  WITH CHECK (workspace_id = (SELECT app.workspace_id()) AND (SELECT app.has_role('owner', 'admin', 'manager', 'sales')));--> statement-breakpoint
CREATE POLICY clients_update ON public.clients FOR UPDATE TO app_user
  USING (workspace_id = (SELECT app.workspace_id()) AND (SELECT app.has_role('owner', 'admin', 'manager', 'sales')))
  WITH CHECK (workspace_id = (SELECT app.workspace_id()));--> statement-breakpoint
CREATE POLICY clients_delete ON public.clients FOR DELETE TO app_user
  USING (workspace_id = (SELECT app.workspace_id()) AND (SELECT app.has_role('owner', 'admin')));--> statement-breakpoint

CREATE POLICY client_updates_select ON public.client_updates FOR SELECT TO app_user
  USING (workspace_id = (SELECT app.workspace_id()));--> statement-breakpoint
CREATE POLICY client_updates_insert ON public.client_updates FOR INSERT TO app_user
  WITH CHECK (workspace_id = (SELECT app.workspace_id()) AND (SELECT app.has_role('owner', 'admin', 'manager', 'sales')));--> statement-breakpoint
CREATE POLICY client_updates_delete ON public.client_updates FOR DELETE TO app_user
  USING (workspace_id = (SELECT app.workspace_id()) AND (SELECT app.has_role('owner', 'admin')));--> statement-breakpoint

-- projects: all of them for owners, admins and finance, else only assigned ones.
-- Owners, admins and managers create; they and the project lead edit; owners and admins delete.
CREATE POLICY projects_select ON public.projects FOR SELECT TO app_user
  USING (workspace_id = (SELECT app.workspace_id()) AND ((SELECT app.has_role('owner', 'admin', 'finance')) OR app.on_project(workspace_id, id)));--> statement-breakpoint
CREATE POLICY projects_insert ON public.projects FOR INSERT TO app_user
  WITH CHECK (workspace_id = (SELECT app.workspace_id()) AND (SELECT app.has_role('owner', 'admin', 'manager')));--> statement-breakpoint
CREATE POLICY projects_update ON public.projects FOR UPDATE TO app_user
  USING (workspace_id = (SELECT app.workspace_id()) AND ((SELECT app.has_role('owner', 'admin', 'manager')) OR lead_member_id = (SELECT app.member_id())))
  WITH CHECK (workspace_id = (SELECT app.workspace_id()));--> statement-breakpoint
CREATE POLICY projects_delete ON public.projects FOR DELETE TO app_user
  USING (workspace_id = (SELECT app.workspace_id()) AND (SELECT app.has_role('owner', 'admin')));--> statement-breakpoint

CREATE POLICY project_requirements_select ON public.project_requirements FOR SELECT TO app_user
  USING (app.can_see_project(workspace_id, project_id));--> statement-breakpoint
CREATE POLICY project_requirements_insert ON public.project_requirements FOR INSERT TO app_user
  WITH CHECK (app.can_edit_project(workspace_id, project_id));--> statement-breakpoint
CREATE POLICY project_requirements_update ON public.project_requirements FOR UPDATE TO app_user
  USING (app.can_edit_project(workspace_id, project_id)) WITH CHECK (app.can_edit_project(workspace_id, project_id));--> statement-breakpoint
CREATE POLICY project_requirements_delete ON public.project_requirements FOR DELETE TO app_user
  USING (app.can_edit_project(workspace_id, project_id));--> statement-breakpoint

-- project_members: the workspace sees who is on what; owners, admins and managers assign.
CREATE POLICY project_members_select ON public.project_members FOR SELECT TO app_user
  USING (workspace_id = (SELECT app.workspace_id()));--> statement-breakpoint
CREATE POLICY project_members_insert ON public.project_members FOR INSERT TO app_user
  WITH CHECK (workspace_id = (SELECT app.workspace_id()) AND (SELECT app.has_role('owner', 'admin', 'manager')));--> statement-breakpoint
CREATE POLICY project_members_delete ON public.project_members FOR DELETE TO app_user
  USING (workspace_id = (SELECT app.workspace_id()) AND (SELECT app.has_role('owner', 'admin', 'manager')));
