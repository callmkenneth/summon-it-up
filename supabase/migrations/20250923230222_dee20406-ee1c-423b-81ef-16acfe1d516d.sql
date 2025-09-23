-- Disable RLS on rsvps table to allow public access
ALTER TABLE public.rsvps DISABLE ROW LEVEL SECURITY;

-- Disable RLS on waitlist table to allow public access  
ALTER TABLE public.waitlist DISABLE ROW LEVEL SECURITY;

-- Create function to get public waitlist data (similar to get_public_rsvps)
CREATE OR REPLACE FUNCTION public.get_public_waitlist(event_uuid uuid)
 RETURNS TABLE(id uuid, event_id uuid, attendee_name text, gender text, created_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  -- Return only non-sensitive waitlist data (no email addresses)
  -- SECURITY DEFINER allows this function to bypass RLS policies
  RETURN QUERY
  SELECT w.id, w.event_id, w.attendee_name, w.gender, w.created_at
  FROM public.waitlist w
  WHERE w.event_id = event_uuid;
END;
$function$