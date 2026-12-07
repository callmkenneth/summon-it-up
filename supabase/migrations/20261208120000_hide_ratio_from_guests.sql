-- Guests shouldn't learn how many spots go to men and to women.
-- The ratio stays in get_managed_event for the host; submit_rsvp still enforces it server-side.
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
    'rsvp_deadline', e.rsvp_deadline,
    'hide_location_until_rsvp', e.hide_location_until_rsvp,
    'image_url', e.image_url, 'status', e.status
  )
  FROM public.events e
  WHERE e.id = p_event;
$$;
