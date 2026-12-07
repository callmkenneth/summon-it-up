import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type EventRow = Tables<"events">;
export type Gender = "male" | "female";
export type Guest = { id: string; attendee_name: string; gender: string; created_at: string; status?: string; attendee_email?: string | null };
export type Guests = { yes: Guest[]; no: Guest[]; waitlist: Guest[] };

const PUBLIC_COLUMNS =
  "id, created_at, updated_at, title, description, location, event_date, start_time, end_time, guest_limit, unlimited_guests, male_ratio, female_ratio, use_ratio_control, rsvp_deadline, hide_location_until_rsvp, image_url, status";

/** Public event data (never includes the host's email). */
export async function loadPublicEvent(id: string): Promise<EventRow | null> {
  const view = await supabase.from("public_events").select("*").eq("id", id).maybeSingle();
  if (view.data) return view.data as EventRow;
  const direct = await supabase.from("events").select(PUBLIC_COLUMNS).eq("id", id).maybeSingle();
  if (direct.error) throw direct.error;
  return (direct.data as EventRow) ?? null;
}

/** Public guest lists (names and gender only, no emails). */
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

export const timeRange = (event: EventRow) => `${to12Hour(event.start_time)} – ${to12Hour(event.end_time)}`;

/** "Maya Ortiz" -> "Maya O." for public lists. */
export function shortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
}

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
