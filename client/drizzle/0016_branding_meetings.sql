-- Branding (the name and logo clients see), Google/Zoom connections for real meetings,
-- and the client portal's view of its meetings. Written to be safe to run twice.

-- 1. Branding. brand_name, once set, wins over the sign-up studio name: ensure_workspace
--    stops overwriting `studio`, so every place clients see the studio shows the brand.
ALTER TABLE public.workspaces ADD COLUMN IF NOT EXISTS brand_name text NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE public.workspaces ADD COLUMN IF NOT EXISTS brand_logo text;--> statement-breakpoint
ALTER TABLE public.workspaces DROP CONSTRAINT IF EXISTS workspaces_brand_check;--> statement-breakpoint
ALTER TABLE public.workspaces ADD CONSTRAINT workspaces_brand_check CHECK (
  length(brand_name) <= 80
  AND (brand_logo IS NULL OR (length(brand_logo) <= 400000 AND brand_logo ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'))
);--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.ensure_workspace(p_name text, p_email text, p_studio text) RETURNS uuid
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
  UPDATE public.workspaces SET studio = st
    WHERE id = ws AND owner_user_id = uid AND brand_name = '' AND studio IS DISTINCT FROM st;
  RETURN ws;
END
$$;--> statement-breakpoint

-- The signed-in member's brand (anyone in the workspace may read it).
CREATE OR REPLACE FUNCTION app.my_brand() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('name', w.brand_name, 'studio', w.studio, 'logo', w.brand_logo,
    'canEdit', app.has_role('owner', 'admin'))
  FROM public.workspaces w WHERE w.id = app.workspace_id()
$$;--> statement-breakpoint

-- Owners and admins change the brand. An empty name goes back to the sign-up studio name on the next load.
CREATE OR REPLACE FUNCTION app.set_brand(p_name text, p_logo text) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE nm text := left(btrim(coalesce(p_name, '')), 80);
BEGIN
  IF NOT app.has_role('owner', 'admin') THEN RAISE insufficient_privilege; END IF;
  UPDATE public.workspaces SET brand_name = nm, brand_logo = p_logo,
    studio = CASE WHEN nm <> '' THEN nm ELSE studio END
  WHERE id = app.workspace_id();
  RETURN app.my_brand();
END
$$;--> statement-breakpoint

-- The brand a portal device sees (also before it is allowed in, on the link screen).
CREATE OR REPLACE FUNCTION app.portal_brand(device text) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE s record; result jsonb;
BEGIN
  SELECT * INTO s FROM app.device_state(device);
  IF s.status IS DISTINCT FROM 'approved' THEN RETURN NULL; END IF;
  SELECT jsonb_build_object('name', w.studio, 'logo', w.brand_logo) INTO result FROM public.workspaces w WHERE w.id = s.workspace_id;
  RETURN result;
END
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.link_logo(p_token_hash text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT w.brand_logo FROM app.active_link(p_token_hash) l JOIN public.workspaces w ON w.id = l.workspace_id
$$;--> statement-breakpoint

-- 2. Google / Zoom connections. Tokens are encrypted by the app (AES-GCM) before they
--    get here; this table has no grants, only the functions below touch it, and each
--    user only ever reaches their own row.
CREATE TABLE IF NOT EXISTS app.oauth_tokens (
  user_id uuid NOT NULL,
  provider text NOT NULL CHECK (provider IN ('google', 'zoom')),
  workspace_id uuid NOT NULL REFERENCES public.workspaces ON DELETE CASCADE,
  account text NOT NULL CHECK (length(account) <= 320),
  secret text NOT NULL CHECK (length(secret) <= 20000),
  connected_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, provider)
);--> statement-breakpoint
ALTER TABLE app.oauth_tokens ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.oauth_list() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(jsonb_object_agg(provider, jsonb_build_object('account', account, 'at', connected_at)), '{}')
  FROM app.oauth_tokens WHERE user_id = app.user_id() AND workspace_id = app.workspace_id()
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.oauth_get(p text, OUT account text, OUT secret text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT account, secret FROM app.oauth_tokens WHERE user_id = app.user_id() AND workspace_id = app.workspace_id() AND provider = p
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.oauth_put(p text, p_account text, p_secret text, p_new boolean) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE uid uuid := app.user_id(); ws uuid := app.workspace_id();
BEGIN
  IF uid IS NULL OR ws IS NULL THEN RAISE insufficient_privilege; END IF;
  INSERT INTO app.oauth_tokens AS t (user_id, provider, workspace_id, account, secret)
  VALUES (uid, p, ws, p_account, p_secret)
  ON CONFLICT (user_id, provider) DO UPDATE
    SET account = excluded.account, secret = excluded.secret, workspace_id = excluded.workspace_id,
        connected_at = CASE WHEN p_new THEN now() ELSE t.connected_at END;
END
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.oauth_drop(p text) RETURNS void
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
  DELETE FROM app.oauth_tokens WHERE user_id = app.user_id() AND provider = p
$$;--> statement-breakpoint

-- 3. A client's meetings (Meetings in the studio, bucket 'meetings'), client-safe fields only.
--    The video link is shared only while the meeting is still on.
CREATE OR REPLACE FUNCTION app.portal_meetings(device text) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE s record; result jsonb;
BEGIN
  SELECT * INTO s FROM app.device_state(device);
  IF s.status IS DISTINCT FROM 'approved' THEN RETURN '[]'; END IF;
  SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'id', payload->>'id', 'title', payload->>'title', 'start', payload->>'start',
    'minutes', payload->'minutes', 'mode', payload->>'mode', 'status', payload->>'status',
    'notes', nullif(payload->>'notes', ''), 'outcome', nullif(payload->>'outcome', ''),
    'link', CASE WHEN payload->>'status' = 'scheduled' AND payload->>'link' LIKE 'https://%' THEN payload->>'link' END
  )) ORDER BY payload->>'start' DESC), '[]')
  INTO result
  FROM app.records
  WHERE workspace_id = s.workspace_id AND audience = 'shared' AND bucket = 'meetings' AND payload->>'clientId' = s.client_id;
  RETURN result;
END
$$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.my_brand(), app.set_brand(text, text), app.portal_brand(text), app.link_logo(text),
  app.oauth_list(), app.oauth_get(text), app.oauth_put(text, text, text, boolean), app.oauth_drop(text),
  app.portal_meetings(text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.my_brand(), app.set_brand(text, text), app.portal_brand(text), app.link_logo(text),
  app.oauth_list(), app.oauth_get(text), app.oauth_put(text, text, text, boolean), app.oauth_drop(text),
  app.portal_meetings(text) TO app_user;
