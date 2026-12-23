-- The seasonal scene on every workspace home (founder console → Seasons): one setting for all of
-- Quicklee, not customer data. Everyone signed in may read it; only founders change it.
CREATE TABLE app.site_season (
  one boolean PRIMARY KEY DEFAULT true CHECK (one),
  setting jsonb NOT NULL CHECK (jsonb_typeof(setting) = 'object' AND pg_column_size(setting) < 2000),
  updated timestamptz NOT NULL DEFAULT now()
);--> statement-breakpoint
ALTER TABLE app.site_season ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
REVOKE ALL ON app.site_season FROM PUBLIC, app_user;--> statement-breakpoint
CREATE FUNCTION app.season() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT setting FROM app.site_season $$;--> statement-breakpoint
CREATE FUNCTION app.set_season(p jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT coalesce(app.is_founder(), false) THEN RAISE insufficient_privilege; END IF;
 INSERT INTO app.site_season (one, setting) VALUES (true, p)
 ON CONFLICT (one) DO UPDATE SET setting = EXCLUDED.setting, updated = now();
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.season(), app.set_season(jsonb) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.season(), app.set_season(jsonb) TO app_user;
