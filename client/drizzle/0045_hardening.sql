-- Shared rate-limit clear, and an early duplicate check for inbound replies.
-- Forgets one shared rate-limit count after a success (a right password, a right email code), as the
-- in-memory limiter's clear() did. Only the keys the app clears may be cleared, so this can't be used
-- to lift any other limit. app_user may call it; it still has no grants on app.rate_limits.
CREATE OR REPLACE FUNCTION app.rate_clear(p_key text) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF p_key IS NULL OR length(p_key) > 200 OR NOT (p_key LIKE 'signin:account:%' OR p_key LIKE 'verify:email:%') THEN
  RAISE EXCEPTION 'bad rate key';
 END IF;
 DELETE FROM app.rate_limits x WHERE x.key = p_key;
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.rate_clear(text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.rate_clear(text) TO app_user;
--> statement-breakpoint
-- Has this received email (Resend's id) been read already? Lets a webhook retry stop before it
-- fetches the email and asks the AI again. Says yes/no only; app.lee_inbound_save stays the real
-- once-only guard.
CREATE OR REPLACE FUNCTION app.lee_inbound_seen(p_provider text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS (SELECT 1 FROM app.lee_replies r WHERE r.provider_id = p_provider);
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.lee_inbound_seen(text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.lee_inbound_seen(text) TO app_user;
