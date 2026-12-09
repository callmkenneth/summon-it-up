import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "npm:resend@2.0.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { button, calendarUrl, detailsCard, esc, formatDate, formatTime, gap, layout, para, siteUrl } from "../_shared/email.ts";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));
const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...corsHeaders } });

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { eventId, email, attendeeName, status } = await req.json();

    if (!eventId || typeof eventId !== "string" || !eventId.trim()) return json({ error: "Invalid or missing eventId" }, 400);
    if (!email || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return json({ error: "Invalid or missing email address" }, 400);
    if (!attendeeName || typeof attendeeName !== "string" || !attendeeName.trim()) return json({ error: "Invalid or missing attendee name" }, 400);
    if (!["yes", "no", "waitlist"].includes(status)) return json({ error: "Invalid status. Must be 'yes', 'no', or 'waitlist'" }, 400);

    const name = attendeeName.trim().substring(0, 100);
    const first = name.split(/\s+/)[0];

    const { data: event, error: eventError } = await supabase.from("events").select("*").eq("id", eventId.trim()).single();
    if (eventError || !event) throw new Error("Event not found");

    const inviteLink = `${siteUrl()}/invite/${event.id}`;
    const when: [string, string][] = [
      ["Date", formatDate(event.event_date)],
      ["Time", `${formatTime(event.start_time)} – ${formatTime(event.end_time)}`],
    ];

    let title: string;
    let intro: string;
    let subject: string;
    let footerNote: string;
    let body: string;

    if (status === "yes") {
      title = "You're going!";
      intro = `${first}, you're on the guest list. Here's everything you need for the night.`;
      subject = `You're going to ${event.title}`;
      footerNote = "You're getting this because you RSVP'd to an event on Summons.";
      body = [
        detailsCard([...when, ["Location", event.location]]),
        gap(),
        button("Add to calendar", calendarUrl(event)),
        gap(12),
        button("View invite", inviteLink, false),
        gap(),
        para("Plans changed? Update your answer on the invite page so someone else can take your spot.", { size: 14 }),
      ].join("\n");
    } else if (status === "waitlist") {
      title = "You're on the waitlist";
      intro = `${first}, the guest list is full right now. If a spot opens up, the host can move you in and we'll email you right away.`;
      subject = `You're on the waitlist for ${event.title}`;
      footerNote = "You're getting this because you joined a waitlist on Summons.";
      const location: [string, string] = event.hide_location_until_rsvp
        ? ["Location", "Shared once you're on the guest list"]
        : ["Location", event.location];
      body = [detailsCard([...when, location]), gap(), button("View invite", inviteLink)].join("\n");
    } else {
      title = "Thanks for letting them know";
      intro = `${first}, we've told the host you can't make it. If your plans change, you can update your answer on the invite page.`;
      subject = `Your RSVP for ${event.title}`;
      footerNote = "You're getting this because you RSVP'd to an event on Summons.";
      body = button("View invite", inviteLink);
    }

    const html = layout({
      preheader: intro,
      title,
      eventName: event.title,
      intro,
      imageUrl: event.image_url,
      imageAlt: event.title,
      body,
      footerNote,
    });

    const emailResponse = await resend.emails.send({
      from: "Summons <hello@summons.party>",
      to: [email.trim()],
      subject,
      html,
    });

    // Resend reports failures in the response instead of throwing.
    if (emailResponse.error) throw new Error(emailResponse.error.message);

    return json(emailResponse);
  } catch (error: any) {
    console.error("Error in send-rsvp-confirmation function:", error);
    return json({ error: esc(error.message) }, 500);
  }
};

serve(handler);
