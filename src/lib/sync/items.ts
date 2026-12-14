/*
 * Pure sync logic: how the local store maps to synced items, how local changes are stamped, and how
 * pulled rows merge in. No network, no Supabase: this file is part of the main bundle (the store uses
 * `stamp`) and is unit-tested on its own. The network side lives in ./engine.ts, loaded only when signed in.
 *
 * Items (sync_items rows, app 'remember'):
 *   stack:<stackId>   data = Stack                               last writer wins on updatedAt
 *   card:<cardId>     data = Card (text + review state)          last writer wins on updatedAt
 *   log:<YYYY-MM-DD>  data = { entries: LogEntry[], undone: id[] } one UTC day of reviews; entries are unioned,
 *                     minus undone reviews (by entry id `${t}|${cardId}`), so an undo sticks on every device
 * Settings (theme, haptics, session size) are per device and never sync.
 * Deletes are tombstones (deleted: true), kept locally in `tombstones` so they sync too, and pruned after
 * TOMBSTONE_DAYS like nxt's.
 */
import type { Card, LogEntry, Stack } from '../types'

export type Kind = 'stack' | 'card' | 'log'
export const LOG_KEEP = 50_000
export const TOMBSTONE_DAYS = 90
const TOMBSTONE_MS = TOMBSTONE_DAYS * 86_400_000

/** the part of the store that syncs */
export interface SyncData {
  stacks: Record<string, Stack>
  cards: Record<string, Card>
  log: LogEntry[]
  /** `${kind}:${id}` -> when it was deleted (ms) */
  tombstones: Record<string, number>
  /** UTC day -> when that day's reviews last changed (ms); a day missing here dates from its newest review */
  logStamps: Record<string, number>
  /** review entry id (`${t}|${cardId}`) -> when it was undone (ms): tombstones for single reviews */
  undone: Record<string, number>
}

export interface SyncItem {
  kind: Kind
  id: string
  data: unknown
  deleted: boolean
  updated_at: number
}

/** a pulled sync_items row */
export interface RemoteRow {
  kind: string
  id: string
  data: unknown
  deleted: boolean
  updated_at: number | string
}

export const itemKey = (kind: Kind, id: string) => `${kind}:${id}`
export function splitKey(k: string): [Kind, string] {
  const i = k.indexOf(':')
  return [k.slice(0, i) as Kind, k.slice(i + 1)]
}
export const logDay = (t: number) => new Date(t).toISOString().slice(0, 10)
/** a review's stable id: when it happened and which card */
export const logEntryId = (e: Pick<LogEntry, 't' | 'c'>) => `${e.t}|${e.c}`
const idDay = (id: string) => logDay(Number(id.slice(0, id.indexOf('|'))))
const cardStamp = (c: Card) => c.updatedAt ?? c.createdAt ?? 0

function groupLog(log: LogEntry[]): Map<string, LogEntry[]> {
  const m = new Map<string, LogEntry[]>()
  for (const e of log) {
    const d = logDay(e.t)
    const list = m.get(d)
    if (list) list.push(e)
    else m.set(d, [e])
  }
  return m
}

function groupUndone(undone: Record<string, number>): Map<string, string[]> {
  const m = new Map<string, string[]>()
  for (const id in undone) {
    const d = idDay(id)
    const list = m.get(d)
    if (list) list.push(id)
    else m.set(d, [id])
  }
  return m
}

/** cheap per-day fingerprint, to see which days a log change touched, plus each day's newest review */
function daySigs(log: LogEntry[], undone: Record<string, number>): { sigs: Map<string, string>; newest: Map<string, number> } {
  const acc = new Map<string, [number, number, number]>()
  const newest = new Map<string, number>()
  const add = (d: string, i: 0 | 1, h: number) => {
    const a = acc.get(d) ?? [0, 0, 0]
    a[i]++
    a[2] = (a[2] + h) % 2_147_483_647
    acc.set(d, a)
  }
  for (const e of log) {
    const d = logDay(e.t)
    add(d, 0, (e.t % 1_000_003) + e.c.length)
    newest.set(d, Math.max(newest.get(d) ?? 0, e.t))
  }
  for (const id in undone) add(idDay(id), 1, id.length * 7919)
  return { sigs: new Map([...acc].map(([d, [n, u, h]]) => [d, `${n}:${u}:${h}`])), newest }
}

const maxT = (entries: LogEntry[]) => entries.reduce((m, e) => Math.max(m, e.t), 0)

/**
 * Stamps a local change: every stack or card whose object changed gets a fresh updatedAt (always newer
 * than its previous copy and any tombstone), removed ones get a tombstone, and changed log days get new
 * stamps. Deletion records older than TOMBSTONE_DAYS are pruned. Returns the fields to write on top of
 * `next`, or null when nothing changed.
 */
export function stamp(prev: SyncData, next: SyncData, now: number): Partial<SyncData> | null {
  let tombstones: Record<string, number> | null = null
  const tomb = () => (tombstones ??= { ...next.tombstones })
  const out: Partial<SyncData> = {}

  const stampColl = <T extends Stack | Card>(kind: 'stack' | 'card', p: Record<string, T>, n: Record<string, T>): Record<string, T> | null => {
    if (p === n) return null
    let res: Record<string, T> | null = null
    for (const id in n) {
      const item = n[id]
      const before = p[id]
      if (item === before) continue
      const k = itemKey(kind, id)
      const floor = Math.max(before ? (before.updatedAt ?? 0) : 0, next.tombstones[k] ?? 0)
      const u = Math.max(now, floor + 1)
      if (item.updatedAt !== u) (res ??= { ...n })[id] = { ...item, updatedAt: u }
      if (k in next.tombstones) delete tomb()[k]
    }
    for (const id in p) {
      if (id in n) continue
      tomb()[itemKey(kind, id)] = Math.max(now, (p[id].updatedAt ?? 0) + 1)
    }
    return res
  }
  const stacks = stampColl('stack', prev.stacks, next.stacks)
  if (stacks) out.stacks = stacks
  const cards = stampColl('card', prev.cards, next.cards)
  if (cards) out.cards = cards

  const cutoff = now - TOMBSTONE_MS
  if (prev.log !== next.log || prev.undone !== next.undone) {
    const { sigs: a, newest } = daySigs(prev.log, prev.undone)
    const { sigs: b } = daySigs(next.log, next.undone)
    let stamps: Record<string, number> | null = null
    for (const d of new Set([...a.keys(), ...b.keys()])) {
      if (a.get(d) === b.get(d)) continue
      stamps ??= { ...next.logStamps }
      // strictly newer than the day's previous stamp (a day without one dates from its newest review),
      // even within the same millisecond or with a clock that went back: equal stamps never sync
      stamps[d] = Math.max(now, (next.logStamps[d] ?? newest.get(d) ?? 0) + 1)
    }
    // a deleted review day is a tombstone too: prune it with the rest
    for (const d in stamps ?? next.logStamps) {
      if (b.has(d) || (stamps ?? next.logStamps)[d] >= cutoff) continue
      stamps ??= { ...next.logStamps }
      delete stamps[d]
    }
    if (stamps) out.logStamps = stamps
  }

  for (const k in tombstones ?? next.tombstones) if ((tombstones ?? next.tombstones)[k] < cutoff) delete tomb()[k]
  let undone: Record<string, number> | null = null
  for (const id in next.undone) if (next.undone[id] < cutoff) delete (undone ??= { ...next.undone })[id]
  if (undone) out.undone = undone
  if (tombstones) out.tombstones = tombstones
  return Object.keys(out).length ? out : null
}

/** the keys whose synced form differs between two store states (references for objects, values for stamps) */
export function changedKeys(prev: SyncData, next: SyncData): string[] {
  const out: string[] = []
  const coll = (kind: 'stack' | 'card', p: Record<string, unknown>, n: Record<string, unknown>) => {
    if (p === n) return
    for (const id in n) if (n[id] !== p[id]) out.push(itemKey(kind, id))
    for (const id in p) if (!(id in n)) out.push(itemKey(kind, id))
  }
  coll('stack', prev.stacks, next.stacks)
  coll('card', prev.cards, next.cards)
  if (prev.tombstones !== next.tombstones) for (const k in next.tombstones) if (next.tombstones[k] !== prev.tombstones[k]) out.push(k)
  if (prev.logStamps !== next.logStamps) for (const d in next.logStamps) if (next.logStamps[d] !== prev.logStamps[d]) out.push(itemKey('log', d))
  return [...new Set(out)]
}

/** every key the local store has something to say about (items and tombstones) */
export function allKeys(s: SyncData): string[] {
  const keys = new Set<string>()
  for (const id in s.stacks) keys.add(itemKey('stack', id))
  for (const id in s.cards) keys.add(itemKey('card', id))
  for (const k in s.tombstones) keys.add(k)
  for (const e of s.log) keys.add(itemKey('log', logDay(e.t)))
  for (const id in s.undone) keys.add(itemKey('log', idDay(id)))
  for (const d in s.logStamps) keys.add(itemKey('log', d))
  return [...keys]
}

/** keys whose local copy changed after `t` (catches edits made while sync wasn't running) */
export function keysChangedSince(s: SyncData, t: number): string[] {
  const log = groupLog(s.log)
  const undone = groupUndone(s.undone)
  return allKeys(s).filter((k) => (toItem(s, k, log, undone)?.updated_at ?? 0) > t)
}

/** clock slack when comparing local stamps with the watermark */
export const WATERMARK_SLACK = 1000

/**
 * What to push when the engine starts: the persisted queue plus every key whose local copy changed
 * after the watermark (edits made while the engine wasn't loaded: offline, signed out of other apps,
 * a failed load). Local stamps are never older than the edit time, so such edits are always newer.
 * Returns null when there is no usable watermark: then the caller does a full merge (push everything).
 */
export function pendingAtStart(s: SyncData, queue: readonly string[] | undefined, watermark: number | undefined): string[] | null {
  if (typeof watermark !== 'number' || !Number.isFinite(watermark) || !Array.isArray(queue)) return null
  return [...new Set([...queue, ...keysChangedSince(s, watermark - WATERMARK_SLACK)])]
}

/** the synced form of one local key, or null when there is nothing to send */
export function toItem(s: SyncData, k: string, log?: Map<string, LogEntry[]>, undoneByDay?: Map<string, string[]>): SyncItem | null {
  const [kind, id] = splitKey(k)
  switch (kind) {
    case 'stack':
    case 'card': {
      const item = kind === 'stack' ? s.stacks[id] : s.cards[id]
      if (item) return { kind, id, data: item, deleted: false, updated_at: kind === 'card' ? cardStamp(item as Card) : item.updatedAt }
      if (k in s.tombstones) return { kind, id, data: null, deleted: true, updated_at: s.tombstones[k] }
      return null
    }
    case 'log': {
      const entries = (log ?? groupLog(s.log)).get(id) ?? []
      const undone = (undoneByDay ?? groupUndone(s.undone)).get(id) ?? []
      const stamped = s.logStamps[id]
      if (entries.length || undone.length) return { kind, id, data: { entries, undone }, deleted: false, updated_at: stamped ?? maxT(entries) }
      if (stamped) return { kind, id, data: null, deleted: true, updated_at: stamped }
      return null
    }
    default:
      return null
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const validStack = (v: unknown): v is Stack => isObj(v) && typeof v.name === 'string'
const validCard = (v: unknown): v is Card => isObj(v) && typeof v.stackId === 'string' && typeof v.question === 'string' && typeof v.answer === 'string'
const validEntry = (v: unknown): v is LogEntry => isObj(v) && typeof v.t === 'number' && typeof v.c === 'string'

export interface ApplyResult {
  /** fields to write to the store, or null when nothing changed */
  next: Partial<SyncData> | null
  /** keys where the remote copy won: no longer need pushing */
  resolved: string[]
  /** keys the merge changed locally that the server should get (unioned log days, orphaned cards) */
  repush: string[]
}

/**
 * Merges pulled rows into the local store. Stacks and cards: the newer updated_at wins (equal keeps
 * local). Log days: entries from both sides are unioned and undone reviews from both sides are dropped,
 * unless one side deleted the whole day more recently. Cards whose stack was deleted are deleted too.
 * Unknown kinds (including the retired `settings`) are ignored.
 */
export function applyRemote(s: SyncData, rows: RemoteRow[], now: number): ApplyResult {
  const stacks = { ...s.stacks }
  const cards = { ...s.cards }
  const tombstones = { ...s.tombstones }
  const logStamps = { ...s.logStamps }
  const undone = { ...s.undone }
  let byDay: Map<string, LogEntry[]> | null = null
  let undoneByDay: Map<string, string[]> | null = null
  let changed = false
  let logChanged = false
  const resolved = new Set<string>()
  const repush = new Set<string>()

  for (const row of rows) {
    const ru = Number(row.updated_at)
    if (!Number.isFinite(ru)) continue
    const kind = row.kind as Kind
    const k = itemKey(kind, row.id)
    if (kind === 'stack' || kind === 'card') {
      const coll: Record<string, Stack | Card> = kind === 'stack' ? stacks : cards
      const local = coll[row.id]
      const lu = local ? (kind === 'card' ? cardStamp(local as Card) : local.updatedAt) : (tombstones[k] ?? -1)
      if (ru <= lu) continue
      if (row.deleted) {
        // kept even if we never had the item, so a stale copy can't bring it back here
        delete coll[row.id]
        tombstones[k] = ru
      } else {
        if (!(kind === 'stack' ? validStack(row.data) : validCard(row.data))) continue
        coll[row.id] = { ...(row.data as Stack | Card), id: row.id, updatedAt: ru }
        delete tombstones[k]
      }
      changed = true
      resolved.add(k)
    } else if (kind === 'log') {
      byDay ??= groupLog(s.log)
      undoneByDay ??= groupUndone(s.undone)
      const day = row.id
      const local = byDay.get(day) ?? []
      const localUndone = undoneByDay.get(day) ?? []
      const ls = logStamps[day] ?? (local.length ? maxT(local) : -1)
      if (row.deleted) {
        if (ru > ls) {
          if (local.length) logChanged = true
          byDay.delete(day)
          for (const id of localUndone) delete undone[id]
          undoneByDay.delete(day)
          logStamps[day] = ru
          changed = true
          resolved.add(k)
        }
        continue
      }
      const data = isObj(row.data) ? row.data : {}
      const remote = (Array.isArray(data.entries) ? (data.entries as unknown[]) : []).filter(validEntry).map((e) => ({ t: e.t, c: e.c, s: String(e.s ?? ''), k: e.k }))
      const remoteUndone = (Array.isArray(data.undone) ? (data.undone as unknown[]) : []).filter((x): x is string => typeof x === 'string' && x.includes('|'))
      const allUndone = new Set([...localUndone, ...remoteUndone])
      if (!local.length && !localUndone.length) {
        // nothing here for that day (or we deleted it more recently, which wins)
        if (ru > ls) {
          byDay.set(day, remote.filter((e) => !allUndone.has(logEntryId(e))))
          for (const id of remoteUndone) undone[id] = now
          undoneByDay.set(day, remoteUndone)
          logStamps[day] = ru
          logChanged = changed = true
          resolved.add(k)
        }
        continue
      }
      const union = new Map<string, LogEntry>()
      for (const e of [...local, ...remote]) if (!allUndone.has(logEntryId(e)) && !union.has(logEntryId(e))) union.set(logEntryId(e), e)
      const localIds = new Set(local.map(logEntryId))
      if (union.size !== localIds.size || [...union.keys()].some((id) => !localIds.has(id))) {
        byDay.set(day, [...union.values()])
        logChanged = changed = true
      }
      const newlyUndone = remoteUndone.filter((id) => !localUndone.includes(id))
      if (newlyUndone.length) {
        for (const id of newlyUndone) undone[id] = now
        undoneByDay.set(day, [...localUndone, ...newlyUndone])
        changed = true
      }
      const remoteIds = new Set(remote.map(logEntryId))
      const remoteUndoneSet = new Set(remoteUndone)
      const serverBehind =
        [...union.keys()].some((id) => !remoteIds.has(id)) || localUndone.some((id) => !remoteUndoneSet.has(id)) || [...remoteIds].some((id) => allUndone.has(id))
      if (serverBehind) {
        // we hold reviews or undos the server lacks: send the merged day back, stamped newer than both copies
        logStamps[day] = Math.max(now, ls + 1, ru + 1)
        repush.add(k)
        changed = true
      } else if (ru !== logStamps[day]) {
        logStamps[day] = Math.max(ls, ru)
        changed = true
        resolved.add(k)
      }
    }
  }

  // a card whose stack is gone for good goes too (it was added on one device while the stack was deleted on another)
  for (const id in cards) {
    const c = cards[id]
    if (!stacks[c.stackId] && itemKey('stack', c.stackId) in tombstones) {
      delete cards[id]
      tombstones[itemKey('card', id)] = Math.max(now, cardStamp(c) + 1)
      repush.add(itemKey('card', id))
      resolved.delete(itemKey('card', id))
      changed = true
    }
  }

  if (!changed) return { next: null, resolved: [], repush: [] }
  const next: Partial<SyncData> = { stacks, cards, tombstones, logStamps, undone }
  if (logChanged && byDay) next.log = [...byDay.values()].flat().sort((a, b) => a.t - b.t).slice(-LOG_KEEP)
  return { next, resolved: [...resolved], repush: [...repush] }
}
