-- Lee's jobs for later (step 4): "remind Acme on Friday if INV-104 is still unpaid". One row per
-- job, private to the person who made it. The server never runs a job: when it's due, that
-- person's browser re-checks the condition and shows the prepared card for them to confirm (chat
-- messages can only be sealed in a browser). A message's text is stored sealed (e2e1.…), never
-- plain. No grants on the table: only the functions below, each limited to the caller's own jobs.
CREATE TABLE app.lee_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  created timestamptz NOT NULL DEFAULT now(),
  due timestamptz NOT NULL,
  summary text NOT NULL CHECK (length(summary) BETWEEN 1 AND 200),
  job jsonb NOT NULL CHECK (jsonb_typeof(job) = 'object' AND octet_length(job::text) <= 16000),
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','shown','done','skipped','cancelled')),
  note text CHECK (length(note) <= 300),
  closed timestamptz
);--> statement-breakpoint
CREATE INDEX lee_jobs_mine ON app.lee_jobs (user_id, status, due);--> statement-breakpoint
ALTER TABLE app.lee_jobs ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
REVOKE ALL ON app.lee_jobs FROM PUBLIC;--> statement-breakpoint

-- Saves a job: due from now to a year ahead, at most 30 open jobs per person.
CREATE FUNCTION app.lee_job_add(p_due timestamptz, p_summary text, p_job jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE ws uuid := app.workspace_id(); me uuid := app.user_id(); made uuid;
BEGIN
 IF ws IS NULL OR me IS NULL THEN RAISE insufficient_privilege; END IF;
 IF p_due < now() - interval '5 minutes' OR p_due > now() + interval '366 days' THEN RAISE EXCEPTION 'lee_jobs:when'; END IF;
 IF (SELECT count(*) FROM app.lee_jobs j WHERE j.user_id = me AND j.status IN ('waiting','shown')) >= 30 THEN RAISE EXCEPTION 'lee_jobs:full'; END IF;
 INSERT INTO app.lee_jobs(workspace_id, user_id, due, summary, job) VALUES (ws, me, p_due, p_summary, p_job) RETURNING id INTO made;
 RETURN made;
END $$;--> statement-breakpoint

-- The caller's open jobs, plus the ones closed in the last 14 days, soonest first.
CREATE FUNCTION app.lee_jobs() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id', j.id, 'created', j.created, 'due', j.due, 'summary', j.summary,
   'job', j.job, 'status', j.status, 'note', j.note, 'closed', j.closed) ORDER BY j.due), '[]')
 FROM app.lee_jobs j
 WHERE j.user_id = app.user_id() AND j.workspace_id = app.workspace_id()
   AND (j.status IN ('waiting','shown') OR j.closed > now() - interval '14 days')
$$;--> statement-breakpoint

-- Hands a due job to one browser (so two open tabs don't both show it). True for the one that got it.
CREATE FUNCTION app.lee_job_take(p_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 UPDATE app.lee_jobs SET status = 'shown'
 WHERE id = p_id AND user_id = app.user_id() AND workspace_id = app.workspace_id() AND status = 'waiting' AND due <= now();
 RETURN FOUND;
END $$;--> statement-breakpoint

-- Ends an open job: done (confirmed), skipped (no longer needed, with why) or cancelled.
CREATE FUNCTION app.lee_job_close(p_id uuid, p_status text, p_note text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF p_status NOT IN ('done','skipped','cancelled') THEN RAISE EXCEPTION 'lee_jobs:status'; END IF;
 UPDATE app.lee_jobs SET status = p_status, note = left(p_note, 300), closed = now()
 WHERE id = p_id AND user_id = app.user_id() AND workspace_id = app.workspace_id() AND status IN ('waiting','shown');
 RETURN FOUND;
END $$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.lee_job_add(timestamptz,text,jsonb), app.lee_jobs(), app.lee_job_take(uuid), app.lee_job_close(uuid,text,text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.lee_job_add(timestamptz,text,jsonb), app.lee_jobs(), app.lee_job_take(uuid), app.lee_job_close(uuid,text,text) TO app_user;
