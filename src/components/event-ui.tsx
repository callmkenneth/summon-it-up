import { useEffect, useState } from "react";
import { CalendarDays, CheckCircle2, ChevronRight, Hourglass, MapPin, XCircle } from "lucide-react";
import { Mars, Venus } from "@/components/icons";
import { Panel } from "@/components/layout";
import { cn } from "@/lib/utils";
import { calendarUrl, formatDate, initials, mapsUrl, shortName, timeRange, type EventRow, type Guest, type Spots } from "@/lib/event";

/** Photo header for an event, with title over a scrim. */
export function EventHero({
  event,
  eyebrow,
  nav,
  className,
}: {
  event: EventRow;
  eyebrow?: string;
  nav: React.ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn("relative flex min-h-[300px] flex-col justify-between bg-night bg-cover bg-center md:min-h-[380px]", className)}
      style={{ backgroundImage: `url(${event.image_url || "/background-spirits.png"})` }}
    >
      <div className="absolute inset-0 bg-gradient-to-b from-night/30 via-night/20 to-night/85" aria-hidden />
      <div className="relative">{nav}</div>
      <div className="relative mx-auto w-full max-w-6xl px-5 pb-6 md:px-10 md:pb-12">
        {eyebrow && <p className="mb-2 text-[15px] font-medium text-white/90 md:text-[17px]">{eyebrow}</p>}
        <h1 className="font-bungee text-[30px] leading-[1.1] text-white [overflow-wrap:anywhere] md:text-[56px]">{event.title}</h1>
      </div>
    </header>
  );
}

function useCountdown(deadline?: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!deadline) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [deadline]);
  if (!deadline) return null;
  const diff = Math.max(0, new Date(deadline).getTime() - now);
  return {
    closed: diff === 0,
    days: Math.floor(diff / 86_400_000),
    hours: Math.floor((diff % 86_400_000) / 3_600_000),
    minutes: Math.floor((diff % 3_600_000) / 60_000),
    seconds: Math.floor((diff % 60_000) / 1000),
  };
}

export function Countdown({ deadline }: { deadline?: string | null }) {
  const t = useCountdown(deadline);
  if (!t) return null;
  if (t.closed) return <p className="text-sm font-semibold text-accent-strong">RSVPs are closed</p>;
  const units: [number, string][] = [
    [t.days, "days"],
    [t.hours, "hrs"],
    [t.minutes, "min"],
    [t.seconds, "sec"],
  ];
  return (
    <div className="flex flex-col gap-2">
      <p className="text-[13px] font-medium text-muted-foreground">RSVP closes in</p>
      <div className="grid grid-cols-4 gap-2" role="timer" aria-label={`${t.days} days ${t.hours} hours ${t.minutes} minutes left to RSVP`}>
        {units.map(([n, label]) => (
          <div key={label} className="flex flex-col items-center rounded-xl bg-primary-tint py-2.5">
            <span className="tabular font-bungee text-2xl text-primary">{String(n).padStart(2, "0")}</span>
            <span className="text-xs text-muted-foreground">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProgressBar({ value, full = false }: { value: number; full?: boolean }) {
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-primary-tint" role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("fill h-full rounded-full", full ? "bg-accent-strong" : "bg-gradient-primary")} style={{ width: `${Math.min(100, value * 100)}%` }} />
    </div>
  );
}

function RatioChip({ icon: Icon, label }: { icon: React.ComponentType<{ className?: string }>; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-tint px-3 py-1.5 text-[13px] font-medium">
      <Icon className="h-3.5 w-3.5 text-primary" aria-hidden />
      {label}
    </span>
  );
}

/** The scarcity signal: spots left, fill bar, ratio, countdown. */
export function ScarcityCard({ spots, deadline, children }: { spots: Spots; deadline?: string | null; children?: React.ReactNode }) {
  return (
    <Panel>
      {spots.unlimited ? (
        <div>
          <p className="text-base font-semibold">Open guest list</p>
          <p className="text-[13px] text-muted-foreground">{spots.taken} going so far</p>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-3">
            <span className={cn("tabular font-bungee text-[44px] leading-none", spots.full ? "text-accent-strong" : "text-primary")}>{spots.left}</span>
            <div>
              <p className="text-base font-semibold">{spots.full ? "spots left · event is full" : spots.left === 1 ? "spot left" : "spots left"}</p>
              <p className="text-[13px] text-muted-foreground">
                {spots.taken} of {spots.total} taken{!spots.full && spots.taken / spots.total >= 0.5 ? " · filling fast" : ""}
              </p>
            </div>
          </div>
          <ProgressBar value={spots.total ? spots.taken / spots.total : 0} full={spots.full} />
          {spots.male && spots.female && !spots.full && (
            <div className="flex flex-wrap gap-2">
              <RatioChip icon={Mars} label={`Men · ${spots.male.left} left`} />
              <RatioChip icon={Venus} label={`Women · ${spots.female.left} left`} />
            </div>
          )}
        </>
      )}
      {deadline && (
        <>
          <hr className="border-line" />
          <Countdown deadline={deadline} />
        </>
      )}
      {children}
    </Panel>
  );
}

function DetailRow({ icon: Icon, title, sub, href }: { icon: typeof MapPin; title: string; sub?: string; href?: string }) {
  return (
    <div className="flex items-center gap-3.5 py-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-tint">
        <Icon className="h-5 w-5 text-primary" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-[15px] font-semibold">{title}</p>
        {sub &&
          (href ? (
            <a href={href} target="_blank" rel="noreferrer" className="text-[13px] font-semibold text-accent-strong hover:underline">
              {sub}
            </a>
          ) : (
            <p className="text-[13px] text-muted-foreground">{sub}</p>
          ))}
      </div>
    </div>
  );
}

/** Date, place and description. `showLocation` is false until the guest has RSVP'd, when the host hides it. */
export function EventDetails({ event, showLocation = true, className }: { event: EventRow; showLocation?: boolean; className?: string }) {
  const hidden = event.hide_location_until_rsvp && !showLocation;
  return (
    <Panel className={cn("gap-1", className)}>
      <DetailRow icon={CalendarDays} title={formatDate(event.event_date)} sub={`${timeRange(event)} · Add to calendar`} href={calendarUrl(event)} />
      {hidden ? (
        <DetailRow icon={MapPin} title="Address shared after you RSVP" sub="The host keeps the location private" />
      ) : (
        <DetailRow icon={MapPin} title={event.location} sub="Get directions" href={mapsUrl(event.location)} />
      )}
      {event.description && <p className="pt-2 text-[15px] leading-relaxed text-muted-foreground">{event.description}</p>}
    </Panel>
  );
}

export type GuestStatus = "going" | "waitlist" | "no";

const STATUS = {
  going: { label: "Going", icon: CheckCircle2, tint: "bg-primary-tint", fg: "text-primary" },
  waitlist: { label: "Waitlist", icon: Hourglass, tint: "bg-pink-tint", fg: "text-accent-strong" },
  no: { label: "Can't go", icon: XCircle, tint: "bg-neutral-tint", fg: "text-muted-foreground" },
} as const;

export function Avatar({ name, status = "going", ring = false, size = 36 }: { name: string; status?: GuestStatus; ring?: boolean; size?: number }) {
  const s = STATUS[status];
  return (
    <span
      className={cn("flex shrink-0 items-center justify-center rounded-full text-[13px] font-semibold", s.tint, s.fg, ring && "ring-2 ring-white")}
      style={{ width: size, height: size }}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

export function GuestRow({
  guest,
  status,
  position,
  fullName = false,
  onRemove,
}: {
  guest: Guest;
  status: GuestStatus;
  position?: number;
  fullName?: boolean;
  onRemove?: () => void;
}) {
  const s = STATUS[status];
  return (
    <li className="flex h-14 items-center gap-3 border-b border-line px-1 last:border-b-0">
      <Avatar name={guest.attendee_name} status={status} />
      <span className={cn("min-w-0 flex-1 truncate text-[15px] font-medium", status === "no" && "text-muted-foreground")}>
        {fullName ? guest.attendee_name : shortName(guest.attendee_name)}
      </span>
      {position !== undefined ? (
        <span className="rounded-full bg-pink-tint px-2.5 py-0.5 text-[13px] font-semibold text-accent-strong">#{position}</span>
      ) : (
        // The group header already says the status; hosts get a clear action instead.
        !onRemove && <s.icon className={cn("h-5 w-5", s.fg)} aria-label={s.label} />
      )}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="h-10 shrink-0 rounded-full px-3.5 text-sm font-semibold text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
          aria-label={`Remove ${guest.attendee_name}`}
        >
          Remove
        </button>
      )}
    </li>
  );
}

export function StatusPill({ status, count }: { status: GuestStatus; count: number }) {
  const s = STATUS[status];
  return (
    <span className={cn("inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold", s.tint, s.fg)}>
      <s.icon className="h-4 w-4" aria-hidden />
      {s.label} · {count}
    </span>
  );
}

export function GuestGroup({
  status,
  guests,
  count,
  fullName,
  onRemove,
  limit,
}: {
  status: GuestStatus;
  guests: Guest[];
  count?: number;
  fullName?: boolean;
  onRemove?: (guest: Guest) => void;
  limit?: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const shown = limit && !expanded ? guests.slice(0, limit) : guests;
  return (
    <Panel className="gap-2 pb-2">
      <StatusPill status={status} count={count ?? guests.length} />
      {guests.length === 0 ? (
        <p className="py-3 text-sm text-muted-foreground">No one yet.</p>
      ) : (
        <ul>
          {shown.map((g, i) => (
            <GuestRow key={g.id} guest={g} status={status} position={status === "waitlist" ? i + 1 : undefined} fullName={fullName} onRemove={onRemove && (() => onRemove(g))} />
          ))}
        </ul>
      )}
      {limit && guests.length > limit && (
        <button type="button" onClick={() => setExpanded(!expanded)} className="h-11 text-sm font-semibold text-primary">
          {expanded ? "Show less" : `Show all ${guests.length}`}
        </button>
      )}
    </Panel>
  );
}

export function GoingSummary({ guests, onSeeAll }: { guests: Guest[]; onSeeAll?: () => void }) {
  if (guests.length === 0) return null;
  const first = guests.slice(0, 2).map((g) => g.attendee_name.split(" ")[0]);
  const others = guests.length - first.length;
  return (
    <Panel className="gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-[17px] font-bold">Who's going</h2>
        {onSeeAll && (
          <button type="button" onClick={onSeeAll} className="flex h-11 items-center gap-1 text-sm font-semibold text-primary">
            See all <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
      <div className="flex -space-x-2.5">
        {guests.slice(0, 6).map((g) => (
          <Avatar key={g.id} name={g.attendee_name} ring size={40} />
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        {first.join(", ")}
        {others > 0 ? ` and ${others} other${others === 1 ? "" : "s"}` : ""} {guests.length === 1 ? "is" : "are"} going
      </p>
    </Panel>
  );
}
