-- 👍/👎 on Lee's answers. A 👍 keeps only the rating, the topic and which model answered; a 👎
-- also keeps the question and answer (the person is told so on the button), so founders can fix
-- what went wrong. No grants on the table: people add through app.lee_rate, founders read and
-- delete through app.founder_lee_feedback / app.founder_lee_forget.
CREATE TABLE app.lee_feedback (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  helpful boolean NOT NULL,
  mode text NOT NULL CHECK (mode IN ('quick','deep')),
  model text NOT NULL CHECK (length(model) BETWEEN 1 AND 100),
  tag text NOT NULL DEFAULT '' CHECK (length(tag) <= 40),
  question text CHECK (length(question) <= 1000),
  answer text CHECK (length(answer) <= 6000),
  created timestamptz NOT NULL DEFAULT now(),
  CHECK (helpful OR question IS NOT NULL)
);--> statement-breakpoint
CREATE INDEX lee_feedback_created ON app.lee_feedback (created DESC);--> statement-breakpoint
ALTER TABLE app.lee_feedback ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

CREATE FUNCTION app.lee_rate(helpful boolean, mode text, model text, tag text, question text, answer text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE ws uuid := app.workspace_id(); me uuid := app.user_id();
BEGIN
 IF ws IS NULL OR me IS NULL THEN RAISE insufficient_privilege; END IF;
 -- At most 300 ratings a day per person.
 IF (SELECT count(*) FROM app.lee_feedback f WHERE f.user_id = me AND f.created > now() - interval '1 day') >= 300 THEN RETURN; END IF;
 INSERT INTO app.lee_feedback(workspace_id,user_id,helpful,mode,model,tag,question,answer)
 VALUES(ws, me, helpful, mode, model, coalesce(left(tag,40),''),
   CASE WHEN helpful THEN NULL ELSE left(question,1000) END,
   CASE WHEN helpful THEN NULL ELSE left(answer,6000) END);
END $$;--> statement-breakpoint

CREATE FUNCTION app.founder_lee_feedback() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT app.is_founder() THEN RAISE insufficient_privilege; END IF;
 RETURN jsonb_build_object(
   'models', (SELECT coalesce(jsonb_agg(jsonb_build_object('model', x.model, 'up', x.up, 'down', x.down) ORDER BY x.up + x.down DESC), '[]')
     FROM (SELECT f.model, count(*) FILTER (WHERE f.helpful) AS up, count(*) FILTER (WHERE NOT f.helpful) AS down
           FROM app.lee_feedback f WHERE f.created > now() - interval '30 days' GROUP BY f.model) x),
   'down', (SELECT coalesce(jsonb_agg(jsonb_build_object(
       'id', f.id, 'model', f.model, 'mode', f.mode, 'tag', f.tag, 'question', f.question, 'answer', f.answer, 'at', f.created,
       'studio', coalesce(nullif(w.brand_name,''), nullif(w.studio,''), 'Unnamed'), 'person', coalesce(m.name, '')
     ) ORDER BY f.created DESC), '[]')
     FROM (SELECT * FROM app.lee_feedback WHERE NOT helpful ORDER BY created DESC LIMIT 200) f
     JOIN public.workspaces w ON w.id = f.workspace_id
     LEFT JOIN public.members m ON m.workspace_id = f.workspace_id AND m.user_id = f.user_id)
 );
END $$;--> statement-breakpoint

CREATE FUNCTION app.founder_lee_forget(feedback bigint) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT app.is_founder() THEN RAISE insufficient_privilege; END IF;
 DELETE FROM app.lee_feedback WHERE id = feedback;
END $$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.lee_rate(boolean,text,text,text,text,text), app.founder_lee_feedback(), app.founder_lee_forget(bigint) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.lee_rate(boolean,text,text,text,text,text), app.founder_lee_feedback(), app.founder_lee_forget(bigint) TO app_user;
