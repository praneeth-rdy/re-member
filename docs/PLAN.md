# remember: implementation plan

remember is a front-end-only spaced-repetition flashcard app. Everything a person makes lives in their
browser (localStorage). There is no backend. The brand book in `brand/` is the source of truth for
look, voice and motion.

## Stack

| Concern | Choice | Why |
| --- | --- | --- |
| Build | Vite 8, TypeScript, React 19 | Fast, static output for GitHub Pages |
| Styling | Tailwind CSS v4 + brand tokens as CSS variables | Light and dark from the same tokens |
| Routing | react-router (BrowserRouter) | Real paths; 404.html shell keeps deep links alive on Pages |
| State | zustand + `persist` to localStorage | Small, synchronous, no server |
| Motion | `motion` (Framer Motion) + CSS keyframes | Flip, file, deal, celebrate per the brand book |
| Fonts | Funnel Display, Funnel Sans, Martian Mono via Fontsource | Self-hosted: no request to Google Fonts |
| Toasts | sonner, styled as the brand's ink toasts | Accessible, undo action |
| Tests | Vitest (scheduler, strength, streak, import parsers), Playwright (e2e) | |

## Routes

| Path | Screen |
| --- | --- |
| `/` | Landing: hero with a live demo card, how it works, the five choices, features, privacy, CTA |
| `/app` | Home: due today, Start / Quick 10 / Mix, streak, stacks with strength rings |
| `/app/stacks/:id` | Stack: add cards, paste a list, edit, retire, share, export, review this stack |
| `/app/review` | Session (`?stacks=a,b&limit=10`): recall, flip, choose; forgot returns in-session |
| `/app/import` | Paste, CSV, JSON backup; preview first, skip duplicates |
| `/app/settings` | Theme, haptics, export/backup, delete everything, data and privacy |
| `/app/wrapped` | Yearly Wrapped card |
| `/share` | Share-link preview (stack in the URL fragment, never sent to a server); copy into my remember |
| `/privacy` | Public privacy page (prerendered as `privacy/index.html`) |

## Scheduling (brand book starting values)

- forgot 1 min (returns this session), shaky 6 min, almost 10 min, nailed it 5 days then x2.5 per consecutive
  nailed it, retire never. Any non-nailed choice resets the growth.
- Strength 0–100 per card: recency-weighted average of the last choices, plus a bonus for a long gap,
  minus decay when overdue. Stack strength is the mean of its active cards.
- Streak: a day with at least one review. One freeze per ISO week covers a single missed day.

## Splash (logo build)

- Inline in `index.html` so it paints before any JS: the brand's `remember-logo-build.svg` (0.9 s, once).
- The app mounts underneath but stays hidden. The splash waits for the animation's `animationend`
  (with a timeout fallback) **and** for the app to be ready, then fades out and is removed.
  Only then is `window.__splashDone` resolved and the landing's own entrance animations start, so no
  part of the splash overlaps the next screen. Reduced motion: final frame, short hold.
- Route changes never replay it. Lazy routes use the brand's card-shuffle loader (after 300 ms, at least one 1.5 s loop).

## Hosting, SEO, analytics

- Built for `/`, served at https://remember.praneeth-rdy.com from the `build` branch (workflow copied from ../whiteboard).
- `public/CNAME`, `public/robots.txt` (points at the sitemap); the build writes `404.html` (app shell, noindex),
  `privacy/index.html` and `sitemap.xml`.
- Title, description, canonical, Open Graph, Twitter, JSON-LD `WebApplication`, crawlable fallback copy.
- GA4 is injected by a Vite plugin in production builds only, never when `E2E=1`, and at runtime only on the
  production hostname. Page views send a generic route name and the path only (no query, fragment or
  stack names), so card content never reaches Google.
