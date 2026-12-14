/*
 * The network half of sync, loaded only when the shared sign-in cookie is present (see ./status.ts).
 * Local storage stays what the UI reads; this copies changes up and down in the background:
 *  - push: changed keys are queued (persisted in `remember:sync`), debounced, upserted in batches, retried
 *  - pull: rows with server_updated_at after the last pull, on start, on focus, when back online and every
 *    few minutes; a row is applied only when newer than the local copy (see ./items.ts)
 *  - first sync on this device (or after the account's remember data was purged): push everything, then pull
 * Sync stops, keeping local data, when the person signs out, deletes remember's data on their account page
 * or schedules their account for deletion.
 */
import { createBrowserClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useStore } from '../store'
import { allKeys, applyRemote, changedKeys, pendingAtStart, toItem, type RemoteRow } from './items'
import { SUPABASE_KEY, SUPABASE_URL, useSync } from './status'

const APP = 'remember'
const SAVED_KEY = 'remember:sync'
const PUSH_DELAY = 2500
const PULL_EVERY = 3 * 60_000
const MIN_FULL_GAP = 15_000
const BATCH = 200
const PAGE = 1000

interface Saved {
  userId: string
  /** app_states.first_synced_at: a different value means the account's copy was purged and made again */
  firstSyncedAt: string
  /** server_updated_at of the newest row pulled */
  lastPulled: string | null
  /** keys changed here and not yet pushed */
  dirty: string[]
  /**
   * Watermark: when `dirty` was last saved (on every queued change and after every push). Everything
   * changed before it is pushed or in `dirty`; anything newer was edited while the engine wasn't
   * running and is queued on start (see pendingAtStart).
   */
  seenAt: number
}

let client: SupabaseClient | null = null
let running: { stop: () => void } | null = null

function getClient() {
  client ??= createBrowserClient(SUPABASE_URL, SUPABASE_KEY, {
    cookieOptions: {
      domain: /(^|\.)praneeth-rdy\.com$/.test(location.hostname) ? '.praneeth-rdy.com' : undefined,
      path: '/',
      sameSite: 'lax',
      secure: location.protocol === 'https:',
    },
  })
  return client
}

function loadSaved(): Saved | null {
  try {
    return JSON.parse(localStorage.getItem(SAVED_KEY) ?? 'null')
  } catch {
    return null
  }
}

/** stops the engine, keeping its queue (used by tests) */
export function stop() {
  running?.stop()
}

export async function start() {
  if (running) return
  const supabase = getClient()
  const { data, error } = await supabase.auth.getSession()
  const user = data.session?.user
  if (!user && (!navigator.onLine || error?.name === 'AuthRetryableFetchError')) {
    // couldn't refresh the session while offline: still signed in, try again when back online
    useSync.setState({ state: 'offline' })
    window.addEventListener('online', () => void start(), { once: true })
    return
  }
  if (!user) {
    // the cookie was stale: nothing to sync, and the next sign-in starts with a full merge
    localStorage.removeItem(SAVED_KEY)
    useSync.setState({ state: 'off', email: undefined, signOut: undefined })
    return
  }
  if (running) return

  let saved: Saved | null = loadSaved()
  if (saved?.userId !== user.id) saved = null
  const pending = saved ? pendingAtStart(useStore.getState(), saved.dirty, saved.seenAt) : null
  if (!pending) saved = null // no usable watermark: the first sync pushes everything
  const dirty = new Set(pending ?? [])

  let stopped = false
  let busy = false
  let again = false
  let lastFull = 0
  let failures = 0
  let pushTimer: ReturnType<typeof setTimeout> | undefined
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  let applying = false

  const save = () => {
    if (!saved || stopped) return
    saved = { ...saved, dirty: [...dirty], seenAt: Date.now() }
    localStorage.setItem(SAVED_KEY, JSON.stringify(saved))
  }
  const status = (state: 'syncing' | 'synced' | 'offline' | 'error' | 'deleted' | 'account-deleting') => !stopped && useSync.setState({ state })

  /** can this person sync remember right now? registers the app on first use */
  async function check(): Promise<{ ok: true; firstSyncedAt: string } | { ok: false; why: 'deleted' | 'account-deleting' }> {
    const profile = await supabase.from('profiles').select('delete_after').eq('id', user!.id).maybeSingle()
    if (profile.error) throw profile.error
    if (profile.data?.delete_after) return { ok: false, why: 'account-deleting' }
    let st = await supabase.from('app_states').select('first_synced_at, deleted_at').eq('app', APP).maybeSingle()
    if (st.error) throw st.error
    if (!st.data) {
      // insert-only: an existing row (even a deleted one) is left alone
      const ins = await supabase.from('app_states').upsert({ app: APP }, { onConflict: 'user_id,app', ignoreDuplicates: true })
      if (ins.error) throw ins.error
      st = await supabase.from('app_states').select('first_synced_at, deleted_at').eq('app', APP).maybeSingle()
      if (st.error) throw st.error
      if (!st.data) throw new Error('app_states row missing')
    }
    if (st.data.deleted_at) return { ok: false, why: 'deleted' }
    return { ok: true, firstSyncedAt: st.data.first_synced_at }
  }

  async function push() {
    const keys = [...dirty]
    if (!keys.length) return false
    const state = useStore.getState()
    const items = keys.map((k) => toItem(state, k)).filter((i) => i !== null)
    const rows = items.map((i) => ({ user_id: user!.id, app: APP, kind: i.kind, id: i.id, data: i.data, deleted: i.deleted, updated_at: i.updated_at }))
    for (let i = 0; i < rows.length; i += BATCH) {
      const chunk = rows.slice(i, i + BATCH)
      const { error } = await supabase.from('sync_items').upsert(chunk, { onConflict: 'user_id,app,kind,id' })
      if (!error) continue
      // a row the server refuses (too large, bad id): send the rest one by one and drop the bad ones
      if (error.code === '23514' || error.code === '22001') {
        for (const row of chunk) {
          const one = await supabase.from('sync_items').upsert(row, { onConflict: 'user_id,app,kind,id' })
          if (one.error && one.error.code !== '23514' && one.error.code !== '22001') throw one.error
          if (one.error) console.warn(`remember sync: skipped ${row.kind} ${row.id} (${one.error.message})`)
        }
      } else throw error
    }
    // keys edited again while we were pushing stay queued
    const now = useStore.getState()
    const sent = new Map(items.map((i) => [`${i.kind}:${i.id}`, i.updated_at]))
    for (const k of keys) {
      const cur = toItem(now, k)
      if (!cur || cur.updated_at === sent.get(k)) dirty.delete(k)
    }
    save()
    return true
  }

  async function pull() {
    let cursor = saved!.lastPulled
    // look back a minute on the first page, in case a slow write committed just behind the last pull
    let from = cursor
    if (cursor) {
      const t = Date.parse(cursor)
      if (Number.isFinite(t)) from = new Date(t - 60_000).toISOString()
    }
    for (;;) {
      let q = supabase.from('sync_items').select('kind,id,data,deleted,updated_at,server_updated_at').eq('app', APP).order('server_updated_at', { ascending: true }).limit(PAGE)
      if (from) q = q.gt('server_updated_at', from)
      const { data, error } = await q
      if (error) throw error
      if (!data.length) break
      apply(data as RemoteRow[])
      cursor = (data[data.length - 1] as { server_updated_at: string }).server_updated_at
      from = cursor
      if (data.length < PAGE) break
    }
    saved = { ...saved!, lastPulled: cursor }
    save()
  }

  function apply(rows: RemoteRow[]) {
    const { next, resolved, repush } = applyRemote(useStore.getState(), rows, Date.now())
    for (const k of resolved) dirty.delete(k)
    for (const k of repush) dirty.add(k)
    if (next) {
      applying = true
      try {
        useStore.setState(next)
      } finally {
        applying = false
      }
    }
  }

  async function sync(full: boolean) {
    if (stopped) return
    if (busy) {
      again = true
      return
    }
    if (!navigator.onLine) return status('offline')
    busy = true
    clearTimeout(retryTimer)
    const blocked = useSync.getState().state === 'deleted' || useSync.getState().state === 'account-deleting'
    if (!blocked) status('syncing')
    try {
      if (full || !saved) {
        lastFull = Date.now()
        const r = await check()
        if (!r.ok) return status(r.why)
        if (!saved || saved.firstSyncedAt !== r.firstSyncedAt) {
          // first sync on this device for this account copy: merge everything
          saved = { userId: user!.id, firstSyncedAt: r.firstSyncedAt, lastPulled: null, dirty: [], seenAt: Date.now() }
          for (const k of allKeys(useStore.getState())) dirty.add(k)
          save()
        }
      }
      const pushed = await push()
      if (full) await pull()
      if (pushed || full) {
        const { error } = await supabase.from('app_states').update({ last_synced_at: new Date().toISOString() }).eq('app', APP)
        if (error) throw error
      }
      if (dirty.size) await push()
      failures = 0
      useSync.setState({ lastSyncedAt: Date.now() })
      status('synced')
    } catch (e) {
      const err = e as { code?: string; message?: string }
      failures++
      if (err.code === '42501' && failures <= 2) {
        // row-level security refused: the data was probably just deleted on the account page; check again
        retryTimer = setTimeout(() => void sync(true), 1000)
        return
      }
      status(!navigator.onLine || err instanceof TypeError || /fetch|network/i.test(err.message ?? '') ? 'offline' : 'error')
      retryTimer = setTimeout(() => sync(true), Math.min(10 * 60_000, 15_000 * 2 ** (failures - 1)))
    } finally {
      busy = false
      if (again && !stopped) {
        again = false
        void sync(false)
      }
    }
  }

  const schedulePush = () => {
    clearTimeout(pushTimer)
    pushTimer = setTimeout(() => void sync(false), PUSH_DELAY)
  }
  const unsubscribe = useStore.subscribe((next, prev) => {
    if (applying) return
    const keys = changedKeys(prev, next)
    if (!keys.length) return
    for (const k of keys) dirty.add(k)
    save()
    const st = useSync.getState().state
    if (st !== 'deleted' && st !== 'account-deleting') schedulePush()
  })
  const onFocus = () => {
    if (document.visibilityState === 'visible' && Date.now() - lastFull > MIN_FULL_GAP) void sync(true)
  }
  const onOnline = () => void sync(true)
  const onOffline = () => {
    const st = useSync.getState().state
    if (st !== 'deleted' && st !== 'account-deleting') status('offline')
  }
  const interval = setInterval(() => document.visibilityState === 'visible' && void sync(true), PULL_EVERY)
  window.addEventListener('focus', onFocus)
  document.addEventListener('visibilitychange', onFocus)
  window.addEventListener('online', onOnline)
  window.addEventListener('offline', onOffline)
  const { data: authSub } = supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || (event !== 'INITIAL_SESSION' && !session)) stop(true)
  })

  function stop(signedOut: boolean) {
    if (stopped) return
    if (!signedOut) save()
    stopped = true
    running = null
    clearTimeout(pushTimer)
    clearTimeout(retryTimer)
    clearInterval(interval)
    unsubscribe()
    authSub.subscription.unsubscribe()
    window.removeEventListener('focus', onFocus)
    document.removeEventListener('visibilitychange', onFocus)
    window.removeEventListener('online', onOnline)
    window.removeEventListener('offline', onOffline)
    if (signedOut) {
      // the next sign-in on this device starts with a full merge; local data stays as it is
      localStorage.removeItem(SAVED_KEY)
      useSync.setState({ state: 'off', email: undefined, signOut: undefined, lastSyncedAt: undefined })
    }
  }

  running = { stop: () => stop(false) }
  useSync.setState({
    email: user.email,
    signOut: async () => {
      stop(true)
      // scope 'local' ends the session on this device only, which signs out every praneeth-rdy app here
      await supabase.auth.signOut({ scope: 'local' })
    },
  })
  if (saved) save()
  await sync(true)
}
