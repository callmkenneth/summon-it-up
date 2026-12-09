import { useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { Check, Copy, Lock, Mail, Share2 } from "lucide-react";
import { Visual } from "@/components/visual";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState, MessageState, PageShell, Panel, PanelLabel } from "@/components/layout";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { EMAIL_RE, formatDate, loadPublicEvent, type EventRow } from "@/lib/event";

function LinkBox({ label, url, note, primary = false }: { label: string; url: string; note: string; primary?: boolean }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const share = () => navigator.share({ title: label, url }).catch(() => {});
  return (
    <Panel className={cn(primary && "border-primary/30")}>
      <div>
        <h2 className="flex items-center gap-2 text-[17px] font-bold">
          {!primary && <Lock className="h-4 w-4 text-muted-foreground" aria-hidden />} {label}
        </h2>
        <p className="text-[13px] text-muted-foreground">{note}</p>
      </div>
      <div className="flex min-w-0 items-center rounded-xl bg-neutral-tint px-4 py-3">
        <span className="truncate text-sm">{url.replace(/^https?:\/\//, "")}</span>
      </div>
      <div className="flex gap-2.5">
        <Button variant={primary ? "default" : "outline"} className="flex-1" onClick={copy} aria-live="polite">
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          {copied ? "Copied" : "Copy link"}
        </Button>
        {primary && typeof navigator.share === "function" && (
          <Button variant="tint" size="icon" className="h-12 w-12" onClick={share} aria-label="Share invite">
            <Share2 />
          </Button>
        )}
      </div>
    </Panel>
  );
}

const Share = () => {
  const [params] = useSearchParams();
  const id = params.get("id");
  const token = params.get("token");
  const [event, setEvent] = useState<EventRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [mail, setMail] = useState<"idle" | "sending" | "sent" | "error">(params.get("emailSent") === "true" ? "sent" : "idle");

  useEffect(() => {
    if (!id) return;
    loadPublicEvent(id)
      .then(setEvent)
      .catch(() => setEvent(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (!id || !token) return <Navigate to="/newevent" replace />;
  if (loading) return <LoadingState />;
  if (!event) return <MessageState title="Event not found" body="We couldn't load this event. Check the link and try again." />;

  const origin = window.location.origin;
  const invite = `${origin}/invite/${id}`;
  const manage = `${origin}/manage/${token}`;

  const sendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email.trim())) return;
    setMail("sending");
    const { error } = await supabase.functions.invoke("send-event-details", { body: { manageToken: token, email: email.trim(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone } });
    setMail(error ? "error" : "sent");
  };

  return (
    <PageShell className="px-4 py-6 md:py-12">
      <div className="mx-auto flex max-w-xl flex-col gap-4">
        <div className="flex flex-col items-center text-center">
          <Visual name="ghost-surprised" size={112} className="mb-2" />
          <h1 className="font-bungee text-[28px] leading-tight md:text-[34px]">Your invite is live</h1>
          <p className="mt-1 text-[15px] text-muted-foreground">
            {event.title} · {formatDate(event.event_date, "short")}
          </p>
        </div>

        <LinkBox primary label="Invite link" url={invite} note="Send this to guests. They RSVP without an account." />
        <LinkBox label="Manage link" url={manage} note="Keep this one private. It's how you edit the event and the guest list." />

        <Panel tint>
          <PanelLabel>Email me both links</PanelLabel>
          {mail === "sent" ? (
            <p className="flex items-center gap-2 text-[15px] font-semibold text-primary">
              <Mail className="h-4 w-4" aria-hidden /> Sent. Check your inbox.
            </p>
          ) : (
            <form onSubmit={sendEmail} className="flex flex-col gap-2.5 sm:flex-row">
              <Input type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" aria-label="Your email" />
              <Button type="submit" disabled={!EMAIL_RE.test(email.trim()) || mail === "sending"}>
                {mail === "sending" ? "Sending…" : "Send"}
              </Button>
            </form>
          )}
          {mail === "error" && <p className="text-[13px] text-destructive">That didn't send. Copy the links above instead.</p>}
        </Panel>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Button asChild size="lg" variant="outline" className="sm:flex-1">
            <Link to={`/invite/${id}`}>Preview the invite</Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="sm:flex-1">
            <Link to={`/manage/${token}`}>Open manage page</Link>
          </Button>
        </div>
      </div>
    </PageShell>
  );
};

export default Share;
