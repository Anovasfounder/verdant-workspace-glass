-- Lee can email a lead too (someone who enquired on the studio's page, or one added by hand with an
-- email): the address saved on the lead, or the email they typed on the page ("Contact: …" in its note).
CREATE FUNCTION app.lee_mail_lead(p_lead text, p_subject text, p_body text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE ws uuid := app.workspace_id(); l jsonb; v_to text; studio text; id uuid;
BEGIN
  IF ws IS NULL OR NOT coalesce(app.has_role('owner', 'admin'), false) THEN RAISE EXCEPTION 'lee_outbox:role' USING ERRCODE = 'insufficient_privilege'; END IF;
  IF length(trim(coalesce(p_subject, ''))) NOT BETWEEN 1 AND 200 OR length(trim(coalesce(p_body, ''))) NOT BETWEEN 1 AND 6000 THEN RAISE EXCEPTION 'lee_outbox:text'; END IF;
  SELECT payload INTO l FROM app.records WHERE workspace_id = ws AND audience = 'shared' AND bucket = 'leads' AND records.id = p_lead;
  IF l IS NULL OR l->>'stage' IN ('won', 'lost') THEN RAISE EXCEPTION 'lee_outbox:client'; END IF;
  v_to := coalesce(nullif(trim(l->>'email'), ''), substring(l->>'note' FROM '(?n)^Contact:\s*(\S+)'));
  IF v_to IS NULL OR v_to !~ '^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$' OR length(v_to) > 254 THEN RAISE EXCEPTION 'lee_outbox:client'; END IF;
  IF (SELECT count(*) FROM app.lee_outbox WHERE workspace_id = ws AND kind = 'direct'
       AND (created AT TIME ZONE 'Asia/Kolkata')::date = (now() AT TIME ZONE 'Asia/Kolkata')::date) >= 20 THEN RAISE EXCEPTION 'lee_outbox:cap'; END IF;
  SELECT coalesce(nullif(brand_name, ''), nullif(workspaces.studio, ''), 'your studio') INTO studio FROM public.workspaces WHERE workspaces.id = ws;
  INSERT INTO app.lee_outbox (workspace_id, kind, ref, step, to_email, client, subject, body, send_after, status)
  VALUES (ws, 'direct', gen_random_uuid()::text, 0, v_to, left(coalesce(nullif(l->>'name', ''), v_to), 200), left(trim(p_subject), 200),
          trim(p_body) || E'\n\n—\nSent by Lee for ' || studio || E' on Quicklee. Reply to this email to reach ' || studio || '.', now(), 'queued')
  RETURNING lee_outbox.id INTO id;
  RETURN id;
END $$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.lee_mail_lead(text, text, text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.lee_mail_lead(text, text, text) TO app_user;
