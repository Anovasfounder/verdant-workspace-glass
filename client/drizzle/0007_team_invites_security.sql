-- Teammates sign in: invite links that attach a Supabase account to a member row.
--
-- An owner or admin adds a member in Team (a row with no user_id), then makes an invite link
-- /join/<token>. Whoever opens it signs in or creates an account; app.accept_invite then sets
-- members.user_id to that account, but only when the account's verified email (checked by the
-- server against Supabase) matches the member's email. From then on app.me() finds them and
-- the policies in 0001_security.sql apply their role.
--
-- Nobody writes members.user_id directly: app_user has never had that column grant, and the
-- only way to set it is app.accept_invite below. Membership status follows the same rule: a
-- member becomes "active" only by accepting, never because someone ticked a box.

-- Status is decided by accepting an invite, not by the app.
REVOKE UPDATE (status) ON public.members FROM app_user;--> statement-breakpoint
DROP POLICY members_insert ON public.members;--> statement-breakpoint
CREATE POLICY members_insert ON public.members FOR INSERT TO app_user
  WITH CHECK (workspace_id = (SELECT app.workspace_id()) AND (SELECT app.has_role('owner', 'admin')) AND role <> 'owner' AND user_id IS NULL AND status = 'invited');--> statement-breakpoint

-- What the join page shows before anyone signs in. The token is 256 random bits, so whoever
-- holds it is the person it was sent to; showing them the invited email is fine.
-- state: open | used | expired | revoked.
CREATE FUNCTION app.invite_info(p_token_hash text,
  OUT studio text, OUT member_name text, OUT member_email text, OUT member_role text, OUT inviter text, OUT state text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT w.studio, m.name, m.email, m.role::text,
    (SELECT o.name FROM public.members o WHERE o.workspace_id = i.workspace_id AND o.user_id = i.created_by),
    CASE
      WHEN i.accepted_at IS NOT NULL OR m.user_id IS NOT NULL THEN 'used'
      WHEN i.revoked_at IS NOT NULL THEN 'revoked'
      WHEN i.expires_at <= now() THEN 'expired'
      ELSE 'open'
    END
  FROM public.member_invites i
  JOIN public.members m ON m.workspace_id = i.workspace_id AND m.id = i.member_id
  JOIN public.workspaces w ON w.id = i.workspace_id
  WHERE i.token_hash = p_token_hash
$$;--> statement-breakpoint

-- The signed-in user (app.user_id) accepts an invite. p_email is their email as Supabase
-- verified it (the server passes it only after checking email_confirmed_at).
-- Errors: not_signed_in, invite_inactive, wrong_email, already_member, has_workspace.
-- A user who already owns an untouched workspace (no clients, projects or teammates: what a
-- first visit to / creates by itself) gives it up to join; anything with data is kept and
-- the invite is refused.
CREATE FUNCTION app.accept_invite(p_token_hash text, p_email text, OUT joined_studio text, OUT joined_member text)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid uuid := app.user_id();
  inv record;
  cur record;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not_signed_in'; END IF;

  SELECT i.workspace_id AS ws, i.id AS invite_id, i.member_id AS mid, m.email AS m_email, w.studio AS w_studio
    INTO inv
  FROM public.member_invites i
  JOIN public.members m ON m.workspace_id = i.workspace_id AND m.id = i.member_id
  JOIN public.workspaces w ON w.id = i.workspace_id
  WHERE i.token_hash = p_token_hash AND i.accepted_at IS NULL AND i.revoked_at IS NULL
    AND i.expires_at > now() AND m.user_id IS NULL AND m.role <> 'owner'
  FOR UPDATE OF i, m;

  IF NOT FOUND THEN
    -- Opened again by the person who already accepted it: just let them in.
    SELECT w.studio, m.id INTO joined_studio, joined_member
    FROM public.member_invites i
    JOIN public.members m ON m.workspace_id = i.workspace_id AND m.id = i.member_id
    JOIN public.workspaces w ON w.id = i.workspace_id
    WHERE i.token_hash = p_token_hash AND m.user_id = uid;
    IF FOUND THEN RETURN; END IF;
    RAISE EXCEPTION 'invite_inactive';
  END IF;

  IF lower(btrim(inv.m_email)) IS DISTINCT FROM lower(btrim(coalesce(p_email, ''))) THEN
    RAISE EXCEPTION 'wrong_email';
  END IF;

  SELECT m.workspace_id AS ws, m.role INTO cur FROM public.members m WHERE m.user_id = uid;
  IF FOUND THEN
    IF cur.ws = inv.ws THEN RAISE EXCEPTION 'already_member'; END IF;
    IF cur.role <> 'owner'
      OR EXISTS (SELECT 1 FROM public.clients c WHERE c.workspace_id = cur.ws)
      OR EXISTS (SELECT 1 FROM public.projects p WHERE p.workspace_id = cur.ws)
      OR EXISTS (SELECT 1 FROM public.members o WHERE o.workspace_id = cur.ws AND o.user_id IS DISTINCT FROM uid)
    THEN
      RAISE EXCEPTION 'has_workspace';
    END IF;
    DELETE FROM public.workspaces w WHERE w.id = cur.ws AND w.owner_user_id = uid;
  END IF;

  UPDATE public.members m SET user_id = uid, status = 'active', joined_at = current_date
    WHERE m.workspace_id = inv.ws AND m.id = inv.mid;
  UPDATE public.member_invites i SET accepted_at = now(), accepted_by = uid
    WHERE i.workspace_id = inv.ws AND i.id = inv.invite_id;
  UPDATE public.member_invites i SET revoked_at = now()
    WHERE i.workspace_id = inv.ws AND i.member_id = inv.mid AND i.id <> inv.invite_id AND i.accepted_at IS NULL AND i.revoked_at IS NULL;

  joined_studio := inv.w_studio;
  joined_member := inv.mid;
END
$$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.invite_info(text), app.accept_invite(text, text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.invite_info(text), app.accept_invite(text, text) TO app_user;--> statement-breakpoint

-- Owners and admins see and manage invite links in their own workspace, and only for members
-- who haven't joined yet.
GRANT SELECT, INSERT ON public.member_invites TO app_user;--> statement-breakpoint
GRANT UPDATE (revoked_at) ON public.member_invites TO app_user;--> statement-breakpoint
ALTER TABLE public.member_invites ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY member_invites_select ON public.member_invites FOR SELECT TO app_user
  USING (workspace_id = (SELECT app.workspace_id()) AND (SELECT app.has_role('owner', 'admin')));--> statement-breakpoint
CREATE POLICY member_invites_insert ON public.member_invites FOR INSERT TO app_user
  WITH CHECK (
    workspace_id = (SELECT app.workspace_id()) AND (SELECT app.has_role('owner', 'admin'))
    AND accepted_at IS NULL AND accepted_by IS NULL AND revoked_at IS NULL
    AND expires_at <= now() + interval '7 days 1 minute'
    AND EXISTS (SELECT 1 FROM public.members m WHERE m.workspace_id = member_invites.workspace_id AND m.id = member_invites.member_id AND m.user_id IS NULL AND m.role <> 'owner')
  );--> statement-breakpoint
CREATE POLICY member_invites_update ON public.member_invites FOR UPDATE TO app_user
  USING (workspace_id = (SELECT app.workspace_id()) AND (SELECT app.has_role('owner', 'admin')))
  WITH CHECK (workspace_id = (SELECT app.workspace_id()));
