# remember: implementation plan

remember is a front-end-only spaced-repetition flashcard app. Everything a person makes lives in their
browser (localStorage). There is no backend of its own; optional account sync (added 2026-12-14) uses the shared
praneeth-rdy Supabase project, loaded only for signed-in people (see CLAUDE.md, "Sync"). The brand book in `brand/` is the source of truth for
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
| Sync (optional) | @supabase/ssr in a lazy chunk, sync_items rows per stack, card and review day (settings stay per device) | Signed-out visitors load and send nothing |
| Tests | Vitest (scheduler, strength, streak, import parsers), Playwright (e2e) | |

## Routes

| Path | Screen |
| --- | --- |
| `/` | Home. First visit (no stacks): the welcome, with the pitch, a live demo deck, the five choices and the way in (new stack, samples, import). After that: due today, Start / Quick 10 / Mix, streak, stacks with strength rings |
| `/stacks/:id` | Stack: add cards, paste a list, edit, retire, share, export, review this stack |
| `/review` | Session (`?stacks=a,b&limit=10`): recall, flip, choose; forgot returns in-session |
| `/import` | Paste, CSV, JSON backup; preview first, skip duplicates |
| `/settings` | Theme, haptics, sync (sign in / status / sign out), export/backup, delete everything, data and privacy |
| `/wrapped` | Yearly Wrapped card |
| `/share` | Share-link preview (stack in the URL fragment, never sent to a server); copy into my remember |
| `/privacy` | Privacy, inside the app shell |
| `/app/*` | Redirects to the same path without `/app` (where the app used to live) |

One site, not a marketing page plus an app: the home page is the app, and someone new sees the welcome there.
Titles and descriptions live in `src/seo/routes.ts`, used at build time and at runtime.

## Hosting, SEO, analytics

- Built for `/`, served at https://remember.praneeth-rdy.com from the `build` branch (workflow copied from ../whiteboard).
- `public/CNAME`, `public/robots.txt` (points at the sitemap); the build writes an HTML file per route (titles
  from `src/seo/routes.ts`; only `/` and `/privacy` indexable), `404.html` (app shell, noindex) and `sitemap.xml`.
- Title, description, canonical, Open Graph, Twitter, JSON-LD `WebApplication`, crawlable fallback copy.
- GA4 is injected by a Vite plugin in production builds only, never when `E2E=1`, and at runtime only on the
  production hostname. Page views send a generic route name and the path only (no query, fragment or
  stack names), so card content never reaches Google.
