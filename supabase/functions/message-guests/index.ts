// Emails a host's message to their guests. Each guest gets their own email, so
// addresses are never shared, with a link that stops messages about this event.
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { button, detailsCard, formatDate, formatTime, gap, layout, panel, para, siteUrl } from "../_shared/email.ts";

const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LISTS = ["yes", "waitlist", "no"];
const MAX_MESSAGE = 1000;
const BATCH = 100; // Resend's limit per call

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...corsHeaders } });

type Recipient = { email: string; stop_token: string };

/** Returns the HTTP status, or 0 if Resend couldn't be reached. */
async function sendBatch(emails: unknown[]): Promise<number> {
  try {
    const res = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: { Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`, "Content-Type": "application/json" },
      body: JSON.stringify(emails),
    });
    if (!res.ok) console.error("Resend refused a batch:", res.status, await res.text());
    return res.status;
  } catch (e) {
    console.error("Resend request failed:", e);
    return 0;
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { manageToken, message, lists } = await req.json().catch(() => ({}));
    if (typeof manageToken !== "string" || !UUID.test(manageToken)) return json({ error: "Invalid manage link" }, 400);
    const text = typeof message === "string" ? message.trim() : "";
    if (!text || text.length > MAX_MESSAGE) return json({ error: `Write a message of up to ${MAX_MESSAGE} characters.` }, 400);
    if (!Array.isArray(lists) || !lists.length || !lists.every((l) => LISTS.includes(l))) return json({ error: "Pick who to message." }, 400);

    const { data, error } = await supabase.rpc("start_host_message", { p_token: manageToken, p_lists: lists });
    if (error) return json({ error: error.message }, 400);
    const { message_id, event, recipients } = data as { message_id: string; event: Record<string, string>; recipients: Recipient[] };

    const site = siteUrl();
    const paragraphs = text.split(/\n+/).filter((p) => p.trim());
    // No address here: guests on the waitlist or who said no may not be allowed to see it.
    const body = [
      panel(paragraphs.map((p, i) => para(p, { color: "#2A0A3B", top: i ? 12 : 0 })).join("")),
      gap(),
      detailsCard([
        ["Date", formatDate(event.event_date)],
        ["Time", `${formatTime(event.start_time)} – ${formatTime(event.end_time)}`],
        ...(event.status === "cancelled" ? ([["Status", "Cancelled"]] as [string, string][]) : []),
      ]),
      gap(),
      button("View invite", `${site}/invite/${event.id}`),
    ].join("\n");

    const build = ({ email, stop_token }: Recipient) => {
      const stopUrl = `${site}/stop-emails/${stop_token}`;
      return {
        from: "Summons <hello@summons.party>",
        to: [email],
        subject: `Message from your host: ${event.title}`,
        html: layout({
          preheader: text.slice(0, 120),
          title: "A message from your host",
          eventName: event.title,
          intro: "Your host sent this to their guests:",
          imageUrl: event.image_url,
          imageAlt: event.title,
          body,
          footerNote: "You're getting this because you added your email when you RSVP'd on Summons. Replies don't reach the host.",
          footerLink: { label: "Stop messages about this event", href: stopUrl },
        }),
        text: `A message from your host about ${event.title}:\n\n${text}\n\nView invite: ${site}/invite/${event.id}\nStop messages about this event: ${stopUrl}`,
        headers: { "List-Unsubscribe": `<${stopUrl}>` },
      };
    };

    let sent = 0;
    let status = 200;
    for (let i = 0; i < recipients.length; i += BATCH) {
      const chunk = recipients.slice(i, i + BATCH);
      status = await sendBatch(chunk.map(build));
      if (status < 200 || status > 299) break;
      sent += chunk.length;
    }
    if (sent === 0) {
      await supabase.rpc("undo_host_message", { p_message: message_id });
      const why = status === 429 ? "Summons has reached its email limit for now" : "The email service didn't accept your message";
      return json({ error: `${why}, so nothing was sent. Try again ${status === 429 ? "tomorrow" : "later"}.` }, 502);
    }
    return json({ sent, total: recipients.length });
  } catch (e) {
    console.error("message-guests error:", e);
    return json({ error: "Something went wrong. Try again." }, 500);
  }
});
