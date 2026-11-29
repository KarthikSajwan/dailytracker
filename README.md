# Daily Tracker

A personal fitness and daily tracker you install on your iPhone as a PWA (Safari → Share → **Add to Home Screen**).
It needs no App Store, no developer account and no paid services.

The UI follows the boards in [`design/`](design/): paper, white cards, ink, and one lime accent used only for "done" and "now".
It uses Instrument Serif, Geist and Geist Mono, bundled into the app so they work offline.

- **Today**: a daily checklist that resets at midnight, with a streak and a week view (settings are behind the gear icon)
- **Log**: named workouts and sets/reps/kg for your own exercises and machines. Sets pre-fill from your last session, and a rest timer starts when you tick a set.
- **Progress**: body-weight trend (7-day average), a 30-day consistency grid, and personal bests
- **Goals**: target weight (with a projected finish date), training sessions per week, lift targets (weight × reps), and a 30-day checklist run
- **Sync**: works offline. Changes save on the phone first and sync to Supabase when you're online.

## 1. Create the Supabase project (free)

1. Sign up at <https://supabase.com> and create a new project.
2. Open **SQL Editor**, paste in [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
3. Open **Authentication → URL Configuration** and set **Site URL** to your app URL
   (e.g. `https://<your-github-user>.github.io/<repo-name>/`). Add the same URL under **Redirect URLs**.
4. Open **Project Settings → API** and copy the **Project URL** and the **anon / publishable** key.
   This key is meant to be public. Row-level security means each user can only read their own rows.

> **Email confirmation:** Supabase's built-in email sender only allows a few emails per hour.
> For personal use you can turn off **Authentication → Sign In / Providers → Email → Confirm email**.
> If you want public sign-ups for showcasing, leave it on, or set up a free SMTP provider such as Resend or Brevo.
>
> **Free-tier pause:** a free project pauses after about 7 days with no activity. Click **Restore** in the dashboard and nothing is lost.
> While it's paused the app still works offline and syncs once the project is restored.

## 2. Run locally

```bash
cp .env.example .env.local   # then paste in your URL and key
npm install
npm run dev
```

## 3. Deploy to GitHub Pages

1. Create a GitHub repo and push this folder to its `main` branch.
2. In the repo, go to **Settings → Secrets and variables → Actions** and add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Go to **Settings → Pages** and set **Source** to **GitHub Actions**.
4. Every push to `main` builds and deploys. The URL appears in the Actions run.

## 4. Install on iPhone

Open the URL in **Safari**, tap **Share → Add to Home Screen**, then sign in from the home-screen app.
(The home-screen app keeps its own storage, separate from Safari, so sign in inside the app itself.)

## How sync works

Every table has `id`, `updated_at`, `deleted` and a server-set `server_updated_at`.
Edits are written to IndexedDB with a `dirty` flag. A sync pushes dirty rows, then pulls rows changed since the last cursor.
Syncs run on launch, when the app comes back to the foreground, when you go back online, shortly after each edit, and every 60 seconds.
If two devices edit the same row, the newest edit wins. A database trigger rejects stale writes.
Deletes are soft deletes, so they reach your other devices too.

## Project layout

```
src/lib/db.ts        IndexedDB schema (Dexie)
src/lib/sync.ts      push/pull sync engine
src/lib/store.ts     write helpers (local first, then sync)
src/lib/queries.ts   live queries used by the pages
src/pages/           Today, Workout, Weight, Goals, More, …
supabase/schema.sql  tables, row-level security, sync trigger
scripts/make-icons.mjs  regenerates the app icons
```
