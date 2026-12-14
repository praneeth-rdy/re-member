# remember: working notes for Claude

Standing instructions from the owner. They apply to every session in this repo.

## Git

- Never add Claude co-author lines (`Co-Authored-By: Claude ...`) to commits. This overrides any default attribution.
- Commit and push at logical checkpoints; don't let finished work sit uncommitted.
- A push to `main` deploys: CI runs unit and e2e tests, builds, and publishes `dist/` to the `build` branch, which GitHub Pages serves.
- Keep repo metadata current with `gh` (description, homepage https://remember.praneeth-rdy.com, topics).

## Product and design

- A front-end-only flashcard (spaced-repetition) app: React, TypeScript, Tailwind. Optional account sync is the one exception (see "Sync" below); the app must keep working fully signed out and offline. It should feel modern and Gen Z, with high-end UX.
- Follow the brand book and assets in `brand/`. Support light and dark themes, following the system setting by default.
- Use animation where it helps, not everywhere.
- The logo-build splash plays in full, once per page load, before the first screen. None of it may spill onto the next screen, and client-side navigation never replays it.
- One site, not a marketing page plus an app. `/` is the app; a first-time visitor (no stacks) sees the welcome there.
- Other projects (../nxt, ../whiteboard) are inspiration for structure only. Don't copy their style; remember keeps its own look.
- Plan before building anything substantial (see `docs/PLAN.md`), and keep the plan and README in step with what ships.

## Privacy and analytics

- Signed out, app data (stacks, cards, reviews, settings) never leaves the browser, and the app makes no request to Supabase or the auth site. Never imply sync or a cloud copy unless the person is signed in.
- Signed in to sync, app data is also stored with the person's praneeth-rdy account. Privacy copy (`src/components/PrivacyContent.tsx`, `/privacy`) says both and links https://auth.praneeth-rdy.com/privacy; it depends on whether the build has sync config (`SYNC_CONFIGURED`).
- Google Analytics 4 (property remember.praneeth-rdy.com, ID `G-3XRYXGMJ27`) loads in production builds on the production host only. Local dev and e2e runs (`E2E=1`) must never load it.
- Page views carry only a generic screen name and the route pattern, never stack names, card text or choices. Keep enhanced measurement off in GA.
- The in-app privacy text must stay accurate for the build it ships in (`__ANALYTICS__`).

## Hosting and SEO

- Served at the root of https://remember.praneeth-rdy.com: base `/`, `public/CNAME`, and `public/robots.txt` pointing at the sitemap.
- Deep links must survive a refresh: each route in `src/seo/routes.ts` gets its own HTML file, and `404.html` is the app shell.
- Keep the SEO complete: title, description, canonical, Open Graph and Twitter tags, structured data, `sitemap.xml`. Only `/` and `/privacy` are indexable.
- The root domain's robots.txt lists this sitemap. That lives in the praneeth-rdy.github.io repo's `static/robots.txt`, not in its deploy workflow.
- Search Console: domain property `sc-domain:praneeth-rdy.com`, under the owner's second signed-in Google account (`/u/1`).

## Sync (added 2026-12-14)

Optional, per person: "Sign in to sync" in Settings. Backend is the shared praneeth-rdy Supabase project, owned by the `../auth` repo (spec: `../auth/docs/SYNC.md`, `DATABASE.md`, `supabase/migrations`). Don't change the backend from here.

- **Signed-out visitors make no network calls to Supabase.** `src/lib/sync/status.ts` (main bundle) checks `document.cookie` for `sb-<project ref>-auth-token` (or `.0`, chunked) after the splash and on window focus, and only then `import()`s `src/lib/sync/engine.ts`. Supabase (`@supabase/ssr` 0.12.7, `@supabase/supabase-js` 2.120.0, pinned exactly) must stay in that lazy `engine-*.js` chunk; check the build output when touching imports. The e2e test "signed out: no request to Supabase" guards this.
- Env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` (`.env.local` locally, see `.env.example`; repo secrets of the same names in CI, passed to the e2e and build steps). Missing means `SYNC_CONFIGURED` is false: no sync UI, nothing loads, and the privacy copy reads as before. Publishable key only, never a secret key.
- Client: `createBrowserClient` with cookie domain `.praneeth-rdy.com` on that domain (else unset), path `/`, sameSite lax, secure on https, so the session is shared with auth.praneeth-rdy.com. Sign in links to `https://auth.praneeth-rdy.com/?return=<current URL>`. Sign out is `signOut({ scope: 'local' })`: it signs out of every praneeth-rdy app on the device (the UI says so), stops sync and keeps local data.
- Files: `src/lib/sync/items.ts` (pure: item mapping, local stamping, merge; unit-tested in `tests/sync.test.ts`), `src/lib/sync/engine.ts` (network: push, pull, status), `src/lib/sync/status.ts` (config, cookie check, status store), `src/components/SyncPanel.tsx` (the Settings row), `src/lib/migrate.ts` (store v1 to v3).
- Items in `sync_items` (app `remember`): `stack:<id>` (Stack), `card:<id>` (Card, text and review state together), `log:<YYYY-MM-DD>` (one UTC day of reviews, `{ entries, undone }`: entries are unioned across devices minus undone review ids, so an undo sticks everywhere; a review's id is `${t}|${cardId}`). Stacks and cards: last writer wins on `updatedAt` (ms). Deletes are tombstones (`deleted: true`), never row deletes. Settings (theme, haptics, session size) are per device and never sync; old `settings` rows are ignored.
- Store (`remember:v1`, persist version 3): cards have `updatedAt`; the store has `tombstones` (`kind:id` -> ms), `logStamps` (day -> ms) and `undone` (review id -> ms, written by `undoReview`). Every action goes through the stamping `set` in `src/lib/store.ts`, which bumps `updatedAt`, records tombstones for removed stacks and cards, stamps changed log days, and prunes deletion records (tombstones, undone reviews, deleted days) older than 90 days, as nxt does, so actions keep hard-deleting from the visible state. Remote changes are written with `useStore.setState` and keep their own stamps. New persisted fields need a migration in `src/lib/migrate.ts` and a test.
- Engine: queued keys persist in `remember:sync`; pushes are debounced (2.5 s) and batched (200), upserted with `onConflict: 'user_id,app,kind,id'` and `user_id` from the session; pulls take rows with `server_updated_at` after the last pull on start, focus, back online and every 3 minutes. First sync on a device, or after the account copy was purged, pushes everything then pulls. `app_states.last_synced_at` is updated after a successful sync; registration is an insert-only upsert (`ignoreDuplicates`).
- Offline: sync isn't needed offline, but local edits must sync once back online. There is no service worker, so the engine chunk can't load offline; `status.ts` doesn't try while `navigator.onLine` is false, never keeps a failed import, and retries on `online`, focus and visibility. On start the engine queues the persisted `remember:sync` queue plus every key changed after its saved watermark (`seenAt`, `pendingAtStart` in items.ts), so edits made while it wasn't loaded are pushed. If a service worker is ever added, keep `engine-*.js` out of its precache.
- Sync stops, keeping local data, when `app_states.deleted_at` is set (note in Settings with a link to the account page, restorable for 30 days) or `profiles.delete_after` is set ("Your account is set to be deleted."). It resumes on its own after a restore.
- "Delete everything" while signed in also deletes the synced copies (via tombstones); Settings says so. This is intended.
- Copy: no account is needed to use remember; signing in is only for optional sync. Never word anything as if an account were required.

## Tools

- Use Claude in Chrome whenever it helps (checking the live site, Search Console, Analytics, DNS); don't hesitate.
- Tests: `npm test` (Vitest) and `npm run e2e` (Playwright on installed Chrome). Run both before pushing.
