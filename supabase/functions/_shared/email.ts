// Branded email layout shared by the Summons email functions.
// Table-based with inline styles so it holds up in Gmail, Apple Mail and Outlook.

const C = {
  night: "#1E0530",
  ink: "#2A0A3B",
  muted: "#6B5579",
  page: "#FBF7FC",
  line: "#EADFF0",
  primary: "#6E1A99",
  pinkTint: "#FDE7F6",
  shell: "#EDE7F0",
};

const FONT = "Poppins, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
const DISPLAY = "Bungee, Impact, 'Arial Black', sans-serif";

/** Escape anything a host or guest typed before it goes into HTML. */
export function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function siteUrl(): string {
  return (Deno.env.get("SITE_URL") ?? "https://www.summons.party").replace(/\/$/, "");
}

/** A time zone from the browser, if it's a real one; otherwise UTC. */
export function safeTimeZone(tz: unknown): string {
  if (typeof tz !== "string" || !tz || tz.length > 64) return "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return "UTC";
  }
}

// event_date and start/end times are wall-clock values with no zone, so format them as UTC to keep them as typed.
export const formatDate = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

export const formatTime = (time: string) =>
  new Date(`2000-01-01T${time.slice(0, 8)}Z`).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });

export const formatDeadline = (iso: string, timeZone: string) =>
  new Date(iso).toLocaleString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone,
    timeZoneName: timeZone === "UTC" ? "short" : undefined,
  });

const stamp = (date: string, time: string) => `${date.replace(/-/g, "")}T${time.replace(/:/g, "").slice(0, 6).padEnd(6, "0")}`;

export function calendarUrl(event: { title: string; event_date: string; start_time: string; end_time: string; description?: string | null; location?: string | null }) {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${stamp(event.event_date, event.start_time)}/${stamp(event.event_date, event.end_time)}`,
    details: event.description ?? "",
    location: event.location ?? "",
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

/** Only http(s) image links make it into the email. */
function heroSrc(imageUrl?: string | null) {
  return imageUrl && /^https?:\/\//i.test(imageUrl) ? imageUrl : `${siteUrl()}/email-banner.jpg`;
}

export function button(label: string, href: string, primary = true) {
  const bg = primary ? C.primary : "#FFFFFF";
  const fg = primary ? "#FFFFFF" : C.primary;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="${bg}" style="border-radius:26px;border:1.5px solid ${C.primary};">
<a href="${esc(href)}" target="_blank" style="display:block;padding:15px 24px;font-family:${FONT};font-size:16px;font-weight:600;line-height:20px;color:${fg};text-decoration:none;border-radius:26px;">${esc(label)}</a>
</td></tr></table>`;
}

export function detailsCard(rows: [string, string][]) {
  const body = rows
    .map(
      ([label, value], i) => `<tr><td style="padding:${i ? "14px" : "0"} 0 0 0;">
<div style="font-family:${FONT};font-size:12px;line-height:17px;color:${C.muted};">${esc(label)}</div>
<div style="font-family:${FONT};font-size:15px;line-height:22px;font-weight:600;color:${C.ink};">${esc(value)}</div>
</td></tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.page};border:1px solid ${C.line};border-radius:16px;">
<tr><td style="padding:20px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${body}</table></td></tr></table>`;
}

export function panel(innerHtml: string) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.pinkTint};border-radius:16px;">
<tr><td style="padding:20px;">${innerHtml}</td></tr></table>`;
}

export const heading = (text: string, size = 18) =>
  `<div style="font-family:${FONT};font-size:${size}px;line-height:1.3;font-weight:700;color:${C.ink};">${esc(text)}</div>`;

export const para = (text: string, opts: { size?: number; color?: string; center?: boolean; top?: number } = {}) =>
  `<div style="font-family:${FONT};font-size:${opts.size ?? 16}px;line-height:1.55;color:${opts.color ?? C.muted};${opts.center ? "text-align:center;" : ""}${opts.top ? `padding-top:${opts.top}px;` : ""}">${esc(text)}</div>`;

/** Gap between body blocks. */
export const gap = (px = 24) => `<div style="height:${px}px;line-height:${px}px;font-size:1px;">&nbsp;</div>`;

export function layout(opts: {
  preheader: string;
  title: string;
  eventName?: string;
  intro: string;
  imageUrl?: string | null;
  imageAlt: string;
  body: string;
  footerNote: string;
  footerLink?: { label: string; href: string };
}) {
  const site = siteUrl();
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<title>${esc(opts.title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Bungee&family=Poppins:wght@400;600;700&display=swap" rel="stylesheet">
<style>@media (max-width:620px){.wrap{padding:0!important}.card{border-radius:0!important}.pad{padding-left:24px!important;padding-right:24px!important}.title{font-size:26px!important}}</style>
</head>
<body style="margin:0;padding:0;background:${C.shell};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(opts.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.shell};">
<tr><td class="wrap" align="center" style="padding:32px 12px;">
<table role="presentation" class="card" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#FFFFFF;border-radius:16px;overflow:hidden;">
<tr><td bgcolor="${C.night}" style="padding:20px 32px;" class="pad">
<a href="${site}" target="_blank"><img src="${site}/summons-logo.png" width="104" height="40" alt="Summons" style="display:block;border:0;height:40px;width:104px;"></a>
</td></tr>
<tr><td bgcolor="${C.night}"><img src="${esc(heroSrc(opts.imageUrl))}" width="600" alt="${esc(opts.imageAlt)}" style="display:block;width:100%;max-width:600px;height:auto;border:0;"></td></tr>
<tr><td class="pad" style="padding:36px 40px 40px 40px;">
<div class="title" style="font-family:${DISPLAY};font-size:32px;line-height:1.1;color:${C.ink};text-transform:uppercase;">${esc(opts.title)}</div>
${opts.eventName ? `<div style="font-family:${FONT};font-size:18px;line-height:1.4;font-weight:700;color:${C.primary};padding-top:8px;">${esc(opts.eventName)}</div>` : ""}
${para(opts.intro, { top: 8 })}
${gap()}
${opts.body}
</td></tr>
<tr><td class="pad" bgcolor="${C.page}" style="padding:24px 40px 32px 40px;">
<div style="font-family:${FONT};font-size:13px;line-height:1.5;font-weight:600;color:${C.muted};">Summons · Plan events that don't get ghosted</div>
<div style="font-family:${FONT};font-size:12px;line-height:1.5;color:${C.muted};">${esc(opts.footerNote)}</div>
${opts.footerLink ? `<div style="font-family:${FONT};font-size:12px;line-height:1.5;padding-top:8px;"><a href="${esc(opts.footerLink.href)}" target="_blank" style="color:${C.primary};text-decoration:underline;">${esc(opts.footerLink.label)}</a></div>` : ""}
</td></tr>
</table>
</td></tr></table>
</body></html>`;
}
