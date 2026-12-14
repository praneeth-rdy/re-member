import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/*
 * Late start: the engine wasn't loaded while the person edited (offline, or the chunk failed to load).
 * When it starts, everything changed since its last saved watermark must be pushed.
 */

type Row = { kind: string; id: string; deleted: boolean; updated_at: number; data: unknown }
const pushed: Row[] = []

// a tiny stand-in for the Supabase client: answers the engine's queries and records upserts
function fakeClient() {
  const result = (table: string, op: string) => {
    if (table === 'profiles') return { data: { delete_after: null }, error: null }
    if (table === 'app_states' && op === 'select') return { data: { first_synced_at: 'first', deleted_at: null }, error: null }
    if (table === 'sync_items' && op === 'select') return { data: [], error: null }
    return { data: null, error: null }
  }
  const query = (table: string, op: string) => {
    const q: Record<string, unknown> = {}
    for (const m of ['eq', 'gt', 'order', 'limit']) q[m] = () => q
    q.maybeSingle = () => Promise.resolve(result(table, op))
    q.then = (ok: (v: unknown) => unknown, bad: (e: unknown) => unknown) => Promise.resolve(result(table, op)).then(ok, bad)
    return q
  }
  return {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'a@b.c' } } }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signOut: async () => ({ error: null }),
    },
    from: (table: string) => ({
      select: () => query(table, 'select'),
      update: () => query(table, 'update'),
      upsert: (rows: Row | Row[]) => {
        if (table === 'sync_items') pushed.push(...(Array.isArray(rows) ? rows : [rows]))
        return query(table, 'upsert')
      },
    }),
  }
}
vi.mock('@supabase/ssr', () => ({ createBrowserClient: () => fakeClient() }))

describe('engine starting late', () => {
  beforeEach(() => {
    pushed.length = 0
    localStorage.clear()
  })
  afterEach(async () => (await import('../src/lib/sync/engine')).stop())

  it('pushes edits made while the engine was not loaded, and only those', async () => {
    const { useStore } = await import('../src/lib/store')
    const { logDay } = await import('../src/lib/sync/items')
    const s = useStore.getState()
    useStore.setState({ stacks: {}, cards: {}, log: [], tombstones: {}, logStamps: {}, undone: {} })
    // already synced before: an old stack and card
    const old = s.createStack('Old')
    const oldCard = s.addCard(old, 'old q', 'a')!
    const gone = s.createStack('Gone')
    // the engine last ran (and saved its watermark) a minute from now's perspective: well after these
    const watermark = Date.now() + 5_000
    localStorage.setItem('remember:sync', JSON.stringify({ userId: 'u1', firstSyncedAt: 'first', lastPulled: null, dirty: [], seenAt: watermark }))
    // edits while the engine wasn't loaded (stamps from a later clock)
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(watermark + 60_000)
    const fresh = s.addCard(old, 'new q', 'a')!
    s.deleteStack(gone)
    const reviewed = s.addCard(old, 'reviewed', 'a')!
    const undo = s.review(reviewed, 'forgot')!
    s.undoReview(undo)
    vi.useRealTimers()

    const { start } = await import('../src/lib/sync/engine')
    await start()
    const keys = pushed.map((r) => `${r.kind}:${r.id}`)
    expect(keys).toEqual(expect.arrayContaining([`card:${fresh}`, `stack:${gone}`, `card:${reviewed}`, `stack:${old}`, `log:${logDay(watermark + 60_000)}`]))
    expect(pushed.find((r) => r.id === gone)!.deleted).toBe(true)
    const day = pushed.find((r) => r.kind === 'log')!
    expect((day.data as { undone: string[] }).undone).toHaveLength(1)
    expect(keys).not.toContain(`card:${oldCard}`) // unchanged since the watermark: not sent again
    // the queue is empty and the watermark moved on
    const saved = JSON.parse(localStorage.getItem('remember:sync')!)
    expect(saved.dirty).toEqual([])
    expect(saved.seenAt).toBeGreaterThanOrEqual(Date.now() - 5_000)
  })

  it('without a usable watermark, pushes everything (full merge)', async () => {
    const { useStore } = await import('../src/lib/store')
    useStore.setState({ stacks: {}, cards: {}, log: [], tombstones: {}, logStamps: {}, undone: {} })
    const id = useStore.getState().createStack('S')
    const c = useStore.getState().addCard(id, 'q', 'a')!
    localStorage.setItem('remember:sync', JSON.stringify({ userId: 'u1', firstSyncedAt: 'first', lastPulled: null, dirty: [] }))
    const { start } = await import('../src/lib/sync/engine')
    await start()
    expect(pushed.map((r) => `${r.kind}:${r.id}`).sort()).toEqual([`card:${c}`, `stack:${id}`].sort())
  })
})

describe('loading the engine', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.stubEnv('VITE_SUPABASE_URL', 'https://hmvxrfhmjyzmqrkxyphv.supabase.co')
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test')
    document.cookie = 'sb-hmvxrfhmjyzmqrkxyphv-auth-token=base64-x'
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
    document.cookie = 'sb-hmvxrfhmjyzmqrkxyphv-auth-token=; expires=Thu, 01 Jan 1970 00:00:00 GMT'
  })

  it('offline: does not try to load, then loads on `online`', async () => {
    const status = await import('../src/lib/sync/status')
    const start = vi.fn(async () => {})
    const load = vi.spyOn(status.loader, 'load').mockResolvedValue({ start } as never)
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    status.initSync()
    expect(load).not.toHaveBeenCalled()
    expect(status.useSync.getState().state).toBe('offline')
    online.mockReturnValue(true)
    window.dispatchEvent(new Event('online'))
    await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(1))
  })

  it('a failed load is retried on focus, not kept', async () => {
    const status = await import('../src/lib/sync/status')
    const start = vi.fn(async () => {})
    const load = vi.spyOn(status.loader, 'load').mockRejectedValueOnce(new TypeError('Failed to fetch dynamically imported module')).mockResolvedValue({ start } as never)
    status.startSyncIfSignedIn()
    await vi.waitFor(() => expect(status.useSync.getState().state).toBe('error'))
    status.startSyncIfSignedIn() // what the focus, visibility and online listeners call
    await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(1))
    expect(load).toHaveBeenCalledTimes(2)
  })
})
