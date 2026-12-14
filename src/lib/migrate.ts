import type { Card, Settings } from './types'

export const STORE_VERSION = 2
export const DEFAULT_SETTINGS: Settings = { theme: 'system', haptics: true, sessionSize: 10 }

/**
 * Upgrades the persisted `remember:v1` store. Nothing is dropped.
 * v1 -> v2 (sync): cards get `updatedAt` (their newest known change: created or last reviewed), and the
 * store gains `tombstones`, `logStamps` and `settingsUpdatedAt`. Settings someone changed get stamp 1, so
 * they still sync but lose to any real change made on another device; untouched defaults get 0 (never sent).
 */
export function migrateState(persisted: unknown, version: number): Record<string, unknown> {
  const s = { ...((persisted ?? {}) as Record<string, unknown>) }
  if (version < 2) {
    const cards = (s.cards ?? {}) as Record<string, Partial<Card>>
    s.cards = Object.fromEntries(
      Object.entries(cards).map(([id, c]) => {
        const reviewed = Array.isArray(c.recent) ? c.recent.reduce((m, r) => Math.max(m, Number(r?.at) || 0), 0) : 0
        return [id, { ...c, updatedAt: Number(c.updatedAt) || Math.max(Number(c.createdAt) || 0, reviewed) }]
      }),
    )
    s.tombstones = (s.tombstones as Record<string, number>) ?? {}
    s.logStamps = (s.logStamps as Record<string, number>) ?? {}
    const settings = { ...DEFAULT_SETTINGS, ...((s.settings ?? {}) as Partial<Settings>) }
    s.settingsUpdatedAt = Number(s.settingsUpdatedAt) || (JSON.stringify(settings) !== JSON.stringify(DEFAULT_SETTINGS) ? 1 : 0)
  }
  return s
}
