-- Plan limits, enforced here so no screen, script or old tab can go past them. The numbers are the
-- ones sold in src/data/pricing.ts (src/test/db-security.test.ts checks that both agree).
--
-- Only adding is refused. A workspace already over a limit keeps every client, project, teammate,
-- link and file it has. A refusal is SQLSTATE QL402 with the message plan_limit:<what>:<plan>.

-- null = no limit. An unknown plan counts as Starter, as planOf() does.
CREATE OR REPLACE FUNCTION app.plan_limits(p_plan text)
RETURNS TABLE(clients integer, projects integer, seats integer, storage bigint, lee integer, portal boolean, meetings boolean, brand boolean)
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT v.clients, v.projects, v.seats, v.gb::bigint * 1000000000, v.lee, v.portal, v.meetings, v.brand
 FROM (VALUES
  ('starter',      3,    2,  0,    1,    20, false, false, false),
  ('pro',       NULL, NULL,  0,   20,   500, true,  true,  false),
  ('pro-plus',  NULL, NULL,  0,  100,  1500, true,  true,  true),
  ('studio',    NULL, NULL, 10,  100,  2000, true,  true,  true),
  ('agency',    NULL, NULL, 25,  250,  5000, true,  true,  true),
  ('scale',     NULL, NULL, 60, 1000, 12000, true,  true,  true)
 ) AS v(id, clients, projects, seats, gb, lee, portal, meetings, brand)
 WHERE v.id = p_plan OR v.id = 'starter'
 ORDER BY (v.id = p_plan) DESC NULLS LAST LIMIT 1
$$;--> statement-breakpoint

-- Which purchases count: the server says in each transaction whether it runs on test keys (src/db/client.ts).
CREATE OR REPLACE FUNCTION app.test_keys() RETURNS boolean
LANGUAGE sql STABLE SET search_path='' AS $$ SELECT coalesce(current_setting('app.test_keys', true), '') = '1' $$;--> statement-breakpoint

-- The plan in force. One that ran out still names the plan: the workspace is locked until it is
-- renewed (0024), so its limits only matter to clients, whose portal stays open. Never paid = Starter.
CREATE OR REPLACE FUNCTION app.workspace_plan(ws uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(
  (app.billing_current(ws, app.test_keys())).plan,
  (SELECT b.plan FROM app.billing b WHERE b.workspace_id = ws AND b.test = app.test_keys() AND b.ends IS NOT NULL ORDER BY b.ends DESC LIMIT 1),
  'starter')
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.refuse_plan(ws uuid, what text) RETURNS void
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 RAISE EXCEPTION 'plan_limit:%:%', what, app.workspace_plan(ws) USING ERRCODE = 'QL402';
END $$;--> statement-breakpoint

-- One change at a time per workspace while counting, so two at once can't both take the last place.
CREATE OR REPLACE FUNCTION app.lock_limits(ws uuid) RETURNS void
LANGUAGE sql VOLATILE SET search_path='' AS $$
 SELECT pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('limits:' || ws::text, 0))
$$;--> statement-breakpoint

-- ---------------- clients, projects, teammates ----------------

CREATE OR REPLACE FUNCTION app.limit_clients() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE cap integer;
BEGIN
 IF NEW.status <> 'active' THEN RETURN NEW; END IF;
 IF TG_OP = 'UPDATE' THEN IF OLD.status = 'active' THEN RETURN NEW; END IF; END IF;
 SELECT l.clients INTO cap FROM app.plan_limits(app.workspace_plan(NEW.workspace_id)) l;
 IF cap IS NULL THEN RETURN NEW; END IF;
 PERFORM app.lock_limits(NEW.workspace_id);
 IF (SELECT count(*) FROM public.clients c WHERE c.workspace_id = NEW.workspace_id AND c.id <> NEW.id AND c.status = 'active') >= cap THEN
  PERFORM app.refuse_plan(NEW.workspace_id, 'clients');
 END IF;
 RETURN NEW;
END $$;--> statement-breakpoint
DROP TRIGGER IF EXISTS clients_plan_limit ON public.clients;--> statement-breakpoint
CREATE TRIGGER clients_plan_limit BEFORE INSERT OR UPDATE OF status ON public.clients FOR EACH ROW EXECUTE FUNCTION app.limit_clients();--> statement-breakpoint

-- Running = not archived and not completed, as the meter counts it.
CREATE OR REPLACE FUNCTION app.limit_projects() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE cap integer;
BEGIN
 IF NEW.archived_at IS NOT NULL OR NEW.status = 'completed' THEN RETURN NEW; END IF;
 IF TG_OP = 'UPDATE' THEN IF OLD.archived_at IS NULL AND OLD.status <> 'completed' THEN RETURN NEW; END IF; END IF;
 SELECT l.projects INTO cap FROM app.plan_limits(app.workspace_plan(NEW.workspace_id)) l;
 IF cap IS NULL THEN RETURN NEW; END IF;
 PERFORM app.lock_limits(NEW.workspace_id);
 IF (SELECT count(*) FROM public.projects p WHERE p.workspace_id = NEW.workspace_id AND p.id <> NEW.id AND p.archived_at IS NULL AND p.status <> 'completed') >= cap THEN
  PERFORM app.refuse_plan(NEW.workspace_id, 'projects');
 END IF;
 RETURN NEW;
END $$;--> statement-breakpoint
DROP TRIGGER IF EXISTS projects_plan_limit ON public.projects;--> statement-breakpoint
CREATE TRIGGER projects_plan_limit BEFORE INSERT OR UPDATE OF status, archived_at ON public.projects FOR EACH ROW EXECUTE FUNCTION app.limit_projects();--> statement-breakpoint

-- Teammates are the people besides the owner ("Up to 10 teammates").
CREATE OR REPLACE FUNCTION app.limit_seats() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE cap integer;
BEGIN
 IF NEW.role = 'owner' THEN RETURN NEW; END IF;
 SELECT l.seats INTO cap FROM app.plan_limits(app.workspace_plan(NEW.workspace_id)) l;
 PERFORM app.lock_limits(NEW.workspace_id);
 IF (SELECT count(*) FROM public.members m WHERE m.workspace_id = NEW.workspace_id AND m.id <> NEW.id AND m.role <> 'owner') >= cap THEN
  PERFORM app.refuse_plan(NEW.workspace_id, 'seats');
 END IF;
 RETURN NEW;
END $$;--> statement-breakpoint
DROP TRIGGER IF EXISTS members_plan_limit ON public.members;--> statement-breakpoint
CREATE TRIGGER members_plan_limit BEFORE INSERT ON public.members FOR EACH ROW EXECUTE FUNCTION app.limit_seats();--> statement-breakpoint

-- ---------------- what comes with a plan: portal, meetings, brand ----------------

CREATE OR REPLACE FUNCTION app.need_plan(ws uuid, what text) RETURNS void
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE l record;
BEGIN
 SELECT * INTO l FROM app.plan_limits(app.workspace_plan(ws));
 IF NOT coalesce(CASE what WHEN 'portal' THEN l.portal WHEN 'meetings' THEN l.meetings WHEN 'brand' THEN l.brand END, false) THEN
  PERFORM app.refuse_plan(ws, what);
 END IF;
END $$;--> statement-breakpoint

-- For the server, before it does something outside the database (a calendar event, a Google sign-in).
CREATE OR REPLACE FUNCTION app.plan_check(what text) RETURNS void
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF app.workspace_id() IS NULL THEN RAISE insufficient_privilege; END IF;
 PERFORM app.need_plan(app.workspace_id(), what);
END $$;--> statement-breakpoint

-- A client's first portal link needs a plan with portals. One that already had a link can always
-- get a new one: resetting it is how a studio shuts out a device it no longer trusts.
CREATE OR REPLACE FUNCTION app.limit_portal() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT EXISTS (SELECT FROM public.client_links l WHERE l.workspace_id = NEW.workspace_id AND l.client_id = NEW.client_id) THEN
  PERFORM app.need_plan(NEW.workspace_id, 'portal');
 END IF;
 RETURN NEW;
END $$;--> statement-breakpoint
DROP TRIGGER IF EXISTS client_links_plan ON public.client_links;--> statement-breakpoint
CREATE TRIGGER client_links_plan BEFORE INSERT ON public.client_links FOR EACH ROW EXECUTE FUNCTION app.limit_portal();--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.limit_meetings() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM app.need_plan(NEW.workspace_id, 'meetings');
 RETURN NEW;
END $$;--> statement-breakpoint
DROP TRIGGER IF EXISTS records_meetings_plan ON app.records;--> statement-breakpoint
CREATE TRIGGER records_meetings_plan BEFORE INSERT ON app.records FOR EACH ROW WHEN (NEW.bucket = 'meetings') EXECUTE FUNCTION app.limit_meetings();--> statement-breakpoint

-- As in 0016, plus: a new name or logo needs a plan with branding. Taking one off never does.
CREATE OR REPLACE FUNCTION app.set_brand(p_name text, p_logo text) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE nm text := left(btrim(coalesce(p_name, '')), 80); w public.workspaces;
BEGIN
  IF NOT app.has_role('owner', 'admin') THEN RAISE insufficient_privilege; END IF;
  SELECT * INTO w FROM public.workspaces WHERE id = app.workspace_id();
  IF nm NOT IN ('', w.brand_name, w.studio) OR (p_logo IS NOT NULL AND p_logo IS DISTINCT FROM w.brand_logo) THEN
    PERFORM app.need_plan(w.id, 'brand');
  END IF;
  UPDATE public.workspaces SET brand_name = nm, brand_logo = p_logo,
    studio = CASE WHEN nm <> '' THEN nm ELSE studio END
  WHERE id = w.id;
  RETURN app.my_brand();
END
$$;--> statement-breakpoint

-- ---------------- storage ----------------

CREATE OR REPLACE FUNCTION app.workspace_storage(ws uuid) RETURNS bigint
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT (coalesce((SELECT sum(size) FROM app.project_files WHERE workspace_id = ws), 0)
   + coalesce((SELECT sum(CASE WHEN attachment->>'size' ~ '^[0-9]{1,12}$' THEN (attachment->>'size')::bigint ELSE 0 END)
       FROM app.message_details WHERE workspace_id = ws AND attachment IS NOT NULL), 0))::bigint
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION app.storage_used() RETURNS bigint
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT CASE WHEN app.workspace_id() IS NULL THEN 0 ELSE app.workspace_storage(app.workspace_id()) END
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.need_storage(ws uuid, p_size bigint) RETURNS void
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF app.workspace_storage(ws) + p_size > (SELECT l.storage FROM app.plan_limits(app.workspace_plan(ws)) l) THEN
  PERFORM app.refuse_plan(ws, 'storage');
 END IF;
END $$;--> statement-breakpoint

-- Asked before an upload link is handed out: by a member, or by an approved client device (its hash).
CREATE OR REPLACE FUNCTION app.storage_check(p_size bigint, device text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE ws uuid; s record;
BEGIN
 IF device IS NULL THEN ws := app.workspace_id();
 ELSE
  SELECT * INTO s FROM app.device_state(device);
  IF s.status = 'approved' THEN ws := s.workspace_id; END IF;
 END IF;
 IF ws IS NULL OR p_size IS NULL OR p_size < 1 THEN RAISE insufficient_privilege; END IF;
 PERFORM app.need_storage(ws, p_size);
END $$;--> statement-breakpoint

-- And again when a project file is saved, so many uploads started at once can't slip past together.
CREATE OR REPLACE FUNCTION app.limit_project_files() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM app.lock_limits(NEW.workspace_id);
 PERFORM app.need_storage(NEW.workspace_id, NEW.size);
 RETURN NEW;
END $$;--> statement-breakpoint
DROP TRIGGER IF EXISTS project_files_plan_limit ON app.project_files;--> statement-breakpoint
CREATE TRIGGER project_files_plan_limit BEFORE INSERT ON app.project_files FOR EACH ROW EXECUTE FUNCTION app.limit_project_files();--> statement-breakpoint

-- ---------------- Lee's answers ----------------

-- Answers used per workspace and calendar month (Indian time): chat, Write with Lee, rewording a
-- passage, and questions clients ask in the portal. Counts only, never what was asked.
CREATE TABLE IF NOT EXISTS app.lee_use (
 workspace_id uuid NOT NULL REFERENCES public.workspaces ON DELETE CASCADE,
 month date NOT NULL,
 used integer NOT NULL DEFAULT 0 CHECK (used >= 0),
 PRIMARY KEY (workspace_id, month)
);--> statement-breakpoint
ALTER TABLE app.lee_use ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
REVOKE ALL ON app.lee_use FROM PUBLIC;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.lee_month() RETURNS date
LANGUAGE sql STABLE SET search_path='' AS $$ SELECT date_trunc('month', now() AT TIME ZONE 'Asia/Kolkata')::date $$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.lee_workspace(device text) RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE s record;
BEGIN
 IF device IS NULL THEN RETURN app.workspace_id(); END IF;
 SELECT * INTO s FROM app.device_state(device);
 RETURN CASE WHEN s.status = 'approved' THEN s.workspace_id END;
END $$;--> statement-breakpoint

-- Takes one answer before the AI is asked. {ok, used, limit, plan}. Paid time that ran out gives none.
CREATE OR REPLACE FUNCTION app.lee_take(device text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE ws uuid := app.lee_workspace(device); pl text; cap integer; n integer;
BEGIN
 IF ws IS NULL THEN RAISE insufficient_privilege; END IF;
 pl := app.workspace_plan(ws);
 SELECT l.lee INTO cap FROM app.plan_limits(pl) l;
 IF pl = 'starter' OR (app.billing_current(ws, app.test_keys())).id IS NOT NULL THEN
  INSERT INTO app.lee_use AS u (workspace_id, month, used) VALUES (ws, app.lee_month(), 1)
  ON CONFLICT (workspace_id, month) DO UPDATE SET used = u.used + 1 WHERE u.used < cap
  RETURNING u.used INTO n;
 END IF;
 RETURN jsonb_build_object('ok', n IS NOT NULL, 'used', coalesce(n, cap), 'limit', cap, 'plan', pl);
END $$;--> statement-breakpoint

-- Gives it back when the AI didn't answer.
CREATE OR REPLACE FUNCTION app.lee_return(device text DEFAULT NULL) RETURNS void
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path='' AS $$
 UPDATE app.lee_use SET used = used - 1 WHERE workspace_id = app.lee_workspace(device) AND month = app.lee_month() AND used > 0
$$;--> statement-breakpoint

-- For the meters: what the server alone can count.
CREATE OR REPLACE FUNCTION app.plan_usage() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT CASE WHEN app.workspace_id() IS NOT NULL THEN jsonb_build_object(
  'plan', app.workspace_plan(app.workspace_id()),
  'storage', app.workspace_storage(app.workspace_id()),
  'lee', coalesce((SELECT used FROM app.lee_use WHERE workspace_id = app.workspace_id() AND month = app.lee_month()), 0)) END
$$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.plan_limits(text), app.test_keys(), app.workspace_plan(uuid), app.refuse_plan(uuid,text), app.lock_limits(uuid),
 app.limit_clients(), app.limit_projects(), app.limit_seats(), app.need_plan(uuid,text), app.plan_check(text), app.limit_portal(), app.limit_meetings(),
 app.workspace_storage(uuid), app.need_storage(uuid,bigint), app.storage_check(bigint,text), app.limit_project_files(),
 app.lee_month(), app.lee_workspace(text), app.lee_take(text), app.lee_return(text), app.plan_usage() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.plan_limits(text), app.plan_check(text), app.storage_check(bigint,text),
 app.lee_take(text), app.lee_return(text), app.plan_usage() TO app_user;
