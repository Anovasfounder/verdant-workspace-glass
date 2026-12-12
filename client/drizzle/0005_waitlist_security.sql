-- Waitlist: visitors join without an account, so they never touch the table. Everything they
-- can do is one of the SECURITY DEFINER functions below. RLS is on with no policies, so the
-- app_user role cannot read anyone's email even if a query slipped through.

ALTER TABLE public.waitlist ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
REVOKE ALL ON public.waitlist FROM PUBLIC;--> statement-breakpoint

-- Joins the list (or finds the existing entry for that email) and returns the visitor's own
-- invite code, their place in line, how many people they've brought in, and the list size.
-- Each person who joins with your code moves you 3 places up.
CREATE FUNCTION app.join_waitlist(p_email text, p_kind text, p_ref text,
  OUT code text, OUT place integer, OUT referrals integer, OUT total integer, OUT existing boolean)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  em text := lower(btrim(coalesce(p_email, '')));
  kd text := CASE WHEN p_kind = 'agency' THEN 'agency' ELSE 'freelancer' END;
  rf text := nullif(left(btrim(coalesce(p_ref, '')), 16), '');
  me record;
BEGIN
  IF length(em) > 320 OR em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN RAISE EXCEPTION 'invalid_email'; END IF;
  SELECT w.* INTO me FROM public.waitlist w WHERE lower(w.email) = em;
  existing := FOUND;
  IF NOT existing THEN
    IF rf IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.waitlist w WHERE w.code = rf) THEN rf := NULL; END IF;
    LOOP
      BEGIN
        INSERT INTO public.waitlist (email, kind, code, referred_by)
          VALUES (em, kd, substr(replace(gen_random_uuid()::text, '-', ''), 1, 8), rf)
          RETURNING * INTO me;
        EXIT;
      EXCEPTION WHEN unique_violation THEN
        -- Same email joined a moment ago (double tap): return that entry. Otherwise a code clash: retry.
        SELECT w.* INTO me FROM public.waitlist w WHERE lower(w.email) = em;
        IF FOUND THEN existing := true; EXIT; END IF;
      END;
    END LOOP;
  END IF;
  code := me.code;
  SELECT count(*)::integer INTO referrals FROM public.waitlist w WHERE w.referred_by = me.code;
  SELECT count(*)::integer INTO total FROM public.waitlist;
  SELECT greatest(1, count(*)::integer - 3 * referrals) INTO place FROM public.waitlist w WHERE w.created_at <= me.created_at;
END
$$;--> statement-breakpoint

-- How many people are on the list (shown on the page).
CREATE FUNCTION app.waitlist_total() RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT count(*)::integer FROM public.waitlist
$$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.join_waitlist(text, text, text), app.waitlist_total() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.join_waitlist(text, text, text), app.waitlist_total() TO app_user;
