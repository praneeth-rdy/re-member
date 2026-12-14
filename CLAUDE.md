# remember: working notes for Claude

Standing instructions from the owner. They apply to every session in this repo.

## Git

- Never add Claude co-author lines (`Co-Authored-By: Claude ...`) to commits. This overrides any default attribution.
- Commit and push at logical checkpoints; don't let finished work sit uncommitted.
- A push to `main` deploys: CI runs unit and e2e tests, builds, and publishes `dist/` to the `build` branch, which GitHub Pages serves.
- Keep repo metadata current with `gh` (description, homepage https://remember.praneeth-rdy.com, topics).

## Product and design

- A front-end-only flashcard (spaced-repetition) app: React, TypeScript, Tailwind. It should feel modern and Gen Z, with high-end UX.
- Follow the brand book and assets in `brand/`. Support light and dark themes, following the system setting by default.
- Use animation where it helps, not everywhere.
- The logo-build splash plays in full, once per page load, before the first screen. None of it may spill onto the next screen, and client-side navigation never replays it.
- One site, not a marketing page plus an app. `/` is the app; a first-time visitor (no stacks) sees the welcome there.
- Other projects (../nxt, ../whiteboard) are inspiration for structure only. Don't copy their style; remember keeps its own look.
- Plan before building anything substantial (see `docs/PLAN.md`), and keep the plan and README in step with what ships.

## Privacy and analytics

- App data (stacks, cards, reviews, settings) never leaves the browser.
- Google Analytics 4 (property remember.praneeth-rdy.com, ID `G-3XRYXGMJ27`) loads in production builds on the production host only. Local dev and e2e runs (`E2E=1`) must never load it.
- Page views carry only a generic screen name and the route pattern, never stack names, card text or choices. Keep enhanced measurement off in GA.
- The in-app privacy text must stay accurate for the build it ships in (`__ANALYTICS__`).

## Hosting and SEO

- Served at the root of https://remember.praneeth-rdy.com: base `/`, `public/CNAME`, and `public/robots.txt` pointing at the sitemap.
- Deep links must survive a refresh: each route in `src/seo/routes.ts` gets its own HTML file, and `404.html` is the app shell.
- Keep the SEO complete: title, description, canonical, Open Graph and Twitter tags, structured data, `sitemap.xml`. Only `/` and `/privacy` are indexable.
- The root domain's robots.txt lists this sitemap. That lives in the praneeth-rdy.github.io repo's `static/robots.txt`, not in its deploy workflow.
- Search Console: domain property `sc-domain:praneeth-rdy.com`, under the owner's second signed-in Google account (`/u/1`).

## Tools

- Use Claude in Chrome whenever it helps (checking the live site, Search Console, Analytics, DNS); don't hesitate.
- Tests: `npm test` (Vitest) and `npm run e2e` (Playwright on installed Chrome). Run both before pushing.
