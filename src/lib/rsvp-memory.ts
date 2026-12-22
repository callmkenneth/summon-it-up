import type { Gender } from "@/lib/event";

export type RsvpResponse = "yes" | "no" | "waitlist";
export type SavedRsvp = { name: string; email?: string; gender: Gender; response: RsvpResponse; photo?: string };

const deviceKey = (eventId: string) => `summons:device:${eventId}`;
const rsvpKey = (eventId: string) => `summons:rsvp:${eventId}`;

// Private browsing or blocked storage shouldn't break the RSVP flow, so keep a copy
// in memory that lasts until the page is closed.
const memory = new Map<string, string>();
const read = (key: string) => {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
};
const write = (key: string, value: string) => {
  memory.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
};

/** A random id this browser keeps per event, so a changed answer updates the same guest. */
export const getDeviceId = (eventId: string) => {
  let id = read(deviceKey(eventId));
  if (!id) {
    id = crypto.randomUUID();
    write(deviceKey(eventId), id);
  }
  return id;
};

export const getSavedRsvp = (eventId: string): SavedRsvp | null => {
  const raw = read(rsvpKey(eventId));
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw) as SavedRsvp;
    return saved?.name && saved?.response ? saved : null;
  } catch {
    return null;
  }
};

export const saveRsvp = (eventId: string, rsvp: SavedRsvp) => write(rsvpKey(eventId), JSON.stringify(rsvp));
