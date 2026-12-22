import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type EventRow = Tables<"events">;
export type Gender = "male" | "female";
export type Guest = { id: string; attendee_name: string; gender: string; created_at: string; status?: string; attendee_email?: string | null; photo_path?: string | null; emails_stopped?: boolean };
export type Guests = { yes: Guest[]; no: Guest[]; waitlist: Guest[] };

/** Public event data (never includes the host's email or manage token). */
export async function loadPublicEvent(id: string): Promise<EventRow | null> {
  const { data, error } = await supabase.rpc("get_public_event", { p_event: id });
  if (error) throw error;
  return (data as unknown as EventRow) ?? null;
}

/** Public guest lists (names, gender and photos, no emails). */
export async function loadPublicGuests(id: string): Promise<Guests> {
  const [rsvps, waitlist] = await Promise.all([
    supabase.rpc("get_public_rsvps", { event_uuid: id }),
    supabase.rpc("get_public_waitlist", { event_uuid: id }),
  ]);
  if (rsvps.error) throw rsvps.error;
  const all = (rsvps.data ?? []) as Guest[];
  return {
    yes: all.filter((r) => r.status === "yes"),
    no: all.filter((r) => r.status === "no"),
    waitlist: ((waitlist.data ?? []) as Guest[]).sort((a, b) => a.created_at.localeCompare(b.created_at)),
  };
}

export type Spots = {
  unlimited: boolean;
  total: number;
  taken: number;
  left: number;
  full: boolean;
  male?: { total: number; taken: number; left: number };
  female?: { total: number; taken: number; left: number };
};

export function getSpots(event: EventRow, going: Guest[]): Spots {
  const unlimited = !!event.unlimited_guests || !event.guest_limit;
  const total = event.guest_limit ?? 0;
  const taken = going.length;
  const spots: Spots = { unlimited, total, taken, left: Math.max(0, total - taken), full: !unlimited && taken >= total };
  if (event.use_ratio_control && !unlimited) {
    const maleTotal = Math.floor(total * (event.male_ratio ?? 0.5));
    const femaleTotal = total - maleTotal;
    const maleTaken = going.filter((g) => g.gender === "male").length;
    const femaleTaken = going.filter((g) => g.gender === "female").length;
    spots.male = { total: maleTotal, taken: maleTaken, left: Math.max(0, maleTotal - maleTaken) };
    spots.female = { total: femaleTotal, taken: femaleTaken, left: Math.max(0, femaleTotal - femaleTaken) };
  }
  return spots;
}

export const isRsvpClosed = (event: EventRow) => !!event.rsvp_deadline && new Date() > new Date(event.rsvp_deadline);

export function to12Hour(time?: string | null): string {
  if (!time) return "";
  const [h = 0, m = 0] = time.split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

export function formatDate(date?: string | null, style: "long" | "short" = "long"): string {
  if (!date) return "";
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-US", style === "long"
    ? { weekday: "long", month: "long", day: "numeric" }
    : { weekday: "short", month: "short", day: "numeric" });
}

/** Deadlines are stored in UTC. These two convert to the viewer's own time zone. */
export function toLocalInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const deadlineParts = (iso: string) => ({
  date: formatDate(toLocalInput(iso).slice(0, 10), "short"),
  time: new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
});

export const timeRange = (event: EventRow) => `${to12Hour(event.start_time)} – ${to12Hour(event.end_time)}`;

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

const stamp = (date: string, time: string) => `${date.replace(/-/g, "")}T${time.replace(/:/g, "").slice(0, 6).padEnd(6, "0")}`;

export function calendarUrl(event: EventRow): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${stamp(event.event_date, event.start_time)}/${stamp(event.event_date, event.end_time)}`,
    details: event.description ?? "",
    location: event.location ?? "",
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

export const mapsUrl = (location: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`;

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
