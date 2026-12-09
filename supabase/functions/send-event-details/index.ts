import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "npm:resend@2.0.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { button, detailsCard, esc, formatDate, formatDeadline, formatTime, gap, heading, layout, panel, para, safeTimeZone, siteUrl } from "../_shared/email.ts";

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
    // The secret manage token, not the public event id: knowing an invite link
    // must not be enough to have the manage link emailed somewhere.
    const { manageToken, email, timeZone } = await req.json();

    if (!manageToken || typeof manageToken !== "string" || !manageToken.trim()) return json({ error: "Invalid or missing manageToken" }, 400);
    if (!email || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return json({ error: "Invalid or missing email address" }, 400);

    const token = manageToken.trim();
    const tz = safeTimeZone(timeZone);

    const { data: event, error: eventError } = await supabase.from("events").select("*").eq("manage_token", token).single();
    if (eventError || !event) throw new Error("Event not found");

    const site = siteUrl();
    const inviteLink = `${site}/invite/${event.id}`;
    const manageLink = `${site}/manage/${token}`;

    const rows: [string, string][] = [
      ["Date", formatDate(event.event_date)],
      ["Time", `${formatTime(event.start_time)} – ${formatTime(event.end_time)}`],
      ["Location", event.location + (event.hide_location_until_rsvp ? " (hidden until guests RSVP)" : "")],
      ["Guest list", event.unlimited_guests || !event.guest_limit ? "Open guest list" : `${event.guest_limit} spots`],
    ];
    if (event.rsvp_deadline) rows.push(["RSVPs close", formatDeadline(event.rsvp_deadline, tz)]);

    const body = [
      button("Open your invite", inviteLink),
      para(inviteLink.replace(/^https?:\/\//, ""), { size: 13, center: true, top: 10 }),
      gap(),
      detailsCard(rows),
      gap(),
      panel(
        heading("Manage your event") +
          para("This private link lets you see who's coming, edit the details, or cancel. Keep it to yourself and save this email.", { size: 14, top: 6 }) +
          gap(14) +
          button("Manage event", manageLink, false),
      ),
    ].join("\n");

    const html = layout({
      preheader: `Your invite for ${event.title} is ready to share.`,
      title: event.title,
      intro: "Your invite is ready. Send the link to your guests and watch the RSVPs come in.",
      imageUrl: event.image_url,
      imageAlt: event.title,
      body,
      footerNote: "You're getting this because you created an event on Summons.",
    });

    const emailResponse = await resend.emails.send({
      from: "Summons <hello@summons.party>",
      to: [email.trim()],
      subject: `Your invite for ${event.title} is ready`,
      html,
    });

    // Resend reports failures in the response instead of throwing.
    if (emailResponse.error) throw new Error(emailResponse.error.message);

    return json(emailResponse);
  } catch (error: any) {
    console.error("Error in send-event-details function:", error);
    return json({ error: esc(error.message) }, 500);
  }
};

serve(handler);
