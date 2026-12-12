# remember brand assets, v1.0 (December 12, 2026)

For remember, the flashcard app at remember.praneeth-rdy.com. Everything here matches the brand book.

## What's inside
- `README.md`
- `animation/` (7 files)
- `favicon/` (8 files)
- `icons/` (32 files)
- `logo/` (74 files)
- `remember-brand-book.pdf`
- `remember-brand-brief.txt`
- `social/` (2 files)
- `tokens/` (1 files)

## Folders
- **logo/svg**: the wordmark in Ink and White, lockups on Highlighter and Night, the short form (the "re" card alone), one-color black and white short forms with the letters knocked out, and app icons on white (default), ink and highlighter tiles. All letters are outlined Funnel Display ExtraBold paths, so no fonts are needed.
- **logo/png**: every short form and app icon from 16 to 1024 px, and wordmarks and lockups at 1200 px wide.
- **favicon**: favicon.svg, favicon.ico (16/32/48), apple-touch-icon (180), PWA icons (192, 512), a maskable 512 and a full-bleed 1024 App Store icon (the store applies its own corner mask).
- **animation**: animated SVGs, usable as `<img src>` or inline. Each one respects reduced motion.
  - `remember-loader-shuffle.svg`: the page loader. Use it for every page load, route change, opening a stack and starting a session. Show it after 300 ms, keep it for at least one 1.5 s loop, and put "Shuffling..." under it.
  - `remember-loader-shuffle.html`: the same loader as HTML and CSS, ready to drop into the app.
  - `remember-logo-build.svg`: the "re" card flips in and "member" slides out. Plays once.
  - `remember-wait-flip.svg`: small waits inside a button. Never for a page.
  - `remember-syncing.svg`, `remember-strength-ring.svg`, `remember-streak-tick.svg`.
- **icons**: 16 brand icons on a 24 px grid with a 2 px stroke, as SVG and 96 px PNG. Recolor them through the `stroke` attribute; the red margin line stays red.
- **social**: Open Graph card, 1200 x 630.
- **tokens**: CSS custom properties for color, type, shape, motion and the review schedule.
- **remember-brand-brief.txt**: the whole brand as plain text for AI tools and briefs.
- **remember-brand-book.pdf**: the brand book.

## Rules in one breath
One word, lowercase, no hyphen. The "re" card is the only short form. Never put the logo on Ballpoint blue. Text on Highlighter is always ink.

## Fonts
Funnel Display, Funnel Sans and Martian Mono, all under the SIL Open Font License, from Google Fonts.
