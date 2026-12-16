# Home Hypertrophy Coach

An open-source, full-stack bodybuilding and training platform for home training: a 12-week programme built around limited home equipment, explicit medical clearance, honest training data, and progressive overload that never outruns recovery.

Not a landing page and not a mockup — every screen reads and writes real database rows.

Live site: https://home-hypertrophy-coach.vercel.app

---

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 15 (App Router) + TypeScript |
| Styling | Tailwind CSS v4, custom design tokens, dark + light themes |
| UI | shadcn-style primitives on Radix, Framer Motion, Lucide icons |
| Data | Prisma ORM (SQLite by default, PostgreSQL documented) |
| Auth | First-party cookie sessions, scrypt password hashes, per-user isolation |
| Charts | Recharts (only ever fed real logged data) |
| Forms | Server actions validated with Zod; React Hook Form where a form is complex |
| Tests | Vitest + React Testing Library (unit/components), Playwright (end-to-end) |

No paid services are required. Every page works without an API key. The optional AI daily brief uses a free Google Gemini key.

---

## Quick start

```bash
npm install
cp .env.example .env          # then set AUTH_SECRET
npx prisma db push            # create the schema
npm run db:seed               # exercises, foods, resources, demo account
npm run dev                   # http://localhost:3000
```

Generate a real secret with `openssl rand -hex 32` (or any 32+ random bytes) and put it in `AUTH_SECRET`.

### Demo account

```
trainee@home.local
Hypertrophy12!
```

The seeded profile is complete (47 y, 178 cm, 78 kg, ~3,000 steps, 12 lb dumbbells, bands, two unidentified grey/blue items) with a **pending** upper-body clearance and **no fabricated workout history** — sessions exist only once you log them.

### Neon (PostgreSQL) instead of SQLite

SQLite keeps local development runnable with zero setup. The hosted database is a Neon Postgres project, linked with the Neon CLI (`.neon`, `neon.ts`).

Two schema files describe the same models:

| File | Provider | Used by |
| --- | --- | --- |
| [prisma/schema.prisma](prisma/schema.prisma) | SQLite | local `npm run dev` and the Playwright suite |
| [prisma/schema.postgres.prisma](prisma/schema.postgres.prisma) | PostgreSQL | Neon, and the production build |

The Postgres file is generated from the SQLite one by `node scripts/gen-postgres-schema.js`, so the models cannot drift. Only the datasource differs. It reads `NEON_DATABASE_URL` (pooled, for the app) and `NEON_DATABASE_URL_UNPOOLED` (direct, for schema changes).

Commands against Neon:

```bash
npm run db:neon:generate   # build the Prisma client for Postgres
npm run db:neon:push       # create or update the tables in Neon
npm run db:neon:seed       # exercises, foods, resources, demo account
npm run build:neon         # production build against Neon
```

`npm run db:neon:push` and `db:neon:seed` need the Postgres client, so run `db:neon:generate` first. Run `npx prisma generate` when you switch back to local SQLite development.

### Deployment

The site runs on Vercel at https://home-hypertrophy-coach.vercel.app. Data lives in Neon Postgres and photos in a private Vercel Blob store.

Every push to `main` builds and deploys through the Vercel GitHub integration. The build command is `npm run build:neon`, because the hosted app uses the Postgres schema.

### Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Prisma connection string. Default `file:./dev.db` |
| `NEON_DATABASE_URL` | Pooled Neon connection string (app traffic) |
| `NEON_DATABASE_URL_UNPOOLED` | Direct Neon connection string (schema changes, seeding) |
| `AUTH_SECRET` | Server-side secret for session/cookie support |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Optional. Free Google Gemini key for the AI daily brief |
| `GOOGLE_GENERATIVE_AI_MODEL` | Optional. Gemini model name (default `gemini-2.5-flash`) |
| `UPLOAD_DIR` | Private directory for physique and equipment photos (default `./data/uploads`) |

Uploads live outside `public/` and are streamed through authenticated route handlers (`/api/photos/[id]`, `/api/equipment-photos/[id]`) that verify ownership before returning bytes, with `Cache-Control: private, no-store`.

---

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js dev, production build, production server |
| `npm run lint` / `typecheck` | ESLint and `tsc --noEmit` |
| `npm test` / `test:watch` | Vitest unit + component suite |
| `npm run test:e2e` | Playwright suite (boots its own seeded server on port 3210) |
| `npm run db:push` / `db:migrate` / `db:seed` / `db:studio` / `db:reset` | Prisma workflows (local SQLite) |
| `npm run db:neon:generate` / `db:neon:push` / `db:neon:seed` / `build:neon` | Prisma workflows against the Neon project |

First-time Playwright run needs a browser: `npx playwright install chromium`.

---

## What is in the app

- **Dashboard** — current week and phase, today's planned session, next recovery day, weekly completion, body weight and weekly average, steps, protein target, recent history, progress photos, upcoming sessions, clearance and readiness indicators.
- **Training Program** — editable 12-week block (Foundation 1–4, Progressive Overload 5–8, Hypertrophy Development 9–12), consolidation weeks at 4, 8 and 12, per-exercise prescriptions, substitutions, day editing, week navigation, restart.
- **Exercise Library** — 79 movements across every muscle category and eight calisthenics training types (beginner progressions, pushing, pulling, shoulders, arms, core, legs, mobility), searchable by muscle, equipment, difficulty and training type, favourites, detail pages with numbered technique steps, breathing, range of motion, mistakes, safety, easier/harder alternatives, equipment notes, original schematic start/working diagrams and front/back muscle maps, plus attributed external demonstrations (ACE, NHS).
- **Calisthenics** — five progression ladders (push-up, pulling, core, legs, mobility) with a criteria line per rung. A rung is confirmed only by the user, never by finishing a workout, and only when the medical gate allows the movement. Sessions, weekly sets and reps, personal records, the next bodyweight session and hybrid substitution rules all read real logged data.
- **Muscle Map** — interactive front and back schematic figures for 16 muscle groups (chest, three deltoid heads, biceps, triceps, forearms, upper back, lats, traps, abdominals, obliques, quadriceps, hamstrings, glutes, calves). Selecting a group lists movements, what your equipment covers, logged performance and days since last work.
- **Coach notes** — transparent, rule-based recommendations on the dashboard: medical gate, readiness, undertrained or over-volume muscle groups, the next planned session, progression review and measurement change. They are computed in code and stay available with no AI key.
- **AI daily brief** — optional. On demand, the dashboard sends a compact factual summary of the signed-in user's logs to the Google Gemini free tier and shows three sentences back. The key stays on the server, the medical gate stays in code, and the card says the text is AI and not medical advice.

### Free AI setup

1. Get a free key at https://aistudio.google.com/apikey (no card needed).
2. Put it in `.env` as `GOOGLE_GENERATIVE_AI_API_KEY`. On Vercel, add the same name in Project → Settings → Environment Variables.
3. Optional: set `GOOGLE_GENERATIVE_AI_MODEL` to change the model. The default is `gemini-2.5-flash`.

Without the key, the card stays hidden behind a short hint and every other page works as before.
- **Hybrid substitutions** — each bodyweight option replaces one dumbbell or band slot (press, row, pulldown, squat, hinge, trunk) so weekly volume is not doubled. Every option carries the same medical state as the lift it replaces.
- **Workout Tracker** — start/resume/pause, per-set weight, reps, RIR, pain score and notes with debounced autosave, manual "Log" per set (nothing is pre-ticked), configurable rest timer (persisted across refreshes), substitution, skip, previous-performance comparison, finish with RPE/RIR and notes, and a read-only completed log.
- **Progressive Overload Engine** — compares against previous work, requires the full prescribed volume with reps in reserve, prefers rep progression for fixed dumbbells, band progression, isometrics by hold time, and holds or backs off on pain. Medical load ceilings override every add-load branch.
- **Progress & Analytics** — weight, waist, chest, shoulders, arms, thigh and calf measurements with history and date comparison; charts for weight, waist, chest, arms, performance and weekly completion; before/after photo comparison; JSON export.
- **Nutrition** — Mifflin-St Jeor maintenance estimate, editable calorie/protein/carb/fat/water targets, food database with per-100 g macros, manual entries, custom foods, meal history, daily macro progress and weekly trends. No aggressive deficit is assumed and no supplement claims are made.
- **Recovery** — sleep duration/quality, steps, soreness, energy, rest days, notes, readiness score and weekly summary with gradual step-goal progression.
- **Equipment** — inventory with category, confirmed load, quantity, photos, notes and compatible exercises; the unknown grey/black and blue/black items stay unidentified until the user labels them.
- **Medical & Safety** — clearance status with clinician, approved movements, load and range-of-motion limits, per-side restrictions, rehab guidance, and a permanent pending state that locks upper-body loading everywhere (library, programme, tracker, progression engine).
- **Learning Center / Philosophy** — ACSM, ACE, NHS and Canadian guidance links with source organisation and last-verified date, opened in a new tab; Mentzer Heavy Duty and Yates Blood & Guts explained alongside the evidence-based standard mode, with advanced techniques (drop sets, rest-pause, forced reps, negatives, pre-exhaustion) marked educational until explicitly allowed.
- **Settings** — profile, training days, units (metric/imperial), theme, training mode, targets, password change, data export, restart programme, sign out.

---

## Medical safety model

`src/lib/medical.ts` is the single gate:

1. No clearance row, a `pending` clearance, or an unconfirmed attestation ⇒ every upper-body movement is `blocked`.
2. Blocked exercises cannot be started, logged or progressed; the tracker shows the reason and links to Medical & Safety.
3. A dismissal, a pain-free set, or an empty approval list never satisfies the gate — clinician-approved movements, loading limits and range-of-motion limits must be recorded.
4. Restrictions can be side-specific (left/right/bilateral) and carry `avoidFailure` / `avoidAdvancedTechniques` flags that suppress forced reps, drop sets, negatives, rest-pause and training to failure in sessions and in progression suggestions.
5. A recorded load ceiling caps every suggested weight, and reaching the ceiling shifts progression to reps or control instead of load.
6. Body weight is load. Calisthenics movements that ask the left wrist, elbow, forearm or shoulder to work carry the same upper-body flag as a dumbbell lift, so a wall push-up is held while clearance is pending. Hip, ankle and unloaded trunk work stays available at caution.

The app is not a medical or rehabilitation service. New or worsening pain, swelling, weakness or numbness means stop the movement and seek clinical guidance.

## Content and attribution

- Exercise text is original coaching copy written for this app; movement diagrams and muscle maps are original SVG schematics (deliberately **not** AI-generated anatomy).
- External demonstrations are never hot-linked as if owned: each exercise links out to the ACE Exercise Library with attribution, and the Learning Center links to ACE, NHS, ACSM and the Government of Canada.
- Foods carry per-100 g values for tracking, not medical claims.

## Project layout

```
prisma/            schema, seed (79 exercises, foods, resources, demo account)
src/app/           routes: (app) dashboard + sections, (auth) login, onboarding, api
src/app/actions/   server actions (auth, workout, program, progress, nutrition, recovery, equipment, medical, settings, exercises)
src/components/    UI primitives, app shell/nav, charts, exercise visuals
src/content/       exercise library (upper, lower, calisthenics), progression ladders, foods, resources, philosophy
src/lib/           auth, db, medical gate, readiness, progression, calisthenics service, coach rules, hybrid rules, nutrition, dates, units, uploads
tests/             Vitest unit + component tests
e2e/               Playwright specs, with scripts/e2e-server.ts booting a disposable seeded DB
```

## Testing

```bash
npm test             # 112 unit/component tests
npx playwright test  # 6 end-to-end tests (desktop + Pixel 7)
```

The Playwright runner resets a disposable `prisma/e2e.db` and seeds it, so your real training data is never touched. Coverage includes: authentication and redirects, medical locking in the library, logging a set through finish and reload persistence, nutrition entries surviving reload, full onboarding, mobile drawer navigation and a horizontal-overflow sweep of every section.

## Design notes

- The whole app uses Hallmark's Formwork theme in two pours. **Night pour** is the default dark theme: charcoal-concrete surfaces, near-black edges, one safety orange. **Cast pour** is the light theme: concrete grey paper with a grain, near-black ink. The sign-in page always uses the cast pour.
- Oswald capitals for headings, Archivo for body and labels, Archivo Narrow for figures. Square cast edges everywhere, hairlines between rows, no soft shadows, and dense data tables instead of oversized cards.
- Real empty states everywhere — "no workouts logged yet" rather than invented history.
- Mobile-first layouts with 40–44 px touch targets, labelled inputs, visible focus, `aria-*` state on toggles and semantic headings. Six-item bottom navigation, a fixed rest timer in the tracker and a horizontal exercise jump bar that scrolls to each movement.

## Contributing

Issues and pull requests are welcome. Run `npm run typecheck` and `npm test` before you open a pull request. Do not commit secrets or your own training data.

## License

MIT. See [LICENSE](LICENSE).
