import type { Card } from './types'

export const STORE_VERSION = 3

/**
 * Upgrades the persisted `remember:v1` store. Nothing a person made is dropped.
 * v1 -> v2 (sync): cards get `updatedAt` (their newest known change: created or last reviewed), and the
 *   store gains `tombstones` and `logStamps`.
 * v2 -> v3: undone reviews are kept as `undone` (review id -> when), and `settingsUpdatedAt` goes away
 *   because settings no longer sync (they stay on each device).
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
  }
  if (version < 3) {
    s.undone = (s.undone as Record<string, number>) ?? {}
    delete s.settingsUpdatedAt
  }
  return s
}
