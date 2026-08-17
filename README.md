# Skuul — students teach, students learn 🇬🇭

A mobile-first, low-bandwidth e-learning platform for Ghana (BECE → WASSCE →
university). **Skuuldents** are both learners and creators: they enroll in
courses, attend live classrooms, grind reels, take exams, sell notes/past
questions, run clubs, and get paid through a creator pool.

## Stack

| Layer     | Tech                                                                  |
| --------- | --------------------------------------------------------------------- |
| Frontend  | React + TypeScript + Vite, PWA (offline shell), mobile-first CSS      |
| Hosting   | Netlify (see `netlify.toml`) → skuul.ashonlogist.website              |
| Backend   | Supabase (Postgres + Auth + PostgREST + Storage + Edge Functions)     |
| Payments  | Pluggable adapter — Paystack default, Flutterwave or Mock             |
| Streaming | Pluggable — LiveKit (real) or Mock; transcripts mock by default       |

## Quick start

```bash
npm install
cp .env.example .env        # No Supabase vars => in-browser demo mode
npm run dev
```

Demo accounts (demo mode only — the in-browser database):

| Account        | Email              | Password       | Role         |
| -------------- | ------------------ | -------------- | ------------ |
| Platform admin | `auntie@skuul.app` | `skuul-admin-1`| admin        |
| Teacher        | `akos@skuul.app`   | `Password123!` | teacher      |
| Teacher        | `kwame@skuul.app`  | `Password123!` | teacher      |
| JHS skuuldent  | `ama@skuul.app`    | `Password123!` | skuuldent    |
| University     | `kojo@skuul.app`   | `Password123!` | skuuldent    |
| SHS skuuldent  | `efua@skuul.app`   | `Password123!` | skuuldent    |
| School admin   | `head@skuul.app`   | `Password123!` | school_admin |

Sign-up emails get a **6-digit verification code** printed to the browser
console (`[Skuul local] Email verification code for …`).

Admin panel: sign in as any account → `/admin` → username `auntie`,
password `skuul-admin-1`.

## Environment variables (`.env.example`)

```bash
# Backend. Leave unset to run the LocalProvider (no backend required).
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=

# Adapters (defaults shown)
VITE_PAYMENTS_PROVIDER=mock        # paystack | flutterwave | mock
VITE_STREAMING_PROVIDER=mock       # livekit | mock
VITE_TRANSCRIPT_PROVIDER=mock      # assemblyai | deepgram | mock
VITE_GUARDIAN_AGE_THRESHOLD=18

# Admin auth (Supabase mode). Password is a bcrypt hash (bcryptjs) or sha256
# prefixed with $sha256$.
VITE_ADMIN_USERNAME=
VITE_ADMIN_PASSWORD_HASH=
```

## Production (Supabase)

1. Create a Supabase project (Postgres + Auth + Storage + Edge Functions).
2. Apply `supabase/migrations/001_init_schema.sql` (tables, indexes, RLS).
3. Apply `supabase/migrations/002_rls_policies.sql` (row-level security).
4. Create the private Storage bucket `private_docs` (uploads for ID docs and
   school-claim evidence stay private — never public).
5. Deploy the Edge Functions in `supabase/functions/`:
   - `admin-auth` — platform admin login (env: `ADMIN_USERNAME`,
     `ADMIN_PASSWORD_HASH`, optional `ADMIN_USER_ID`).
   - `admin-analytics` — dashboard + analytics numbers.
   - `creator-scoring` — computes weighted creator scores + allocates the
     creator pool (subscription revenue).
   - `payout-pool-health` — payout pool totals.
   - `payments-webhook` — marks orders paid, grants library items.
   - `livekit-token` — issues LiveKit JWTs for real streaming
     (`LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET` / `LIVEKIT_URL`).
   - `transcript-job` — speech-to-text (mock by default; set
     `ASR_PROVIDER=assemblyai|deepgram` + keys for real STT).
6. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in your environment.
   The app automatically switches from the LocalProvider to the SupabaseProvider.

## Assumptions flagged (defaults chosen so the demo runs end-to-end)

- **Payments**: Paystack is the default aggregator for MoMo + cards in Ghana;
  Flutterwave is a drop-in swap via `VITE_PAYMENTS_PROVIDER`. No aggregator
  keys are required to run — `mock` simulates checkout + the webhook loop.
- **Streaming**: defaults to `mock` (simulated live room + whiteboard). The
  real path is LiveKit via `supabase/functions/livekit-token`.
- **Transcripts**: default to `mock` (simulated). Real ASR is server-side in
  `supabase/functions/transcript-job`.
- **Long-form posts publisher scope**: open to any skuuldent; gate to verified
  teachers/publishers in production if desired.
- **Guardian consent**: users under `VITE_GUARDIAN_AGE_THRESHOLD` (18) require
  a guardian's consent before onboarding completes.
- **Skuul Plus** benefits are represented as a subscription + perks flag; tune
  the perk list to the business.
- **RLS**: the migration ships permissive per-table policies for the
  `authenticated` role so the app is usable immediately; tighten for
  `admin_audit_log`, `payouts`, and `reports` before public launch.

## Scripts

```bash
npm run dev        # vite dev server
npm run build      # tsc --noEmit && vite build (PWA service worker included)
npm run preview    # serve the production build
```
