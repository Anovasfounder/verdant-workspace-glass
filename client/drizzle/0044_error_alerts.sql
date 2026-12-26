-- Error alerts: the server emails the founders when something breaks, at most once per kind of error
-- every 6 hours and 20 emails a day in all, however many servers or visitors hit it.
CREATE TABLE app.error_alerts (
  sig text PRIMARY KEY,
  last_sent timestamptz NOT NULL DEFAULT now(),
  seen int NOT NULL DEFAULT 1
);--> statement-breakpoint
ALTER TABLE app.error_alerts ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

-- Returns how many times this error was seen since the last email when one should go now, else null.
CREATE FUNCTION app.error_alert(p_sig text) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE r app.error_alerts; today int;
BEGIN
  IF length(coalesce(p_sig, '')) NOT BETWEEN 1 AND 200 THEN RETURN NULL; END IF;
  DELETE FROM app.error_alerts WHERE last_sent < now() - interval '30 days';
  SELECT * INTO r FROM app.error_alerts WHERE sig = p_sig FOR UPDATE;
  IF r.sig IS NOT NULL AND r.last_sent > now() - interval '6 hours' THEN
    UPDATE app.error_alerts SET seen = seen + 1 WHERE sig = p_sig;
    RETURN NULL;
  END IF;
  SELECT count(*) INTO today FROM app.error_alerts WHERE last_sent > now() - interval '1 day';
  IF today >= 20 THEN RETURN NULL; END IF;
  INSERT INTO app.error_alerts (sig) VALUES (p_sig)
  ON CONFLICT (sig) DO UPDATE SET last_sent = now(), seen = 1;
  RETURN coalesce(r.seen, 0) + 1;
END $$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.error_alert(text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.error_alert(text) TO app_user;
