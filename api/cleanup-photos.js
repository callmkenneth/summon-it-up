// Runs daily (see "crons" in vercel.json). Asks Supabase to delete guest photos that
// were removed or whose event ended over 30 days ago. Needs no secret: the purge only
// ever deletes files that are already due for deletion.

const SUPABASE_URL = "https://nyhjatxtxbmjhuwbkpmi.supabase.co";
const SUPABASE_KEY = "sb_publishable_NHHcuPwtjr8p2vUjoNiTzA_y2LNAsxR";

export default async function handler(req, res) {
  const r = await fetch(`${SUPABASE_URL}/functions/v1/guest-photo`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ action: "purge" }),
  });
  res.setHeader("Cache-Control", "no-store");
  res.status(r.ok ? 200 : 502).json(await r.json().catch(() => ({ error: "Bad response" })));
}
