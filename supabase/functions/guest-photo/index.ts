// Adds, removes and cleans up guest photos. The storage bucket accepts no writes from
// browsers, so every change comes through here and is checked against the database.
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");

const BUCKET = "guest-photos";
const MAX_BYTES = 200 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEVICE = /^[A-Za-z0-9-]{8,64}$/;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...corsHeaders } });

class BadRequest extends Error {}

const need = (value: unknown, pattern: RegExp, label: string): string => {
  if (typeof value !== "string" || !pattern.test(value)) throw new BadRequest(`Invalid ${label}`);
  return value;
};

const call = async (fn: string, args: Record<string, unknown>) => {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new BadRequest(error.message);
  return data;
};

function decodeJpeg(image: unknown): Uint8Array {
  if (typeof image !== "string" || image.length > Math.ceil(MAX_BYTES / 3) * 4) throw new BadRequest("Photo is missing or too large");
  let bytes: Uint8Array;
  try {
    bytes = Uint8Array.from(atob(image), (c) => c.charCodeAt(0));
  } catch {
    throw new BadRequest("Photo couldn't be read");
  }
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) throw new BadRequest("Photo must be a JPEG");
  return bytes;
}

/** Deletes files nobody should see any more. Safe to call at any time, by anyone. */
async function purge(): Promise<number> {
  const paths = ((await call("list_stale_photos", {})) ?? []) as string[];
  if (paths.length === 0) return 0;
  const { error } = await supabase.storage.from(BUCKET).remove(paths);
  if (error) throw error;
  await call("forget_photos", { p_paths: paths });
  return paths.length;
}

// The photo is already hidden by the time this runs; the daily job retries failures.
const tidy = () => purge().catch((e) => console.error("Photo cleanup failed:", e));

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const body = await req.json().catch(() => {
      throw new BadRequest("Invalid request");
    });

    switch (body.action) {
      case "upload": {
        const event = need(body.eventId, UUID, "event");
        const device = need(body.device, DEVICE, "device");
        const bytes = decodeJpeg(body.image);
        const path = `${event}/${crypto.randomUUID()}.jpg`;
        // Claim the slot first: this is the check that the caller is on the guest list.
        await call("set_guest_photo", { p_event: event, p_device: device, p_path: path });
        const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, { contentType: "image/jpeg", cacheControl: "3600" });
        if (error) {
          await call("remove_own_photo", { p_event: event, p_device: device });
          throw error;
        }
        await tidy();
        return json({ path });
      }
      case "remove":
        await call("remove_own_photo", { p_event: need(body.eventId, UUID, "event"), p_device: need(body.device, DEVICE, "device") });
        await tidy();
        return json({ ok: true });
      case "host-remove":
        await call("remove_guest_photo", { p_token: need(body.token, UUID, "manage link"), p_guest: need(body.guestId, UUID, "guest") });
        await tidy();
        return json({ ok: true });
      case "purge":
        return json({ deleted: await purge() });
      default:
        throw new BadRequest("Unknown action");
    }
  } catch (e) {
    if (e instanceof BadRequest) return json({ error: e.message }, 400);
    console.error("guest-photo error:", e);
    return json({ error: "Something went wrong" }, 500);
  }
});
