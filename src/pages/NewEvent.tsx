import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ImagePlus, X } from "lucide-react";
import { Mars, Venus } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { PageShell, Panel, PanelLabel } from "@/components/layout";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { EMAIL_RE } from "@/lib/event";

const MAX_IMAGE = 5 * 1024 * 1024;

const initial = {
  title: "",
  description: "",
  eventDate: "",
  startTime: "",
  endTime: "",
  location: "",
  hideLocationUntilRsvp: false,
  guestLimit: "",
  unlimited: false,
  useRatioControl: false,
  maleRatio: 50,
  rsvpDeadline: "",
  hostEmail: "",
};

function Field({ id, label, hint, error, children }: { id: string; label: React.ReactNode; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {(error || hint) && <p className={cn("text-[13px]", error ? "text-destructive" : "text-muted-foreground")}>{error || hint}</p>}
    </div>
  );
}

function ToggleRow({ id, title, sub, checked, onChange }: { id: string; title: string; sub: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-center justify-between gap-4">
      <span>
        <span className="block text-[15px] font-semibold">{title}</span>
        <span className="block text-[13px] text-muted-foreground">{sub}</span>
      </span>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

const NewEvent = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [form, setForm] = useState(initial);
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const set = <K extends keyof typeof initial>(key: K, value: (typeof initial)[K]) => setForm((f) => ({ ...f, [key]: value }));
  const touch = (key: string) => setTouched((t) => ({ ...t, [key]: true }));

  const errors: Record<string, string> = {};
  if (form.title.trim().length < 3) errors.title = "Give it a name, at least 3 characters.";
  if (!form.description.trim()) errors.description = "Tell guests what the plan is.";
  if (!form.eventDate) errors.eventDate = "Pick a date.";
  if (!form.startTime) errors.startTime = "Add a start time.";
  if (!form.endTime) errors.endTime = "Add an end time.";
  if (form.location.trim().length < 5) errors.location = "Add an address guests can find.";
  if (image && image.size > MAX_IMAGE) errors.image = "That image is over 5 MB. Pick a smaller one.";
  const guestLimit = parseInt(form.guestLimit, 10);
  if (!form.unlimited && !(guestLimit > 0)) errors.guestLimit = "Set how many people can come, or switch on unlimited.";
  if (form.hostEmail && !EMAIL_RE.test(form.hostEmail.trim())) errors.hostEmail = "That email doesn't look right.";

  const basicsKeys = ["title", "description", "eventDate", "startTime", "endTime", "location", "image"];
  const basicsDone = basicsKeys.every((k) => !errors[k]);
  const show = (key: string) => (touched[key] ? errors[key] : undefined);

  const maleSpots = guestLimit > 0 ? Math.floor(guestLimit * (form.maleRatio / 100)) : 0;
  const femaleSpots = guestLimit > 0 ? guestLimit - maleSpots : 0;

  const pickImage = (file: File | null) => {
    setImage(file);
    setPreview(file ? URL.createObjectURL(file) : null);
    touch("image");
  };

  const next = () => {
    basicsKeys.forEach(touch);
    if (basicsDone) {
      setStep(2);
      window.scrollTo({ top: 0 });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) return next();
    Object.keys(errors).forEach(touch);
    if (!basicsDone) return setStep(1);
    if (Object.keys(errors).length) return;

    setSubmitting(true);
    try {
      let imageUrl: string | null = null;
      if (image) {
        const fileName = `${crypto.randomUUID()}.${image.name.split(".").pop()}`;
        const { error: uploadError } = await supabase.storage.from("event-images").upload(fileName, image);
        if (uploadError) {
          toast({ title: "Cover image didn't upload", description: "Your event was created without it.", variant: "destructive" });
        } else {
          imageUrl = supabase.storage.from("event-images").getPublicUrl(fileName).data.publicUrl;
        }
      }

      const hostEmail = form.hostEmail.trim() || null;
      const { data, error } = await supabase
        .rpc("create_event", {
          p_title: form.title.trim(),
          p_description: form.description.trim(),
          p_location: form.location.trim(),
          p_event_date: form.eventDate,
          p_start_time: form.startTime,
          p_end_time: form.endTime,
          p_guest_limit: form.unlimited ? null : guestLimit,
          p_unlimited_guests: form.unlimited,
          p_male_ratio: form.maleRatio / 100,
          p_female_ratio: (100 - form.maleRatio) / 100,
          p_use_ratio_control: !form.unlimited && form.useRatioControl,
          p_rsvp_deadline: form.rsvpDeadline ? new Date(form.rsvpDeadline).toISOString() : null,
          p_hide_location_until_rsvp: form.hideLocationUntilRsvp,
          p_image_url: imageUrl,
          p_host_email: hostEmail,
        });
      if (error) throw error;
      const created = data as unknown as { id: string; manage_token: string };

      let emailSent = false;
      if (hostEmail) {
        const { error: mailError } = await supabase.functions.invoke("send-event-details", { body: { manageToken: created.manage_token, email: hostEmail, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone } });
        emailSent = !mailError;
      }
      navigate(`/share?id=${created.id}&token=${created.manage_token}&emailSent=${emailSent}`);
    } catch (err) {
      toast({ title: "Couldn't create the event", description: err instanceof Error ? err.message : "Try again.", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageShell className="px-4 py-6 md:py-12">
      <form onSubmit={handleSubmit} noValidate className="mx-auto flex max-w-xl flex-col gap-4">
        <h1 className="font-bungee text-[28px] leading-tight md:text-[34px]">New event</h1>

        <div className="grid grid-cols-2 gap-1 rounded-full bg-neutral-tint p-1" role="tablist" aria-label="Steps">
          {(
            [
              [1, "Basics"],
              [2, "Guest list"],
            ] as const
          ).map(([n, label]) => (
            <button
              key={n}
              type="button"
              role="tab"
              aria-selected={step === n}
              onClick={() => (n === 1 ? setStep(1) : next())}
              className={cn("h-10 rounded-full text-sm font-semibold transition-colors", step === n ? "bg-white text-primary shadow-sm" : "text-muted-foreground")}
            >
              {label}
            </button>
          ))}
        </div>

        {step === 1 ? (
          <>
            <Panel>
              <PanelLabel>Cover image</PanelLabel>
              {preview ? (
                <div className="relative aspect-video overflow-hidden rounded-xl bg-neutral-tint">
                  <img src={preview} alt="Cover preview" className="h-full w-full object-cover" />
                  <Button type="button" size="icon" variant="light" className="absolute right-2 top-2" onClick={() => pickImage(null)} aria-label="Remove image">
                    <X />
                  </Button>
                </div>
              ) : (
                <label
                  htmlFor="image"
                  className="flex aspect-video cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-[1.5px] border-dashed border-primary/40 bg-primary-tint/50 text-primary hover:bg-primary-tint"
                >
                  <ImagePlus className="h-7 w-7" aria-hidden />
                  <span className="text-[15px] font-semibold">Add a cover photo</span>
                </label>
              )}
              <input id="image" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => pickImage(e.target.files?.[0] ?? null)} />
              <p className={cn("text-[13px]", show("image") ? "text-destructive" : "text-muted-foreground")}>
                {show("image") || "Recommended 1920 × 1080 px (16:9, landscape). JPG, PNG or WebP up to 5 MB. It sits behind the title, so keep faces out of the bottom third."}
              </p>
            </Panel>

            <Panel className="gap-5">
              <Field id="title" label="Event name" error={show("title")}>
                <Input id="title" value={form.title} onChange={(e) => set("title", e.target.value)} onBlur={() => touch("title")} placeholder="Rooftop Supper Club" aria-invalid={!!show("title")} />
              </Field>
              <Field id="description" label="What's the plan?" error={show("description")}>
                <Textarea
                  id="description"
                  rows={4}
                  value={form.description}
                  onChange={(e) => set("description", e.target.value)}
                  onBlur={() => touch("description")}
                  placeholder="Dinner, drinks, dress code, what to bring…"
                  aria-invalid={!!show("description")}
                />
              </Field>
            </Panel>

            <Panel className="gap-5">
              <Field id="eventDate" label="Date" error={show("eventDate")}>
                <Input id="eventDate" type="date" value={form.eventDate} onChange={(e) => set("eventDate", e.target.value)} onBlur={() => touch("eventDate")} aria-invalid={!!show("eventDate")} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field id="startTime" label="Starts" error={show("startTime")}>
                  <Input id="startTime" type="time" value={form.startTime} onChange={(e) => set("startTime", e.target.value)} onBlur={() => touch("startTime")} aria-invalid={!!show("startTime")} />
                </Field>
                <Field id="endTime" label="Ends" error={show("endTime")}>
                  <Input id="endTime" type="time" value={form.endTime} onChange={(e) => set("endTime", e.target.value)} onBlur={() => touch("endTime")} aria-invalid={!!show("endTime")} />
                </Field>
              </div>
              <Field id="location" label="Address" error={show("location")}>
                <Input
                  id="location"
                  autoComplete="street-address"
                  value={form.location}
                  onChange={(e) => set("location", e.target.value)}
                  onBlur={() => touch("location")}
                  placeholder="123 Main St, Brooklyn"
                  aria-invalid={!!show("location")}
                />
              </Field>
              <ToggleRow
                id="hideLocation"
                title="Hide the address until they RSVP"
                sub="Only guests who say yes see where it is."
                checked={form.hideLocationUntilRsvp}
                onChange={(v) => set("hideLocationUntilRsvp", v)}
              />
            </Panel>
          </>
        ) : (
          <>
            <Panel className="gap-5">
              <ToggleRow id="unlimited" title="Unlimited guests" sub="No cap, no waitlist." checked={form.unlimited} onChange={(v) => set("unlimited", v)} />
              {!form.unlimited && (
                <Field id="guestLimit" label="How many people can come?" hint="Once it's full, new guests go to a waitlist." error={show("guestLimit")}>
                  <Input
                    id="guestLimit"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={form.guestLimit}
                    onChange={(e) => set("guestLimit", e.target.value)}
                    onBlur={() => touch("guestLimit")}
                    placeholder="30"
                    aria-invalid={!!show("guestLimit")}
                  />
                </Field>
              )}
            </Panel>

            {!form.unlimited && (
              <Panel className="gap-5">
                <ToggleRow
                  id="ratio"
                  title="Balance the guest list"
                  sub="Set how many spots go to men and to women. Each side fills on its own."
                  checked={form.useRatioControl}
                  onChange={(v) => set("useRatioControl", v)}
                />
                {form.useRatioControl && (
                  <>
                    <Slider value={[form.maleRatio]} onValueChange={([v]) => set("maleRatio", v)} min={10} max={90} step={5} aria-label="Share of spots for men" />
                    <div className="grid grid-cols-2 gap-3">
                      {(
                        [
                          ["Men", Mars, form.maleRatio, maleSpots],
                          ["Women", Venus, 100 - form.maleRatio, femaleSpots],
                        ] as const
                      ).map(([label, Icon, pct, n]) => (
                        <div key={label} className="flex flex-col gap-0.5 rounded-xl bg-primary-tint px-4 py-3">
                          <span className="flex items-center gap-1.5 text-[13px] font-medium text-primary">
                            <Icon className="h-3.5 w-3.5" aria-hidden /> {label} · {pct}%
                          </span>
                          <span className="tabular font-bungee text-2xl text-primary">{guestLimit > 0 ? n : "–"}</span>
                          <span className="text-xs text-muted-foreground">spots</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </Panel>
            )}

            <Panel className="gap-5">
              <Field id="rsvpDeadline" label={<>RSVP deadline <span className="font-normal text-muted-foreground">(optional)</span></>} hint="Guests see a countdown. A real deadline gets faster answers.">
                <Input id="rsvpDeadline" type="datetime-local" value={form.rsvpDeadline} onChange={(e) => set("rsvpDeadline", e.target.value)} />
              </Field>
              <Field
                id="hostEmail"
                label={<>Your email <span className="font-normal text-muted-foreground">(optional)</span></>}
                hint="We'll send you the invite and manage links so you don't lose them."
                error={show("hostEmail")}
              >
                <Input
                  id="hostEmail"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={form.hostEmail}
                  onChange={(e) => set("hostEmail", e.target.value)}
                  onBlur={() => touch("hostEmail")}
                  placeholder="you@example.com"
                  aria-invalid={!!show("hostEmail")}
                />
              </Field>
            </Panel>
          </>
        )}

        <div className="flex gap-3">
          {step === 2 && (
            <Button type="button" variant="outline" size="lg" onClick={() => setStep(1)}>
              Back
            </Button>
          )}
          <Button type="submit" size="lg" className="flex-1" disabled={submitting}>
            {step === 1 ? "Next: guest list" : submitting ? "Creating…" : "Create invite link"}
          </Button>
        </div>
      </form>
    </PageShell>
  );
};

export default NewEvent;
