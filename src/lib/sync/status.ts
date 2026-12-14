/*
 * The always-loaded half of sync: config, the sign-in cookie check and the status the UI shows.
 * It makes no network request. Only when the shared sign-in cookie is present does it load ./engine
 * (and with it Supabase) as a separate chunk, so signed-out visitors never contact Supabase.
 */
import { create } from 'zustand'

export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? ''
export const SUPABASE_KEY: string = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? ''
/** false when the build has no Supabase config: the sync UI is hidden and nothing ever loads */
export const SYNC_CONFIGURED = Boolean(SUPABASE_URL && SUPABASE_KEY)

export const AUTH_SITE = 'https://auth.praneeth-rdy.com'
export const ACCOUNT_URL = `${AUTH_SITE}/account`
export const ACCOUNT_PRIVACY_URL = `${AUTH_SITE}/privacy`
export const signInUrl = (href = location.href) => `${AUTH_SITE}/?return=${encodeURIComponent(href)}`

/** Supabase's session cookie for this project: sb-<project ref>-auth-token, possibly chunked (.0, .1, ...) */
export function authCookieName(url = SUPABASE_URL): string {
  let ref = 'hmvxrfhmjyzmqrkxyphv'
  try {
    ref = new URL(url).hostname.split('.')[0] || ref
  } catch {
    // keep the default project ref
  }
  return `sb-${ref}-auth-token`
}

export function hasAuthCookie(cookie: string = typeof document === 'undefined' ? '' : document.cookie, url = SUPABASE_URL): boolean {
  const name = authCookieName(url)
  return cookie.split(';').some((part) => {
    const [k, ...v] = part.trim().split('=')
    return (k === name || k === `${name}.0`) && v.join('=') !== ''
  })
}

export type SyncState =
  | 'off' // signed out (or sync not configured)
  | 'starting' // signed-in cookie found, loading
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'error' // will retry
  | 'deleted' // remember data was deleted on the account page
  | 'account-deleting' // the account is scheduled for deletion

export interface SyncStatus {
  state: SyncState
  email?: string
  lastSyncedAt?: number
  signOut?: () => Promise<void>
}

export const useSync = create<SyncStatus>(() => ({ state: 'off' }))

/** true while this device copies changes to the account (deletions included) */
export const syncActive = (s: SyncState) => s === 'syncing' || s === 'synced' || s === 'offline' || s === 'error'

/** what loads the engine; replaceable in tests */
export const loader = { load: () => import('./engine') }

/*
 * Starts sync if this browser holds a sign-in cookie; otherwise does nothing (no request, no import).
 * Offline, the engine chunk can't be fetched (it isn't precached), so we wait: this runs again on
 * `online`, on focus and when the tab becomes visible. A failed load is never kept: each try imports
 * afresh, and once the engine is running, its own listeners take over (start() is then a no-op).
 */
let loading = false
export function startSyncIfSignedIn() {
  const { state } = useSync.getState()
  if (!SYNC_CONFIGURED || loading || !hasAuthCookie()) return
  if (state !== 'off' && state !== 'error' && state !== 'offline') return
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    // signed in, but nothing to do until we're back online; local edits are picked up then
    useSync.setState({ state: 'offline' })
    return
  }
  if (state === 'off') useSync.setState({ state: 'starting' })
  loading = true
  loader
    .load()
    .then((m) => m.start()) // a no-op when it is already running
    .catch(() => useSync.setState({ state: typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'error' }))
    .finally(() => (loading = false))
}

/** check now, and again whenever the tab comes back or the network returns (the person may also have signed in on the auth site meanwhile) */
export function initSync() {
  if (!SYNC_CONFIGURED || typeof window === 'undefined') return
  startSyncIfSignedIn()
  window.addEventListener('focus', startSyncIfSignedIn)
  window.addEventListener('online', startSyncIfSignedIn)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && startSyncIfSignedIn())
}
