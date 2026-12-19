# JUDGES.md — Gargoor Ghosts (Al Dhafra)

**Live app:** https://gargoorghosts-mace.lovable.app
**Start here:** this file is the proof pack — what works, how it works, what is real, and where to look in the code.

Gargoor Ghosts is a progressive web app that turns ghost-trap recovery into a community points economy for Al Dhafra, Abu Dhabi: fishers report lost gargoor traps with GPS + photo, haul and weigh them at a dock, earn server-recorded points (2.5/kg), climb a monthly/quarterly/yearly leaderboard, and redeem rewards — while wildlife sightings, daily quizzes, eco-challenges, volunteering and an AI proof-photo check drive daily engagement. Every report is anonymous by default, exact locations are fuzzed to a ~2 km grid for public viewers, and a one-switch **Simple view** (bigger text, shorter home) makes the app usable for elder fishermen.

---

## 1. Proof it works

### Screenshots (`docs/proof/`) — captured from this exact repository running locally (`npm run dev`, demo mode)

| File | What it shows |
|---|---|
| `01-home-dashboard.png` | Fisher home: points balance + streak, the three core actions (report trap / log wildlife sighting / request dock weigh-in), live weather & tide card with safe-to-haul verdict, heatmap preview ("13 traps still on the seabed"). |
| `02-map-heatmap.png` | Full map: heatmap / trap-pin / clean-zone views, week–month–all-time filters, the **Fuzzed public view** toggle, per-zone seabed counts, one-tap *Report trap here* and *Suggest patrol route*. |
| `03-daily-quiz.png` | Daily quiz scored server-side (1/3 → +10 pts) with "Why" explanations after each answer. |
| `04-eco-challenges.png` | Six daily rotating eco-challenges with same-day expiry ("ends in 5h 30m"). |
| `05-leaderboard.png` | Monthly/quarterly/yearly leaderboard, prize banner, "you" row highlighted. |
| `06-profile-licence.png` | Profile with EAD licence number (required for fishers), badges, impact stats, redeemable balance. |
| `07-simple-view-home.png` | Home in **Simple view** — bigger text, shorter home; the elder-friendly mode new visitors get by default (toggle in Profile). |

These captures show the app's **demo preview** (seeded names). Sign in and the app switches to live database data — see §5. A unit test guards exactly this boundary: *"ranks only the real accounts the server sent, never the sample names"* (`src/test/game.test.ts`).

### Try it yourself in 5 minutes
1. Open the live app → **Skip to Demo** for the seeded preview (no account needed), or sign up (any email) → pick the **Fisher** role → give any licence-format number (e.g. `EAD-F-20418`).
2. Tap **+ Report** → drop a pin in Al Dhafra → submit → you get a `GG-XXXXXX` report ID.
3. Open **Map** → your report is on the heatmap; toggle **Fuzzed public view** to see what a public visitor sees (~2 km blur).
4. **Challenges → Daily quiz** → answer → the server scores it, once per day.
5. **Leaderboard** → your row appears immediately, ranked by server-recorded points.
6. **Multi-device proof:** sign in with a second account on another browser, report from one device, refresh on the other — report and leaderboard update on both, because all shared state comes from one server call.
7. **Profile → Simple view** → the whole app switches to bigger text and a shorter home screen.

### Automated tests
`npm test` runs the Vitest suite (`src/test/`): points arithmetic (18 kg → 45 pts), redemption keeping lifetime rank, crew point-splitting and the 10-trap sticker, leaderboard integrity for signed-in accounts, safe-to-haul thresholds (<17 kt safe, ≥20 kt shamal), tide picking, and daily quiz/challenge rotation that uses every question before repeating — 36 tests, all passing.

---

## 2. How it works (data flow)

```mermaid
flowchart LR
  subgraph Phone [PWA on the fisher phone]
    UI[React 19 UI - TanStack Router]
    Out[Local store + outbox queue]
  end
  subgraph Srv [TanStack Start server functions]
    WX[weather.server - Open-Meteo air + marine]
    AI[ai.server - photo check + Ghost Guide]
  end
  subgraph Supa [Supabase Postgres]
    RPC[SECURITY DEFINER RPCs]
    Tables[trap_reports - sightings - points_ledger - quiz - rewards - redemptions]
    WR[weather_readings]
  end
  Cron[half-hourly cron - bearer secret] --> WX
  WX --> WR
  UI --> Out
  Out -- online now --> RPC
  Out -- offline: queue on phone --> Out
  RPC --> Tables
  UI -- "AI photo verdict + guide chat" --> AI
  AI --> Tables
```

**Life of one report (the core loop):**
1. Fisher reports a trap — even with no signal, the report is saved on the phone in an **outbox** (`src/lib/sync.ts`).
2. When online (reconnect, tab focus, or the 30-second tick), the outbox flushes to the Postgres RPC `report_trap` — which validates the GPS is inside UAE waters (22.5–26.5°N, 51–56.5°E), caps the photo at 600 KB, clamps the timestamp to the last 30 days, and defaults the report to **anonymous**.
3. Points are written only by the SECURITY DEFINER function `gg_award` into an append-only `points_ledger` with `UNIQUE (user_id, ref)` — the same event can never pay out twice.
4. Every device pulls the whole app state with one call, `app_sync()` — reports, sightings, quiz, leaderboard, redemptions — computed fresh from the database, so all devices agree.
5. Dock weigh-in (`weigh_trap`) locks the row `FOR UPDATE`, accepts 1–80 kg, awards 2.5 pts/kg, and can split points with crew shares.

**Data model** (`drizzle/migrations/0000_shared_backend.sql` + `0001_licence_public_view_board.sql`): `profiles` (roles incl. fisher EAD licence), `trap_reports`, `sightings`, `points_ledger`, `quiz_sets` + `quiz_questions` + `quiz_attempts`, `point_rules`, `rewards`, `redemptions`, `weather_readings`. Row-Level Security is enabled on every table; all writes go through revoked-from-anon RPCs.

---

## 3. Technical notes

**Stack:** React 19 + TanStack Start (SSR server functions) + TanStack Router · Tailwind CSS 4 · Leaflet + leaflet.heat · Supabase (Auth + Postgres + RLS) · Drizzle SQL migrations as the backend source of truth · vite-plugin-pwa (installable, offline) · Vitest. Works with `npm i` or `bun i` (lockfile included).

**Where things live:**
- `src/routes/` — 13 pages (`/`, `/map`, `/challenges`, `/amnesty`, `/adopt`, `/discounts`, `/stories`, `/volunteer`, `/sponsor`, `/whatsapp`, `/profile`, `/ai-settings`, `/reset-password`) + `POST /api/public/hooks/refresh-weather` (cron-authenticated).
- `src/lib/game.ts` — pure rules (points, fuzzing, patrol-route nearest-neighbour planner, zone stats, weather thresholds); no browser APIs, so it is unit-testable.
- `src/lib/sync.ts` — the offline outbox engine (queue → flush → pull, with permanent-vs-retryable error classification).
- `src/lib/store.ts` — app state + WhatsApp notification fan-out.
- `drizzle/migrations/*.sql` — the entire backend: tables, RLS, triggers, RPCs, seeded quiz content.

**Run it locally:** Node 20+ → `npm i` → `npm run dev`. The committed `.env` holds only **publishable** Supabase keys (safe by design); the service-role key and `LOVABLE_CRON_SECRET` are injected by hosting secrets. To point at your own Supabase: apply the two SQL migrations, then set `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY`. `npm test` for the suite.

**Anti-cheat by design (all in the migrations):**
- Quiz answers live server-side; `app_sync()` sends options only — answers appear **after** `submit_quiz` scores the attempt, one attempt per user per day (Asia/Dubai midnight).
- `points_ledger` is append-only with idempotent `gg_award`; clients have no INSERT path.
- Wildlife points are capped at the first 10 sightings/day, so the leaderboard cannot be farmed.
- Redemptions run under `pg_advisory_xact_lock` per user and issue unique `GG-XXXXXX-XXX` codes.
- Report IDs are unique and owner-locked; weigh-in is row-locked, 1–80 kg, crew share capped at 80%.

---

## 4. Novelty — what is new, and where to see it

1. **Server-authoritative anti-cheat points engine** — points exist only as SQL ledger rows; quiz answers never reach the client before submission. See `drizzle/migrations/0000_shared_backend.sql` (`submit_quiz`, `gg_award`) and screenshot 03.
2. **Privacy-by-design location fuzzing, done in SQL per role** — `app_sync()` in `0001_…sql` rounds coordinates to a ~2 km grid for the `public` role, hides finder names, notes and photos; reports are anonymous by default. Toggle it live on the map (screenshot 02, *Fuzzed public view*).
3. **Offline-first reporting** — the outbox queue in `src/lib/sync.ts` saves reports with no signal and syncs on reconnect; queued reports show on the map with a pending state.
4. **Patrol-route planner** — `patrolRoute()` in `src/lib/game.ts` builds a nearest-neighbour path from Mirfa port through the four densest trap zones; the *Suggest patrol route* button on the map draws it.
5. **One-call state sync** — the whole app renders from a single `app_sync()` RPC: fewer round trips, one source of truth, multi-device consistency (try the two-device demo above).
6. **Conservation economy** — amnesty bins at four ports with nearest-port finder (`/amnesty`), adopt-a-trap certificates drawn on canvas with GPS + photos (`/adopt`, `src/lib/certificate.ts`), Ghost-Free Boat sticker (10 verified traps) unlocking local business discounts (`/discounts`), volunteer hours with certificates (`/volunteer`).
7. **AI proof-photo verification with honest guardrails** — server-side vision check (`PHOTO_RULES` in `src/lib/custom-ai.server.ts`) returns a strict JSON verdict (matches / confidence / seen / reason) and accepts imperfect phone photos; a built-in model (Google Gemini via the Lovable AI gateway) falls back to free OpenRouter models and to a user-supplied provider key configured in-app at `/ai-settings` (keys are never stored server-side); Ghost Guide chat falls back to an offline FAQ (`GUIDE_FAQ` in `src/lib/seed.ts`) when no AI is reachable.
8. **Elder-friendly Simple view** — a one-tap switch in **Profile** ("bigger text, shorter home", `src/routes/profile.tsx` line 277, applied via an `easy` class on the document root in `src/components/app/AppShell.tsx`), designed for older fishermen; new visitors start in Simple view by default (`src/lib/store.ts`); plus dark mode.

---

## 5. What is real vs sample — stated plainly

**Real (live backend, multi-device):** accounts and auth; profiles with fisher EAD licence enforcement; GPS-validated trap reports; the append-only points ledger; the monthly/quarterly/yearly leaderboard (computed in SQL); the daily quiz (10 themed sets × 3 questions, server-scored, one attempt/day); challenges, wildlife sightings and volunteer logs; reward redemption with unique codes; weather — real Open-Meteo air + marine readings for Mirfa and Dalma stored in `weather_readings`, refreshed every 30 minutes through a secret-authenticated cron endpoint, with a 17-kt safe-to-haul threshold and shamal warning.

**Demo/sample (by design):** visitors who are not signed in see seeded preview data — a demo leaderboard, 30 seeded trap reports clustered around five Al Dhafra zones, sample cleanup events and stories — so the app is never empty at a booth. The code gates this on demo state (`src/lib/game.ts` `leaderboard()`, `src/lib/seed.ts`), and a unit test asserts signed-in users are ranked only from real server data. Signing in switches every screen to live database data.

**Simulated (documented path to live):** the WhatsApp bot — `/whatsapp` runs the exact report→verify→reward conversation in-app as a preview, and `docs/whatsapp-bot.md` specifies the WhatsApp Business Cloud API wiring (webhook verification, `X-Hub-Signature-256` checks, media handling) to make it live. Partner discount codes and cleanup-event schedules are placeholder content pending real partners.

**Known gaps:** dock weigh-in is recorded in-app rather than by a staff console in this repo; no native push notifications yet; amnesty/adopt partners are not signed. These are the next build steps.
