// Serves /invite/:id with that event's title, date and cover image in the
// preview tags, so link previews in iMessage, WhatsApp, Slack etc. show the event.
// The page itself is the normal app; only the <head> tags change.

const SUPABASE_URL = "https://nyhjatxtxbmjhuwbkpmi.supabase.co";
const SUPABASE_KEY = "sb_publishable_NHHcuPwtjr8p2vUjoNiTzA_y2LNAsxR";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function loadEvent(id) {
  if (!UUID_RE.test(id)) return null;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_public_event`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ p_event: id }),
  });
  return res.ok ? res.json() : null;
}

function setMeta(html, attr, key, value) {
  const re = new RegExp(`<meta ${attr}="${key}" content="[^"]*"\\s*/?>`);
  const tag = `<meta ${attr}="${key}" content="${esc(value)}" />`;
  return re.test(html) ? html.replace(re, tag) : html.replace("</head>", `    ${tag}\n  </head>`);
}

export default async function handler(req, res) {
  const id = String(req.query.id ?? "");
  const origin = `https://${req.headers["x-forwarded-host"] ?? req.headers.host}`;
  let html = await fetch(`${origin}/index.html`).then((r) => r.text());

  try {
    const event = await loadEvent(id);
    if (event?.title) {
      const date = event.event_date
        ? new Date(`${event.event_date}T12:00:00Z`).toLocaleDateString("en-US", {
            weekday: "short", month: "short", day: "numeric", timeZone: "UTC",
          })
        : "";
      const title = `${event.title} · Summons`;
      const description = [date, "Tap to RSVP. No app or account needed."].filter(Boolean).join(" · ");
      const url = `${origin}/invite/${id}`;
      const image = event.image_url || `${origin}/background-spirits.png`;

      html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
      html = setMeta(html, "name", "description", description);
      html = setMeta(html, "property", "og:title", title);
      html = setMeta(html, "property", "og:description", description);
      html = setMeta(html, "property", "og:url", url);
      html = setMeta(html, "property", "og:image", image);
      html = setMeta(html, "name", "twitter:title", title);
      html = setMeta(html, "name", "twitter:description", description);
      html = setMeta(html, "name", "twitter:image", image);
      html = html.replace(/<link rel="canonical" href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${esc(url)}" />`);
    }
  } catch {
    // Fall back to the default tags; the page still works.
  }

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=86400");
  res.status(200).send(html);
}
