-- Hosts can change the cover image after creating an event, and email their guests.
--
-- Guests' addresses aren't verified, so messages are limited: 3 per event per day, up to
-- 500 guests each, and every email carries a private link that stops them for that event.

CREATE TABLE IF NOT EXISTS public.host_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  recipients integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS host_messages_lookup ON public.host_messages (event_id, created_at);

CREATE TABLE IF NOT EXISTS public.guest_email_prefs (
  token uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  email text NOT NULL,
  stopped_at timestamptz,
  UNIQUE (event_id, email)
);

ALTER TABLE public.host_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_email_prefs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.host_messages, public.guest_email_prefs FROM anon, authenticated;

-- Host: change the cover, or pass null to go back to the default art.
CREATE OR REPLACE FUNCTION public.set_event_cover(p_token uuid, p_image_url text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_image_url IS NOT NULL
     AND p_image_url !~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/event-images/[A-Za-z0-9._-]+$' THEN
    RAISE EXCEPTION 'Invalid image';
  END IF;
  UPDATE public.events SET image_url = p_image_url WHERE manage_token = p_token AND status IS DISTINCT FROM 'cancelled';
  IF NOT FOUND THEN RAISE EXCEPTION 'Event not found'; END IF;
END;
$$;

-- Checks the limits, records the message, and returns who to send it to.
-- Only the message-guests edge function may call this.
CREATE OR REPLACE FUNCTION public.start_host_message(p_token uuid, p_lists text[])
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  e public.events%ROWTYPE;
  v_emails text[];
  v_id uuid;
BEGIN
  -- The lock stops two sends at once from both slipping under the limit.
  SELECT * INTO e FROM public.events WHERE manage_token = p_token FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Event not found'; END IF;
  IF e.event_date < current_date - 30 THEN RAISE EXCEPTION 'This event ended too long ago to message guests.'; END IF;
  IF (SELECT count(*) FROM public.host_messages WHERE event_id = e.id AND created_at > now() - interval '1 day') >= 3 THEN
    RAISE EXCEPTION 'You can send 3 messages a day. Try again tomorrow.';
  END IF;

  SELECT array_agg(g.email) INTO v_emails FROM (
    SELECT r.attendee_email AS email FROM public.rsvps r WHERE r.event_id = e.id AND r.status = ANY (p_lists)
    UNION
    SELECT w.attendee_email FROM public.waitlist w WHERE w.event_id = e.id AND 'waitlist' = ANY (p_lists)
  ) g
  WHERE g.email NOT LIKE '%@noemail.com' AND g.email NOT LIKE '%@placeholder.com'
    AND NOT EXISTS (SELECT 1 FROM public.guest_email_prefs s WHERE s.event_id = e.id AND s.email = g.email AND s.stopped_at IS NOT NULL);
  IF v_emails IS NULL THEN RAISE EXCEPTION 'None of those guests can be emailed.'; END IF;
  IF cardinality(v_emails) > 500 THEN RAISE EXCEPTION 'You can email up to 500 guests at once.'; END IF;

  INSERT INTO public.guest_email_prefs (event_id, email) SELECT e.id, unnest(v_emails) ON CONFLICT DO NOTHING;
  INSERT INTO public.host_messages (event_id, recipients) VALUES (e.id, cardinality(v_emails)) RETURNING id INTO v_id;

  RETURN json_build_object(
    'message_id', v_id,
    'event', json_build_object('id', e.id, 'title', e.title, 'event_date', e.event_date, 'start_time', e.start_time,
                               'end_time', e.end_time, 'image_url', e.image_url, 'status', e.status),
    'recipients', (SELECT json_agg(json_build_object('email', s.email, 'stop_token', s.token))
                   FROM public.guest_email_prefs s WHERE s.event_id = e.id AND s.email = ANY (v_emails))
  );
END;
$$;

-- Nothing was sent, so don't count it against the daily limit.
CREATE OR REPLACE FUNCTION public.undo_host_message(p_message uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  DELETE FROM public.host_messages WHERE id = p_message;
$$;

-- Guest: stop this host's messages. The token comes from the link in the email.
CREATE OR REPLACE FUNCTION public.stop_host_messages(p_token uuid)
RETURNS text
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  UPDATE public.guest_email_prefs s SET stopped_at = coalesce(s.stopped_at, now())
  FROM public.events e
  WHERE s.token = p_token AND e.id = s.event_id
  RETURNING e.title;
$$;

-- The host's view now shows which guests stopped messages.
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
        'emails_stopped', EXISTS (SELECT 1 FROM public.guest_email_prefs s WHERE s.event_id = r.event_id AND s.email = r.attendee_email AND s.stopped_at IS NOT NULL),
        'attendee_email', CASE WHEN r.attendee_email LIKE '%@noemail.com' OR r.attendee_email LIKE '%@placeholder.com' THEN NULL ELSE r.attendee_email END
      ) ORDER BY r.created_at)
      FROM public.rsvps r WHERE r.event_id = e.id), '[]'::json),
    'waitlist', coalesce((
      SELECT json_agg(json_build_object(
        'id', w.id, 'attendee_name', w.attendee_name, 'gender', w.gender, 'created_at', w.created_at, 'photo_path', public.current_guest_photo(w.event_id, w.attendee_email),
        'emails_stopped', EXISTS (SELECT 1 FROM public.guest_email_prefs s WHERE s.event_id = w.event_id AND s.email = w.attendee_email AND s.stopped_at IS NOT NULL),
        'attendee_email', CASE WHEN w.attendee_email LIKE '%@noemail.com' OR w.attendee_email LIKE '%@placeholder.com' THEN NULL ELSE w.attendee_email END
      ) ORDER BY w.created_at)
      FROM public.waitlist w WHERE w.event_id = e.id), '[]'::json)
  )
  FROM public.events e
  WHERE e.manage_token = p_token;
$$;

REVOKE EXECUTE ON FUNCTION
  public.set_event_cover(uuid, text), public.start_host_message(uuid, text[]),
  public.undo_host_message(uuid), public.stop_host_messages(uuid)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_event_cover(uuid, text), public.stop_host_messages(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_host_message(uuid, text[]), public.undo_host_message(uuid) TO service_role;

NOTIFY pgrst, 'reload schema';
