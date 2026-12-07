# Summons

Plan events that don't get ghosted. Hosts cap the guest list, set an RSVP deadline, and balance the ratio of men to women. Guests RSVP from a link, with no app or account.

Live at [summons.party](https://summons.party).

## Stack

- Vite, React, TypeScript, Tailwind
- Supabase for the database, image storage and the two email functions (sent through Resend)
- Vercel for hosting

## Run it locally

```bash
npm install
npm run dev
```

The app runs at http://localhost:8080. It reads the Supabase URL and public key from `.env`, which is checked in because both values are public.

Local dev talks to the real Supabase project. Events and RSVPs you make locally are real.

## Deploys

- **Site:** Vercel builds every push. `main` goes to summons.party; other branches get preview URLs.
- **Email functions:** pushes to `main` that change `supabase/functions/` deploy through the GitHub Action in `.github/workflows/deploy-functions.yml`. It needs a `SUPABASE_ACCESS_TOKEN` repository secret.
- **Database changes:** add a file to `supabase/migrations/` and apply it with `supabase db push`.

## Function secrets

Set these in Supabase under Project Settings → Edge Functions → Secrets:

| Secret | Value |
| --- | --- |
| `RESEND_API_KEY` | from Resend |
| `SITE_URL` | `https://summons.party` |
