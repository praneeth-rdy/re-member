import { expect, test, type Page } from '@playwright/test'

const analyticsHosts = /googletagmanager\.com|google-analytics\.com|analytics\.google\.com/

function watchAnalytics(page: Page) {
  const hits: string[] = []
  page.on('request', (r) => {
    if (analyticsHosts.test(r.url())) hits.push(r.url())
  })
  return hits
}

test('the logo build plays once, then the welcome shows, with no analytics', async ({ page }) => {
  const hits = watchAnalytics(page)
  await page.goto('/')
  await expect(page.locator('#splash')).toBeVisible()
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 5000 })
  const marks = await page.evaluate(() => Object.fromEntries(performance.getEntriesByType('mark').map((m) => [m.name, m.startTime])))
  // the build finished before the fade began, and the splash was gone before the hero showed
  expect(marks['splash:built']).toBeLessThan(marks['splash:fade-start'])
  expect(marks['splash:fade-start']).toBeLessThan(marks['splash:removed'])
  await expect(page.getByRole('heading', { level: 1 })).toContainText('right before you')
  await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('opacity', '1')
  expect(await page.evaluate(() => typeof (window as unknown as { gtag?: unknown }).gtag)).toBe('undefined')
  expect(hits).toEqual([])
})

test('the splash does not replay on client-side navigation', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 5000 })
  await page.getByRole('link', { name: 'How your data is handled' }).click()
  await expect(page).toHaveURL(/\/privacy$/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('stay in your')
  await page.getByRole('link', { name: 'remember home' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('right before you')
  await expect(page.locator('#splash')).toHaveCount(0)
})

test('signed out: no request to Supabase, and a quiet sign-in link in Settings', async ({ page }) => {
  const supabase: string[] = []
  page.on('request', (r) => {
    if (/supabase\.(co|in)|auth\.praneeth-rdy\.com/.test(r.url())) supabase.push(r.url())
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Try two sample stacks' }).click()
  await page.goto('/settings')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Make it yours')
  const signIn = page.getByRole('link', { name: 'Sign in to sync' })
  // the link only exists in builds with the Supabase env vars
  if (await signIn.count()) {
    const href = await signIn.getAttribute('href')
    expect(href).toBe(`https://auth.praneeth-rdy.com/?return=${encodeURIComponent(page.url())}`)
  }
  await page.waitForTimeout(500)
  expect(supabase).toEqual([])
})

test('signed in but the sync engine fails to load or the network is down: it is retried when back online', async ({ page, context }) => {
  // a sign-in cookie (not a valid session) makes the app load the engine; keep Supabase itself unreachable
  await context.addCookies([{ name: 'sb-hmvxrfhmjyzmqrkxyphv-auth-token', value: 'base64-e30', domain: 'localhost', path: '/' }])
  await page.route(/supabase\.(co|in)/, (r) => r.abort())
  let engineOk = 0
  let failFirst = true
  await page.route(/\/assets\/engine-[^/]+\.js$/, async (r) => {
    if (failFirst) return r.abort()
    engineOk++
    await r.continue()
  })
  await page.goto('/settings')
  const panel = page.locator('section', { hasText: 'Your data' })
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Make it yours')
  test.skip(!(await panel.getByText('Sync', { exact: true }).count()), 'build without sync config')
  // the first load failed: no permanent failure, it shows a retrying state
  await expect(panel.getByText("Couldn't sync, trying again")).toBeVisible()
  // offline: focus doesn't try to load
  await context.setOffline(true)
  failFirst = false
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(panel.getByText("Offline · changes will sync when you're back online")).toBeVisible()
  expect(engineOk).toBe(0)
  // back online: it loads (this cookie holds no real session, so it settles on signed out)
  await context.setOffline(false)
  await expect.poll(() => engineOk).toBe(1)
  await expect(panel.getByRole('link', { name: 'Sign in to sync' })).toBeVisible()
})

test('make a stack, add cards, review them', async ({ page }) => {
  const hits = watchAnalytics(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'New stack' }).first().click()
  await page.getByLabel('Name').fill('Test stack')
  await page.getByRole('button', { name: 'Create stack' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Test stack' })).toBeVisible()
  for (const [q, a] of [
    ['2 + 2', '4'],
    ['Capital of France', 'Paris'],
  ]) {
    await page.getByLabel('Question').fill(q)
    await page.getByLabel('Answer').fill(a)
    await page.getByRole('button', { name: 'Add card' }).click()
  }
  await expect(page.getByText('2 cards')).toBeVisible()
  await page.getByRole('link', { name: /Review 2/ }).click()
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: /^Flip/ }).click()
    await page.getByRole('button', { name: /nailed it/ }).click()
  }
  await expect(page.getByText('session done')).toBeVisible()
  // everything stayed in this browser
  const saved = await page.evaluate(() => localStorage.getItem('remember:v1') ?? '')
  expect(saved).toContain('Capital of France')
  expect(hits).toEqual([])
})

test('paste import previews and skips duplicates', async ({ page }) => {
  await page.goto('/import')
  await page.getByLabel('Your list').fill('a :: b\nc :: d\na :: b\nbroken line')
  await page.getByLabel('Into stack').selectOption({ label: 'New stack…' })
  await page.getByLabel('New stack name').fill('Pasted')
  await expect(page.getByText('2 cards ready for Pasted. 1 duplicate skipped.')).toBeVisible()
  await expect(page.getByText(/line 4: it has no answer/)).toBeVisible()
  await page.getByRole('button', { name: 'Import 2 cards' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Pasted' })).toBeVisible()
})

test('a share link carries the cards in the fragment', async ({ page }) => {
  // a link in the app's own format: 'j' + base64url(JSON), the uncompressed variant
  await page.goto('/')
  const frag = await page.evaluate(() => {
    const json = JSON.stringify({ v: 1, n: 'Shared one', c: [['q1', 'a1'], ['q2', 'a2']] })
    return 'j' + btoa(json).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
  })
  await page.goto(`/share#${frag}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Shared one' })).toBeVisible()
  await page.getByRole('button', { name: 'Copy into my remember' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Shared one' })).toBeVisible()
  await expect(page).toHaveURL(/\/stacks\//)
})

test('deep links render the app (404.html fallback is the same shell)', async ({ page, request }) => {
  const fallback = await request.get('/404.html')
  expect(await fallback.text()).toContain('noindex')
  await page.goto('/stacks/does-not-exist')
  await expect(page.getByText("This stack isn't here.")).toBeVisible()
})

test('each route has its own page with the right title, and old /app links still land', async ({ page, request }) => {
  const privacy = await request.get('/privacy')
  expect(privacy.status()).toBe(200)
  expect(await privacy.text()).toContain('<title>privacy · remember</title>')
  const review = await (await request.get('/review')).text()
  expect(review).toContain('noindex')
  const sitemap = await (await request.get('/sitemap.xml')).text()
  expect(sitemap).toContain('/privacy</loc>')
  expect(sitemap).not.toContain('/review')
  await page.goto('/app/import')
  await expect(page).toHaveURL(/\/import$/)
  await expect(page).toHaveTitle('import · remember')
})
