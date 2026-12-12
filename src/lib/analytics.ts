/*
 * Google Analytics 4 page views. gtag only exists on the production site (see vite.config.ts), so this
 * does nothing in development, tests and previews. We send the route's pattern and a generic title,
 * never the URL's query, fragment, stack names or card text.
 */
type Gtag = (...args: unknown[]) => void

const ROUTES: [RegExp, string, string][] = [
  [/^\/$/, '/', 'Landing'],
  [/^\/privacy\/?$/, '/privacy/', 'Privacy'],
  [/^\/app\/?$/, '/app', 'Home'],
  [/^\/app\/stacks\/[^/]+\/?$/, '/app/stacks/:id', 'Stack'],
  [/^\/app\/review\/?$/, '/app/review', 'Review'],
  [/^\/app\/import\/?$/, '/app/import', 'Import'],
  [/^\/app\/settings\/?$/, '/app/settings', 'Settings'],
  [/^\/app\/wrapped\/?$/, '/app/wrapped', 'Wrapped'],
  [/^\/share\/?$/, '/share', 'Shared stack'],
]

export function trackPage(pathname: string) {
  const gtag = (window as unknown as { gtag?: Gtag }).gtag
  const id = (window as unknown as { __GA_ID?: string }).__GA_ID
  if (!gtag || !id) return
  const [, path, title] = ROUTES.find(([re]) => re.test(pathname)) ?? [null, '/not-found', 'Not found']
  gtag('event', 'page_view', {
    page_title: `${title} · remember`,
    page_location: location.origin + path,
    page_path: path,
    page_referrer: document.referrer ? new URL(document.referrer).origin : undefined,
  })
}
