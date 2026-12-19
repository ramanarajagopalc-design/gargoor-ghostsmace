# Gargoor Ghosts — Al Dhafra

A progressive web app that fights ghost fishing in Al Dhafra, Abu Dhabi: fishers report lost gargoor traps with GPS + photo, haul and weigh them at the dock, earn server-recorded points, and climb a monthly/quarterly/yearly leaderboard with real prizes — with wildlife sightings, daily quizzes, eco-challenges, volunteering and adopt-a-trap certificates around it. Reports are anonymous by default, exact locations are fuzzed to a ~2 km grid for public viewers, and a one-switch Simple view (bigger text, shorter home) makes it usable for elder fishermen.

**Live app:** https://gargoorghosts-mace.lovable.app
**Judges:** start with [JUDGES.md](./JUDGES.md) — proof screenshots, architecture, novelty and a plain list of what is live vs demo.

## Features

- **Report a ghost trap** — GPS pin + photo, works offline (outbox syncs when signal returns), `GG-XXXXXX` report IDs, GPS-validated to UAE waters.
- **Live map** — heatmap / pin / clean-zone views, time filters, patrol-route planner, per-role location fuzzing.
- **Points that cannot be faked** — append-only server ledger, server-scored daily quiz (answers never sent to the client before submission), anti-farm caps, advisory-locked redemptions.
- **Community layer** — daily quiz (10 themed sets), six rotating eco-challenges, wildlife sightings (dugong/turtle/dolphin), volunteering with canvas-drawn certificates, amnesty bins at four ports, adopt-a-trap for companies, Ghost-Free Boat sticker unlocking local discounts.
- **Safety** — real weather + tide readings for Mirfa and Dalma (Open-Meteo, refreshed every 30 minutes through a secret-authenticated cron endpoint), 17-kt safe-to-haul threshold, shamal warning.
- **Simple view** — one switch for bigger text and a shorter home screen, built for elder fishermen.
- **WhatsApp** — in-app preview of the report-by-WhatsApp flow, with the full Business Cloud API wiring plan in `docs/whatsapp-bot.md`.

## Development

Built with [Lovable](https://lovable.dev) — every change made in the Lovable editor commits straight to this repository.

Run locally (Node 20+, or Bun with the included lockfile):

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

- The committed `.env` contains **publishable** (anon) Supabase keys only; the service-role key and `LOVABLE_CRON_SECRET` are injected by hosting secrets.
- The backend is defined by the SQL migrations in `drizzle/migrations/` (tables, RLS, triggers, RPCs, seeded quiz content) applied to a Supabase Postgres project.
- `npm test` runs the Vitest suite (points rules, redemption, leaderboard integrity, tide math, daily rotation, routing, email/AI clients).

## Community feedback → what we changed

Feedback from the community and our own review set three priorities for this season — **all three are shipped in this repo**:

1. **Offline-capable reporting** — reports made without signal are queued on the phone and sync automatically on reconnect (`src/lib/sync.ts`).
2. **Anonymous reporting by default** — reports default to anonymous in the database and the UI, and exact positions are fuzzed for public viewers (`drizzle/migrations/0001_licence_public_view_board.sql`).
3. **Simpler navigation for elder fishermen** — the Simple view switch in Profile: bigger text, shorter home (`src/routes/profile.tsx`).

Next: wiring the WhatsApp webhook live per `docs/whatsapp-bot.md`, a dock-staff weigh-in console, and signing real partner businesses for the discount and amnesty programs.
