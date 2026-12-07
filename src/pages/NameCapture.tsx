import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Mars, Venus } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageShell, Panel } from "@/components/layout";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { EMAIL_RE, loadPublicEvent, type EventRow, type Gender } from "@/lib/event";

type Response = "yes" | "no" | "waitlist";
export type GuestState = { name?: string; email?: string; gender?: Gender };

const HEADINGS: Record<Response, { title: string; cta: string }> = {
  yes: { title: "Lock in your spot", cta: "Confirm RSVP" },
  no: { title: "Let the host know", cta: "Send my answer" },
  waitlist: { title: "Join the waitlist", cta: "Add me to the waitlist" },
};

const NameCapture = () => {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const prefill = (useLocation().state ?? {}) as GuestState;
  const [params] = useSearchParams();
  const response = (["yes", "no", "waitlist"].includes(params.get("response") ?? "") ? params.get("response") : "yes") as Response;

  const [event, setEvent] = useState<EventRow | null>(null);
  const [name, setName] = useState(prefill.name ?? "");
  const [email, setEmail] = useState(prefill.email ?? "");
  const [gender, setGender] = useState<Gender | "">((prefill.gender ?? params.get("gender") ?? "") as Gender | "");
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    loadPublicEvent(id).then(setEvent).catch(() => setEvent(null));
  }, [id]);

  const nameError = name.trim().length < 2 ? "Enter your name so the host knows who's coming." : "";
  const emailError = email && !EMAIL_RE.test(email.trim()) ? "That email doesn't look right." : "";
  const genderError = !gender ? "Pick one. The host balances the guest list by it." : "";
  const valid = !nameError && !emailError && !genderError;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!valid || !gender) return;
    setSubmitting(true);
    setError("");
    const guest: GuestState = { name: name.trim(), email: email.trim(), gender };
    try {
      if (response === "yes") {
        const { data: left, error: spotsError } = await supabase.rpc("get_gender_spots_remaining", { event_uuid: id, target_gender: gender });
        if (spotsError) throw spotsError;
        if (left <= 0) {
          navigate(`/waitlist-confirm/${id}?gender=${gender}`, { state: guest });
          return;
        }
      }

      const realEmail = guest.email || null;
      // The table needs a unique email, so guests who skip it get a throwaway address.
      const storedEmail = realEmail ?? `placeholder-${crypto.randomUUID()}@noemail.com`;
      const table = response === "waitlist" ? "waitlist" : "rsvps";

      // A guest who gives the same email twice updates their answer instead of duplicating it.
      const existing = realEmail
        ? (await supabase.from(table).select("id").eq("event_id", id).eq("attendee_email", realEmail).maybeSingle()).data
        : null;

      const row = response === "waitlist" ? { attendee_name: guest.name!, gender } : { attendee_name: guest.name!, gender, status: response };
      const { error: writeError } = existing
        ? await supabase.from(table).update(row).eq("id", existing.id)
        : await supabase.from(table).insert({ ...row, event_id: id, attendee_email: storedEmail });
      if (writeError) throw writeError;

      if (realEmail && response !== "no") {
        // Email is a nice-to-have; never block the RSVP on it.
        supabase.functions
          .invoke("send-rsvp-confirmation", { body: { eventId: id, email: realEmail, attendeeName: guest.name, status: response } })
          .catch(() => {});
      }

      if (response === "no") navigate(`/rejected/${id}`, { state: guest });
      else navigate(`/details/${id}${response === "waitlist" ? "?status=waitlist" : ""}`, { state: guest });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const head = HEADINGS[response];

  return (
    <PageShell className="px-4 py-6 md:py-14">
      <form onSubmit={handleSubmit} noValidate className="mx-auto flex max-w-md flex-col gap-4">
        <Link to={`/invite/${id}`} className="flex h-11 w-fit items-center gap-1.5 text-sm font-semibold text-primary">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Back to invite
        </Link>
        <div>
          <h1 className="font-bungee text-[28px] leading-tight text-ink md:text-[34px]">{head.title}</h1>
          {event && <p className="mt-1 text-[15px] text-muted-foreground">{event.title}</p>}
        </div>

        <Panel className="gap-5">
          <div className="flex flex-col gap-2">
            <Label htmlFor="name">Your name</Label>
            <Input
              id="name"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="First and last name"
              aria-invalid={touched && !!nameError}
              aria-describedby="name-help"
              autoFocus={!name}
              disabled={submitting}
            />
            <p id="name-help" className={cn("text-[13px]", touched && nameError ? "text-destructive" : "text-muted-foreground")}>
              {touched && nameError ? nameError : "Other guests see your first name and last initial."}
            </p>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">I am a</legend>
            <div className="grid grid-cols-2 gap-2.5" role="radiogroup">
              {(
                [
                  ["male", "Man", Mars],
                  ["female", "Woman", Venus],
                ] as const
              ).map(([value, label, Icon]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={gender === value}
                  onClick={() => setGender(value)}
                  disabled={submitting}
                  className={cn(
                    "flex h-12 items-center justify-center gap-2 rounded-xl border-[1.5px] text-[15px] font-semibold transition-colors",
                    gender === value ? "border-primary bg-primary-tint text-primary" : "border-line bg-white text-ink hover:border-primary/40",
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden /> {label}
                </button>
              ))}
            </div>
            {touched && genderError && <p className="text-[13px] text-destructive">{genderError}</p>}
          </fieldset>

          <div className="flex flex-col gap-2">
            <Label htmlFor="email">
              Email <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              aria-invalid={touched && !!emailError}
              disabled={submitting}
            />
            <p className={cn("text-[13px]", touched && emailError ? "text-destructive" : "text-muted-foreground")}>
              {touched && emailError ? emailError : "We'll send the details and any changes. Only the host sees it."}
            </p>
          </div>
        </Panel>

        {error && (
          <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        )}

        <Button type="submit" size="lg" disabled={submitting}>
          {submitting ? "Saving…" : head.cta}
        </Button>
      </form>
    </PageShell>
  );
};

export default NameCapture;
