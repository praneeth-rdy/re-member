<p align="center">
  <a href="https://remember.praneeth-rdy.com"><img src="brand/logo/svg/remember-wordmark-ink.svg" alt="remember" width="280" /></a>
</p>

<p align="center"><b>See it again, right before you forget.</b><br />
A spaced-repetition flashcard app that lives in your browser.</p>

<p align="center"><a href="https://remember.praneeth-rdy.com"><b>remember.praneeth-rdy.com</b></a></p>

---

remember is a flashcard app for people who actually want things to stick. Make stacks, write your own question and answer cards, recall each answer, flip, then pick when the card comes back. No AI and no account needed: your cards stay in your browser. If you want them on more than one device, you can sign in to sync (optional).

## Features

- **Five plain choices**: forgot (1 min), shaky (6 min), almost (10 min), nailed it (5 days, then x2.5 each time: 5d, 12d, 30d, 75d), retire (never). Forgotten cards come back in the same session.
- **Due today** on Home, **Quick 10** sessions, and **Mix** to review several stacks together. Cards always come shuffled.
- **Recall before reveal**: cards flip in 3D and file away in the direction of your choice. Swipe right for nailed it, left for forgot. Keys: space flips, 1 to 5 choose, z undoes.
- **Streaks** with one free freeze a week, and **memory strength** (0 to 100) for every card and stack.
- **Import** a pasted list (`question :: answer`), a CSV (`question, answer, stack`) or a JSON backup. Imports preview first and skip exact duplicates.
- **Export** CSV or a full JSON backup, and **share a stack by link**: the cards travel in the link's `#fragment`, which browsers never send to a server.
- **Wrapped**: your year in cards, made to screenshot.
- **Optional sync** across devices: no account needed to use remember, but you can sign in from Settings to sync stacks, cards and reviews. Settings stay on each device. Signed out, nothing changes and nothing is sent.
- Light and dark themes that follow your system (or pick one in Settings), and reduced-motion support throughout.

## Privacy

Everything you make is stored in your browser's `localStorage` on your device. Signed out, nothing is uploaded and the app doesn't contact the sync backend at all. If you choose to sign in to sync, your stacks, cards and review history are also stored with your account (settings stay on each device) ([account privacy](https://auth.praneeth-rdy.com/privacy)). The production site loads Google Analytics 4 to count page views; it receives only the screen's name and route pattern (for example `/stacks/:id`), never stack names, card text or choices. Analytics is injected into production builds only, is skipped for e2e builds (`E2E=1`), and only runs on the production hostname, so local development and tests never load it. Fonts are self-hosted. See [the privacy page](https://remember.praneeth-rdy.com/privacy).

## Tech

React 19, TypeScript, Vite, Tailwind CSS v4, react-router, zustand (persisted to localStorage), Motion for animation, sonner for toasts, lucide icons plus the brand's own icon set, and self-hosted Funnel Display, Funnel Sans and Martian Mono via Fontsource. Unit tests with Vitest, end-to-end tests with Playwright.

```
src/
  lib/          scheduler, strength, streaks, import/export, share links, store, analytics, splash
  lib/sync/     optional account sync: merge logic, cookie check, lazily loaded Supabase engine
  components/   flashcard, choice bar, strength ring, shuffle loader, logo, dialogs
  pages/        Home (welcome for first-timers), Stack, Review, Import, Settings, Wrapped, Share, Privacy
brand/          the brand kit: logo, icons, animations, tokens, brand book
docs/PLAN.md    the implementation plan
```

The logo-build splash is inline in `index.html` so it paints before any JavaScript. It plays once per page load; the app waits for it to finish and fade out before any screen animates in (`src/lib/splash.ts`).

## Develop

```sh
npm install
cp .env.example .env.local   # optional: Supabase URL and publishable key for sync
npm run dev        # http://localhost:5173
npm test           # unit tests
npm run e2e        # builds with E2E=1 and runs Playwright on your installed Chrome
npm run build      # production build in dist/
```

## Deploy

Every push to `main` runs `.github/workflows/build-export.yaml`: install, unit tests, e2e tests, build, then publish `dist/` to the `build` branch, which GitHub Pages serves at the custom domain in `public/CNAME`. The build also writes:

- one HTML file per route in `src/seo/routes.ts` (`privacy.html`, `review.html`, `import.html`, ...), each with its own title and description, so deep links return 200; only `/` and `/privacy` are indexable, the rest are `noindex`;
- `404.html`: the app shell (marked `noindex`) for dynamic paths like `/stacks/:id`;
- `sitemap.xml` from the indexable routes, referenced by `public/robots.txt`.

Sync needs the repository secrets `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (passed to the e2e and build steps); without them the site builds with no sync UI.

Analytics uses the GA4 property remember.praneeth-rdy.com (stream "remember web", measurement ID `G-3XRYXGMJ27`, enhanced measurement off so only the app's own path-only page views are sent). The ID is the default in `vite.config.ts` and the repository variable `GA_ID`; build with `GA_ID=` (empty) to leave analytics out, and the privacy text will say so.

## Brand

The brand kit in [`brand/`](brand/) (logo, icons, animations, tokens and the brand book) is the source of truth for the look, voice and motion. Fonts are under the SIL Open Font License.

## License

[MIT](LICENSE)
