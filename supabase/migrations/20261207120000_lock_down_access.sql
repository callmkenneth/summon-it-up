-- Lock down data access.
--
-- Before this, RLS was off on events, rsvps and waitlist, so anyone holding the
-- public key could read every email and edit or delete any row. The manage link
-- was the same UUID as the invite link, so every guest could manage the event.
--
-- After this:
--   * Browsers have no direct table access. Everything goes through the
--     SECURITY DEFINER functions below, which return only what each caller
--     should see.
--   * Each event has a separate secret manage_token. Host actions require it.
--   * Event images can be uploaded and viewed, not changed or deleted.

-- 1. A secret manage token per event, separate from the public invite id.
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS manage_token uuid NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX IF NOT EXISTS events_manage_token_key ON public.events (manage_token);

-- 2. Row-level security on, every old policy gone, no direct grants.
DO $$
DECLARE
  t text;
  p record;
BEGIN
  FOREACH t IN ARRAY ARRAY['events', 'rsvps', 'waitlist', 'contact_requests'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = t LOOP
      EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, t);
    END LOOP;
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
  END LOOP;
END $$;

-- Views run as their owner and would bypass RLS, so close them too.
REVOKE ALL ON public.public_events FROM anon, authenticated;
DROP VIEW IF EXISTS public.rsvps_public;

-- 3. No function is callable from the browser unless granted at the end.
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated;

-- 4. Public reads.

CREATE OR REPLACE FUNCTION public.get_public_event(p_event uuid)
RETURNS json
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT json_build_object(
    'id', e.id, 'created_at', e.created_at, 'updated_at', e.updated_at,
    'title', e.title, 'description', e.description, 'location', e.location,
    'event_date', e.event_date, 'start_time', e.start_time, 'end_time', e.end_time,
    'guest_limit', e.guest_limit, 'unlimited_guests', e.unlimited_guests,
    'male_ratio', e.male_ratio, 'female_ratio', e.female_ratio,
    'use_ratio_control', e.use_ratio_control, 'rsvp_deadline', e.rsvp_deadline,
    'hide_location_until_rsvp', e.hide_location_until_rsvp,
    'image_url', e.image_url, 'status', e.status
  )
  FROM public.events e
  WHERE e.id = p_event;
$$;

-- 5. Creating an event returns the public id and the secret manage token.
CREATE OR REPLACE FUNCTION public.create_event(
  p_title text,
  p_description text,
  p_location text,
  p_event_date date,
  p_start_time time,
  p_end_time time,
  p_guest_limit integer DEFAULT NULL,
  p_unlimited_guests boolean DEFAULT false,
  p_male_ratio numeric DEFAULT 0.5,
  p_female_ratio numeric DEFAULT 0.5,
  p_use_ratio_control boolean DEFAULT false,
  p_rsvp_deadline timestamptz DEFAULT NULL,
  p_hide_location_until_rsvp boolean DEFAULT false,
  p_image_url text DEFAULT NULL,
  p_host_email text DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_id uuid;
  v_token uuid;
BEGIN
  -- Reuse the existing function for its input validation.
  SELECT c.id INTO v_id FROM public.create_public_event(
    p_title, p_description, p_location, p_event_date, p_start_time, p_end_time,
    p_guest_limit, p_unlimited_guests, p_male_ratio, p_female_ratio,
    p_use_ratio_control, p_rsvp_deadline, p_hide_location_until_rsvp,
    p_image_url, p_host_email
  ) c;
  SELECT e.manage_token INTO v_token FROM public.events e WHERE e.id = v_id;
  RETURN json_build_object('id', v_id, 'manage_token', v_token);
END;
$$;

-- 6. One call for a guest's answer. Capacity is checked here, not in the browser.
-- Returns 'yes', 'no', 'waitlist', or 'full' (nothing saved; offer the waitlist).
CREATE OR REPLACE FUNCTION public.submit_rsvp(
  p_event uuid,
  p_name text,
  p_gender text,
  p_response text,
  p_email text DEFAULT NULL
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

  SELECT * INTO e FROM public.events WHERE id = p_event FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Event not found'; END IF;
  IF e.status = 'cancelled' THEN RAISE EXCEPTION 'This event was cancelled'; END IF;
  IF e.rsvp_deadline IS NOT NULL AND now() > e.rsvp_deadline THEN RAISE EXCEPTION 'RSVPs are closed'; END IF;

  -- The table needs a unique email per event, so guests who skip it get a throwaway one.
  v_stored := coalesce(v_email, 'placeholder-' || gen_random_uuid() || '@noemail.com');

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
    SELECT id INTO v_existing FROM public.waitlist WHERE event_id = p_event AND attendee_email = v_stored;
    IF v_existing IS NOT NULL THEN
      UPDATE public.waitlist SET attendee_name = v_name, gender = p_gender WHERE id = v_existing;
    ELSE
      INSERT INTO public.waitlist (event_id, attendee_name, attendee_email, gender)
      VALUES (p_event, v_name, v_stored, p_gender);
    END IF;
  ELSE
    INSERT INTO public.rsvps (event_id, attendee_name, attendee_email, gender, status)
    VALUES (p_event, v_name, v_stored, p_gender, p_response)
    ON CONFLICT (event_id, attendee_email)
    DO UPDATE SET attendee_name = excluded.attendee_name, gender = excluded.gender, status = excluded.status;
  END IF;

  RETURN p_response;
END;
$$;

-- 7. Host functions. Each takes the secret manage token.

CREATE OR REPLACE FUNCTION public.get_managed_event(p_token uuid)
RETURNS json
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT json_build_object(
    'event', to_jsonb(e) - 'manage_token',
    'rsvps', coalesce((
      SELECT json_agg(json_build_object(
        'id', r.id, 'attendee_name', r.attendee_name, 'gender', r.gender, 'status', r.status,
        'created_at', r.created_at,
        'attendee_email', CASE WHEN r.attendee_email LIKE '%@noemail.com' OR r.attendee_email LIKE '%@placeholder.com' THEN NULL ELSE r.attendee_email END
      ) ORDER BY r.created_at)
      FROM public.rsvps r WHERE r.event_id = e.id), '[]'::json),
    'waitlist', coalesce((
      SELECT json_agg(json_build_object(
        'id', w.id, 'attendee_name', w.attendee_name, 'gender', w.gender, 'created_at', w.created_at,
        'attendee_email', CASE WHEN w.attendee_email LIKE '%@noemail.com' OR w.attendee_email LIKE '%@placeholder.com' THEN NULL ELSE w.attendee_email END
      ) ORDER BY w.created_at)
      FROM public.waitlist w WHERE w.event_id = e.id), '[]'::json)
  )
  FROM public.events e
  WHERE e.manage_token = p_token;
$$;

CREATE OR REPLACE FUNCTION public.update_managed_event(
  p_token uuid,
  p_title text,
  p_description text,
  p_location text,
  p_event_date date,
  p_start_time time,
  p_end_time time,
  p_guest_limit integer,
  p_rsvp_deadline timestamptz
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF length(btrim(p_title)) < 3 THEN RAISE EXCEPTION 'Title must be at least 3 characters'; END IF;
  IF length(btrim(p_location)) < 5 THEN RAISE EXCEPTION 'Add a full address'; END IF;
  IF p_guest_limit IS NOT NULL AND p_guest_limit < 1 THEN RAISE EXCEPTION 'Guest limit must be at least 1'; END IF;

  UPDATE public.events SET
    title = btrim(p_title),
    description = p_description,
    location = btrim(p_location),
    event_date = p_event_date,
    start_time = p_start_time,
    end_time = p_end_time,
    guest_limit = p_guest_limit,
    unlimited_guests = (p_guest_limit IS NULL),
    rsvp_deadline = p_rsvp_deadline
  WHERE manage_token = p_token AND status <> 'cancelled';
  IF NOT FOUND THEN RAISE EXCEPTION 'Event not found'; END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_managed_event(p_token uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.events SET status = 'cancelled' WHERE manage_token = p_token;
  IF NOT FOUND THEN RAISE EXCEPTION 'Event not found'; END IF;
END;
$$;

-- Removes a guest. If they were going, the first person on the waitlist takes the
-- spot. Returns the promoted guest's name, or null.
CREATE OR REPLACE FUNCTION public.remove_guest(p_token uuid, p_guest uuid, p_list text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_event uuid;
  v_status text;
  w public.waitlist%ROWTYPE;
BEGIN
  SELECT id INTO v_event FROM public.events WHERE manage_token = p_token FOR UPDATE;
  IF v_event IS NULL THEN RAISE EXCEPTION 'Event not found'; END IF;

  IF p_list = 'waitlist' THEN
    DELETE FROM public.waitlist WHERE id = p_guest AND event_id = v_event;
    IF NOT FOUND THEN RAISE EXCEPTION 'Guest not found'; END IF;
    RETURN NULL;
  END IF;

  DELETE FROM public.rsvps WHERE id = p_guest AND event_id = v_event RETURNING status INTO v_status;
  IF v_status IS NULL THEN RAISE EXCEPTION 'Guest not found'; END IF;
  IF v_status <> 'yes' THEN RETURN NULL; END IF;

  SELECT * INTO w FROM public.waitlist WHERE event_id = v_event ORDER BY created_at LIMIT 1;
  IF NOT FOUND THEN RETURN NULL; END IF;
  INSERT INTO public.rsvps (event_id, attendee_name, attendee_email, gender, status)
  VALUES (v_event, w.attendee_name, w.attendee_email, w.gender, 'yes')
  ON CONFLICT (event_id, attendee_email) DO UPDATE SET status = 'yes';
  DELETE FROM public.waitlist WHERE id = w.id;
  RETURN w.attendee_name;
END;
$$;

-- 8. The only functions the browser may call.
GRANT EXECUTE ON FUNCTION
  public.get_public_event(uuid),
  public.get_public_rsvps(uuid),
  public.get_public_waitlist(uuid),
  public.create_event(text, text, text, date, time, time, integer, boolean, numeric, numeric, boolean, timestamptz, boolean, text, text),
  public.submit_rsvp(uuid, text, text, text, text),
  public.get_managed_event(uuid),
  public.update_managed_event(uuid, text, text, text, date, time, time, integer, timestamptz),
  public.cancel_managed_event(uuid),
  public.remove_guest(uuid, uuid, text)
TO anon, authenticated;

-- Supabase grants new functions to anon by default; stop that for this schema.
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;

-- 9. Images: anyone may upload and view; no one may change or delete.
DROP POLICY IF EXISTS "Anyone can update event images" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can delete event images" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view event images" ON storage.objects;
-- The bucket is public, so image URLs still load without a SELECT policy;
-- dropping it stops anyone listing every uploaded file.
