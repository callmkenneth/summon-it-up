-- Two guards against repeat RSVPs:
-- 1. A soft per-IP rate limit: at most 5 RSVP submissions per event per hour from
--    one network. Households on shared Wi-Fi still fit; a flood of fake names doesn't.
--    Only a salted hash of the IP is stored, and rows older than a day are pruned.
-- 2. A per-device key. Guests who skip email used to get a fresh placeholder on
--    every submit, so changing an answer created a duplicate. The browser now sends a
--    random id it keeps for that event, and that id becomes the stored key.

CREATE TABLE IF NOT EXISTS public.rsvp_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  ip_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS rsvp_attempts_lookup ON public.rsvp_attempts (event_id, ip_hash, created_at);
ALTER TABLE public.rsvp_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.rsvp_attempts FROM anon, authenticated;

DROP FUNCTION IF EXISTS public.submit_rsvp(uuid, text, text, text, text);

CREATE OR REPLACE FUNCTION public.submit_rsvp(
  p_event uuid,
  p_name text,
  p_gender text,
  p_response text,
  p_email text DEFAULT NULL,
  p_device text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  e public.events%ROWTYPE;
  v_name text := btrim(p_name);
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_device text := nullif(btrim(coalesce(p_device, '')), '');
  v_headers json := nullif(current_setting('request.headers', true), '')::json;
  v_ip text;
  v_ip_hash text;
  v_stored text;
  v_going integer;
  v_going_gender integer;
  v_cap integer;
  v_existing uuid;
BEGIN
  IF p_response NOT IN ('yes', 'no', 'waitlist') THEN RAISE EXCEPTION 'Invalid response'; END IF;
  IF p_gender NOT IN ('male', 'female') THEN RAISE EXCEPTION 'Invalid gender'; END IF;
  IF length(v_name) < 2 OR length(v_name) > 100 THEN RAISE EXCEPTION 'Name must be 2 to 100 characters'; END IF;
  IF v_email IS NOT NULL AND v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' THEN RAISE EXCEPTION 'Invalid email'; END IF;
  IF v_device IS NOT NULL AND v_device !~ '^[A-Za-z0-9-]{8,64}$' THEN v_device := NULL; END IF;

  SELECT * INTO e FROM public.events WHERE id = p_event FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Event not found'; END IF;
  IF e.status = 'cancelled' THEN RAISE EXCEPTION 'This event was cancelled'; END IF;
  IF e.rsvp_deadline IS NOT NULL AND now() > e.rsvp_deadline THEN RAISE EXCEPTION 'RSVPs are closed'; END IF;

  -- Rate limit by network. No IP (e.g. called from the SQL editor) means no limit.
  v_ip := coalesce(v_headers->>'cf-connecting-ip', btrim(split_part(coalesce(v_headers->>'x-forwarded-for', ''), ',', 1)));
  IF nullif(v_ip, '') IS NOT NULL THEN
    v_ip_hash := encode(sha256(convert_to('summons-rsvp:' || p_event::text || ':' || v_ip, 'UTF8')), 'hex');
    DELETE FROM public.rsvp_attempts WHERE created_at < now() - interval '1 day';
    IF (SELECT count(*) FROM public.rsvp_attempts
          WHERE event_id = p_event AND ip_hash = v_ip_hash AND created_at > now() - interval '1 hour') >= 5 THEN
      RAISE EXCEPTION 'Too many RSVPs from this network. Try again in an hour.';
    END IF;
    INSERT INTO public.rsvp_attempts (event_id, ip_hash) VALUES (p_event, v_ip_hash);
  END IF;

  -- The table needs a unique email per event. Without one, the device id keeps a
  -- guest's answers on one row; failing that, a throwaway value.
  v_stored := coalesce(
    v_email,
    CASE WHEN v_device IS NOT NULL THEN 'device-' || lower(v_device) || '@noemail.com' END,
    'placeholder-' || gen_random_uuid() || '@noemail.com'
  );

  IF p_response = 'yes' AND NOT coalesce(e.unlimited_guests, false) AND e.guest_limit IS NOT NULL THEN
    SELECT count(*), count(*) FILTER (WHERE gender = p_gender)
      INTO v_going, v_going_gender
      FROM public.rsvps
      WHERE event_id = p_event AND status = 'yes' AND attendee_email <> v_stored;
    IF v_going >= e.guest_limit THEN RETURN 'full'; END IF;
    IF e.use_ratio_control THEN
      v_cap := floor(e.guest_limit * coalesce(e.male_ratio, 0.5));
      IF p_gender = 'female' THEN v_cap := e.guest_limit - v_cap; END IF;
      IF v_going_gender >= v_cap THEN RETURN 'full'; END IF;
    END IF;
  END IF;

  IF p_response = 'waitlist' THEN
    -- Moving to the waitlist frees any spot this guest held.
    DELETE FROM public.rsvps WHERE event_id = p_event AND attendee_email = v_stored;
    SELECT id INTO v_existing FROM public.waitlist WHERE event_id = p_event AND attendee_email = v_stored;
    IF v_existing IS NOT NULL THEN
      UPDATE public.waitlist SET attendee_name = v_name, gender = p_gender WHERE id = v_existing;
    ELSE
      INSERT INTO public.waitlist (event_id, attendee_name, attendee_email, gender)
      VALUES (p_event, v_name, v_stored, p_gender);
    END IF;
  ELSE
    DELETE FROM public.waitlist WHERE event_id = p_event AND attendee_email = v_stored;
    INSERT INTO public.rsvps (event_id, attendee_name, attendee_email, gender, status)
    VALUES (p_event, v_name, v_stored, p_gender, p_response)
    ON CONFLICT (event_id, attendee_email)
    DO UPDATE SET attendee_name = excluded.attendee_name, gender = excluded.gender, status = excluded.status;
  END IF;

  RETURN p_response;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.submit_rsvp(uuid, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_rsvp(uuid, text, text, text, text, text) TO anon, authenticated;
