-- Zoom removes an app: its deauthorization call names the Zoom user, so each Zoom connection keeps
-- that user's id (ext_id) and app.oauth_forget deletes their tokens (/api/zoom/webhook, signed).
ALTER TABLE app.oauth_tokens ADD COLUMN IF NOT EXISTS ext_id text CHECK (length(ext_id) <= 200);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS oauth_tokens_ext ON app.oauth_tokens (provider, ext_id) WHERE ext_id IS NOT NULL;--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.oauth_set_ext(p text, ext text) RETURNS void
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
  UPDATE app.oauth_tokens SET ext_id = left(ext, 200)
  WHERE user_id = app.user_id() AND workspace_id = app.workspace_id() AND provider = p
$$;--> statement-breakpoint

-- Called only after the server checked Zoom's signature. Deletes, never reads.
CREATE OR REPLACE FUNCTION app.oauth_forget(p text, ext text) RETURNS integer
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE n integer;
BEGIN
  IF p NOT IN ('zoom') OR coalesce(ext, '') = '' THEN RETURN 0; END IF;
  DELETE FROM app.oauth_tokens WHERE provider = p AND ext_id = ext;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END
$$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.oauth_set_ext(text, text), app.oauth_forget(text, text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.oauth_set_ext(text, text), app.oauth_forget(text, text) TO app_user;
