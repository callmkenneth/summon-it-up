-- Guest photos ("Let them know how you feel with a face").
--
-- Files live in the public guest-photos bucket under random names. Browsers can't
-- write to the bucket: uploads and deletes go through the guest-photo edge function,
-- which calls the service-role functions below. A photo is tied to the guest's stored
-- key (event + attendee_email), so it follows them between the waitlist and the list.
--
-- Photos stop showing 30 days after the event. A daily job deletes the files.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('guest-photos', 'guest-photos', true, 204800, ARRAY['image/jpeg'])
ON CONFLICT (id) DO UPDATE
  SET public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

CREATE TABLE IF NOT EXISTS public.guest_devices (
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  guest_key text NOT NULL,
  device text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, guest_key)
);
CREATE INDEX IF NOT EXISTS guest_devices_lookup ON public.guest_devices (event_id, device);

-- No foreign key to events on purpose: the row must outlive a deleted event long
-- enough for the cleanup job to find and delete the file.
CREATE TABLE IF NOT EXISTS public.guest_photos (
  path text PRIMARY KEY,
  event_id uuid NOT NULL,
  guest_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  removed_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS guest_photos_current ON public.guest_photos (event_id, guest_key) WHERE removed_at IS NULL;

ALTER TABLE public.guest_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_photos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.guest_devices, public.guest_photos FROM anon, authenticated;

-- Guests who answered without an email already have their device id in the stored key.
INSERT INTO public.guest_devices (event_id, guest_key, device)
SELECT event_id, attendee_email, substring(attendee_email FROM '^device-(.+)@noemail\.com$')
FROM (SELECT event_id, attendee_email FROM public.rsvps UNION SELECT event_id, attendee_email FROM public.waitlist) g
WHERE attendee_email ~ '^device-.+@noemail\.com$'
ON CONFLICT DO NOTHING;

-- submit_rsvp is unchanged except that it records the device at the end.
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

  -- Remember which browser answered for this guest, so only it can set their photo.
  IF v_device IS NOT NULL THEN
    INSERT INTO public.guest_devices (event_id, guest_key, device)
    VALUES (p_event, v_stored, v_device)
    ON CONFLICT (event_id, guest_key) DO UPDATE SET device = excluded.device, updated_at = now();
  END IF;

  RETURN p_response;
END;
$$;

-- The guest this browser answered as, if they are still on a list.
CREATE OR REPLACE FUNCTION public.guest_key_for_device(p_event uuid, p_device text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT d.guest_key
  FROM public.guest_devices d
  WHERE d.event_id = p_event AND d.device = p_device
    AND (EXISTS (SELECT 1 FROM public.rsvps r WHERE r.event_id = d.event_id AND r.attendee_email = d.guest_key)
      OR EXISTS (SELECT 1 FROM public.waitlist w WHERE w.event_id = d.event_id AND w.attendee_email = d.guest_key))
  ORDER BY d.updated_at DESC
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_guest_photo(p_event uuid, p_guest_key text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.path
  FROM public.guest_photos p
  JOIN public.events e ON e.id = p.event_id
  WHERE p.event_id = p_event AND p.guest_key = p_guest_key AND p.removed_at IS NULL
    AND e.event_date >= current_date - 30;
$$;

-- Makes p_path this guest's photo and retires any earlier one.
CREATE OR REPLACE FUNCTION public.set_guest_photo(p_event uuid, p_device text, p_path text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_key text := public.guest_key_for_device(p_event, p_device);
BEGIN
  IF v_key IS NULL THEN RAISE EXCEPTION 'RSVP not found'; END IF;
  -- Locking the event keeps two uploads from the same guest from colliding.
  PERFORM 1 FROM public.events
    WHERE id = p_event AND status IS DISTINCT FROM 'cancelled' AND event_date >= current_date - 30
    FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'This event is over or was cancelled'; END IF;
  UPDATE public.guest_photos SET removed_at = now()
    WHERE event_id = p_event AND guest_key = v_key AND removed_at IS NULL;
  INSERT INTO public.guest_photos (path, event_id, guest_key) VALUES (p_path, p_event, v_key);
END;
$$;

CREATE OR REPLACE FUNCTION public.remove_own_photo(p_event uuid, p_device text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  UPDATE public.guest_photos SET removed_at = now()
  WHERE event_id = p_event AND removed_at IS NULL
    AND guest_key = public.guest_key_for_device(p_event, p_device);
$$;

-- Host: take down one guest's photo but keep their RSVP.
CREATE OR REPLACE FUNCTION public.remove_guest_photo(p_token uuid, p_guest uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_event uuid;
BEGIN
  SELECT id INTO v_event FROM public.events WHERE manage_token = p_token;
  IF v_event IS NULL THEN RAISE EXCEPTION 'Event not found'; END IF;
  UPDATE public.guest_photos SET removed_at = now()
  WHERE event_id = v_event AND removed_at IS NULL
    AND guest_key IN (
      SELECT attendee_email FROM public.rsvps WHERE id = p_guest AND event_id = v_event
      UNION
      SELECT attendee_email FROM public.waitlist WHERE id = p_guest AND event_id = v_event
    );
END;
$$;

-- Files that should no longer exist: replaced or removed photos, guests who were
-- taken off the list, deleted events, and events that ended over 30 days ago.
CREATE OR REPLACE FUNCTION public.list_stale_photos()
RETURNS SETOF text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.path
  FROM public.guest_photos p
  LEFT JOIN public.events e ON e.id = p.event_id
  WHERE p.removed_at IS NOT NULL
    OR e.id IS NULL
    OR e.event_date < current_date - 30
    OR NOT (EXISTS (SELECT 1 FROM public.rsvps r WHERE r.event_id = p.event_id AND r.attendee_email = p.guest_key)
         OR EXISTS (SELECT 1 FROM public.waitlist w WHERE w.event_id = p.event_id AND w.attendee_email = p.guest_key))
  LIMIT 500;
$$;

-- Called once the files are really gone, so a failed delete is retried next time.
CREATE OR REPLACE FUNCTION public.forget_photos(p_paths text[])
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  DELETE FROM public.guest_photos WHERE path = ANY (p_paths);
$$;

-- Guest lists now include each guest's photo. Adding a column means recreating them.
DROP FUNCTION IF EXISTS public.get_public_rsvps(uuid);
CREATE FUNCTION public.get_public_rsvps(event_uuid uuid)
RETURNS TABLE(id uuid, event_id uuid, attendee_name text, gender text, status text, created_at timestamptz, photo_path text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT r.id, r.event_id, r.attendee_name, r.gender, r.status, r.created_at,
         public.current_guest_photo(r.event_id, r.attendee_email)
  FROM public.rsvps r
  WHERE r.event_id = event_uuid;
$$;

DROP FUNCTION IF EXISTS public.get_public_waitlist(uuid);
CREATE FUNCTION public.get_public_waitlist(event_uuid uuid)
RETURNS TABLE(id uuid, event_id uuid, attendee_name text, gender text, created_at timestamptz, photo_path text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT w.id, w.event_id, w.attendee_name, w.gender, w.created_at,
         public.current_guest_photo(w.event_id, w.attendee_email)
  FROM public.waitlist w
  WHERE w.event_id = event_uuid;
$$;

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
        'created_at', r.created_at, 'photo_path', public.current_guest_photo(r.event_id, r.attendee_email),
        'attendee_email', CASE WHEN r.attendee_email LIKE '%@noemail.com' OR r.attendee_email LIKE '%@placeholder.com' THEN NULL ELSE r.attendee_email END
      ) ORDER BY r.created_at)
      FROM public.rsvps r WHERE r.event_id = e.id), '[]'::json),
    'waitlist', coalesce((
      SELECT json_agg(json_build_object(
        'id', w.id, 'attendee_name', w.attendee_name, 'gender', w.gender, 'created_at', w.created_at, 'photo_path', public.current_guest_photo(w.event_id, w.attendee_email),
        'attendee_email', CASE WHEN w.attendee_email LIKE '%@noemail.com' OR w.attendee_email LIKE '%@placeholder.com' THEN NULL ELSE w.attendee_email END
      ) ORDER BY w.created_at)
      FROM public.waitlist w WHERE w.event_id = e.id), '[]'::json)
  )
  FROM public.events e
  WHERE e.manage_token = p_token;
$$;

-- What the browser may call, and what only the edge function may call.
REVOKE EXECUTE ON FUNCTION
  public.get_public_rsvps(uuid), public.get_public_waitlist(uuid),
  public.guest_key_for_device(uuid, text), public.current_guest_photo(uuid, text),
  public.set_guest_photo(uuid, text, text), public.remove_own_photo(uuid, text),
  public.remove_guest_photo(uuid, uuid), public.list_stale_photos(), public.forget_photos(text[])
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_rsvps(uuid), public.get_public_waitlist(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION
  public.set_guest_photo(uuid, text, text), public.remove_own_photo(uuid, text),
  public.remove_guest_photo(uuid, uuid), public.list_stale_photos(), public.forget_photos(text[])
TO service_role;

-- Have the API pick up the new function signatures right away.
NOTIFY pgrst, 'reload schema';
