import { beforeEach, describe, expect, it } from 'vitest'
import { allKeys, applyRemote, changedKeys, keysChangedSince, logDay, stamp, toItem, type SyncData } from '../src/lib/sync/items'
import { migrateState } from '../src/lib/migrate'
import { useStore } from '../src/lib/store'
import type { Card, LogEntry, Stack } from '../src/lib/types'

const T = Date.UTC(2026, 11, 14, 12)
const stack = (id: string, updatedAt = 1): Stack => ({ id, name: id.toUpperCase(), createdAt: 1, updatedAt })
const card = (id: string, stackId: string, updatedAt = 1, question = 'q'): Card => ({
  id, stackId, question, answer: 'a', createdAt: 1, updatedAt, due: 0, intervalDays: 0, retired: false, recent: [], reviews: 0, lapses: 0,
})
const data = (patch: Partial<SyncData> = {}): SyncData => ({
  stacks: {}, cards: {}, log: [], settings: { theme: 'system', haptics: true, sessionSize: 10 }, tombstones: {}, logStamps: {}, settingsUpdatedAt: 0, ...patch,
})
const entry = (t: number, c = 'c1'): LogEntry => ({ t, c, s: 's1', k: 'nailed' })

describe('stamp (local changes)', () => {
  it('stamps changed and new items, newer than their previous copy', () => {
    const prev = data({ stacks: { s1: stack('s1', T + 5000) }, cards: { c1: card('c1', 's1', 10) } })
    const next = { ...prev, stacks: { s1: { ...prev.stacks.s1, name: 'X' } }, cards: { ...prev.cards, c2: card('c2', 's1', 0) } }
    const fix = stamp(prev, next, T)!
    expect(fix.stacks!.s1.updatedAt).toBe(T + 5001) // never goes backwards, even if the old stamp is ahead of our clock
    expect(fix.cards!.c2.updatedAt).toBe(T)
    expect(fix.cards!.c1).toBe(prev.cards.c1) // untouched objects keep their identity
  })
  it('turns hard deletes into tombstones, and a re-add clears its tombstone', () => {
    const prev = data({ stacks: { s1: stack('s1') }, cards: { c1: card('c1', 's1') } })
    const del = stamp(prev, { ...prev, cards: {} }, T)!
    expect(del.tombstones).toEqual({ 'card:c1': T })
    const after = { ...prev, cards: {}, tombstones: del.tombstones! }
    const back = stamp(after, { ...after, cards: { c1: prev.cards.c1 } }, T + 1)!
    expect(back.tombstones).toEqual({})
    expect(back.cards!.c1.updatedAt).toBe(T + 1)
  })
  it('stamps the log days and settings that changed', () => {
    const prev = data({ log: [entry(T - 86_400_000)] })
    const fix = stamp(prev, { ...prev, log: [...prev.log, entry(T)], settings: { ...prev.settings, theme: 'dark' } }, T)!
    expect(fix.logStamps).toEqual({ [logDay(T)]: T })
    expect(fix.settingsUpdatedAt).toBe(T)
    expect(stamp(prev, { ...prev }, T)).toBeNull()
  })
})

describe('items', () => {
  it('maps the store to items, including tombstones and deleted log days', () => {
    const s = data({ stacks: { s1: stack('s1', 7) }, tombstones: { 'card:gone': 9 }, log: [entry(T)], logStamps: { '2026-01-01': 5 } })
    expect(allKeys(s).sort()).toEqual(['card:gone', 'log:2026-01-01', `log:${logDay(T)}`, 'stack:s1'])
    expect(toItem(s, 'stack:s1')).toEqual({ kind: 'stack', id: 's1', data: s.stacks.s1, deleted: false, updated_at: 7 })
    expect(toItem(s, 'card:gone')).toEqual({ kind: 'card', id: 'gone', data: null, deleted: true, updated_at: 9 })
    expect(toItem(s, `log:${logDay(T)}`)).toMatchObject({ deleted: false, updated_at: T, data: { entries: [entry(T)] } })
    expect(toItem(s, 'log:2026-01-01')).toMatchObject({ deleted: true, updated_at: 5 })
    expect(toItem(s, 'settings:settings')).toBeNull() // untouched defaults are never sent
    expect(keysChangedSince(s, 8)).toEqual(expect.arrayContaining(['card:gone', `log:${logDay(T)}`]))
    expect(keysChangedSince(s, 8)).not.toContain('stack:s1')
  })
  it('lists changed keys between two states', () => {
    const prev = data({ stacks: { s1: stack('s1') }, cards: { c1: card('c1', 's1') } })
    const next = { ...prev, cards: {}, tombstones: { 'card:c1': 3 }, settingsUpdatedAt: 4 }
    expect(changedKeys(prev, next).sort()).toEqual(['card:c1', 'settings:settings'])
  })
})

describe('applyRemote (pull)', () => {
  const local = data({ stacks: { s1: stack('s1', 100) }, cards: { c1: card('c1', 's1', 100, 'local') } })
  it('applies a newer row and ignores an older or equal one', () => {
    const newer = applyRemote(local, [{ kind: 'card', id: 'c1', data: card('c1', 's1', 0, 'remote'), deleted: false, updated_at: 200 }], T)
    expect(newer.next!.cards!.c1).toMatchObject({ question: 'remote', updatedAt: 200 })
    expect(newer.resolved).toEqual(['card:c1'])
    for (const u of [50, 100]) expect(applyRemote(local, [{ kind: 'card', id: 'c1', data: card('c1', 's1', 0, 'remote'), deleted: false, updated_at: u }], T).next).toBeNull()
  })
  it('applies remote tombstones and keeps them so stale copies cannot return', () => {
    const r = applyRemote(local, [{ kind: 'card', id: 'c1', data: null, deleted: true, updated_at: '150' }], T)
    expect(r.next!.cards).toEqual({})
    expect(r.next!.tombstones).toEqual({ 'card:c1': 150 })
    const stale = applyRemote({ ...local, ...r.next } as SyncData, [{ kind: 'card', id: 'c1', data: card('c1', 's1'), deleted: false, updated_at: 120 }], T)
    expect(stale.next).toBeNull()
  })
  it('adds new items, skips malformed rows and unknown kinds', () => {
    const r = applyRemote(local, [
      { kind: 'stack', id: 's2', data: stack('s2'), deleted: false, updated_at: 5 },
      { kind: 'card', id: 'bad', data: { nope: true }, deleted: false, updated_at: 5 },
      { kind: 'future_kind', id: 'x', data: {}, deleted: false, updated_at: 5 },
    ], T)
    expect(Object.keys(r.next!.stacks!)).toEqual(['s1', 's2'])
    expect(r.next!.cards!.bad).toBeUndefined()
  })
  it('deletes local cards whose stack was deleted remotely, and queues those tombstones', () => {
    const r = applyRemote(local, [{ kind: 'stack', id: 's1', data: null, deleted: true, updated_at: 300 }], T)
    expect(r.next!.stacks).toEqual({})
    expect(r.next!.cards).toEqual({})
    expect(r.repush).toEqual(['card:c1'])
  })
  it('unions review days from both devices and sends back what the server lacks', () => {
    const day = logDay(T)
    const mine = data({ log: [entry(T, 'a')], logStamps: { [day]: T + 10 } })
    const r = applyRemote(mine, [{ kind: 'log', id: day, data: { entries: [entry(T + 1, 'b')] }, deleted: false, updated_at: T + 20 }], T + 30)
    expect(r.next!.log!.map((e) => e.c)).toEqual(['a', 'b'])
    expect(r.repush).toEqual([`log:${day}`])
    expect(r.next!.logStamps![day]).toBeGreaterThan(T + 20)
    // the server already has everything: nothing to send back
    const same = applyRemote({ ...mine, ...r.next } as SyncData, [{ kind: 'log', id: day, data: { entries: [entry(T, 'a'), entry(T + 1, 'b')] }, deleted: false, updated_at: T + 40 }], T + 50)
    expect(same.repush).toEqual([])
  })
  it('a newer deleted review day clears it; an older one does not', () => {
    const day = logDay(T)
    const mine = data({ log: [entry(T)] })
    expect(applyRemote(mine, [{ kind: 'log', id: day, data: null, deleted: true, updated_at: T + 1 }], T).next!.log).toEqual([])
    expect(applyRemote(mine, [{ kind: 'log', id: day, data: null, deleted: true, updated_at: T - 1 }], T).next).toBeNull()
  })
  it('settings: last writer wins, defaults never win', () => {
    const r = applyRemote(data({ settingsUpdatedAt: 10 }), [{ kind: 'settings', id: 'settings', data: { theme: 'dark' }, deleted: false, updated_at: 11 }], T)
    expect(r.next!.settings!.theme).toBe('dark')
    expect(applyRemote(data({ settingsUpdatedAt: 10 }), [{ kind: 'settings', id: 'settings', data: { theme: 'dark' }, deleted: false, updated_at: 9 }], T).next).toBeNull()
  })
  it('two devices converge whatever order they pull in', () => {
    const a = data({ stacks: { s1: stack('s1', 10) }, cards: { c1: card('c1', 's1', 30, 'A') } })
    const b = data({ stacks: { s1: stack('s1', 20) }, cards: { c1: card('c1', 's1', 25, 'B') } })
    const rows = (s: SyncData) => allKeys(s).map((k) => toItem(s, k)!)
    const a2 = { ...a, ...applyRemote(a, rows(b), T).next } as SyncData
    const b2 = { ...b, ...applyRemote(b, rows(a), T).next } as SyncData
    expect(a2.cards).toEqual(b2.cards)
    expect(a2.stacks).toEqual(b2.stacks)
    expect(a2.cards.c1.question).toBe('A')
    expect(a2.stacks.s1.updatedAt).toBe(20)
  })
})

describe('store migration v1 -> v2', () => {
  it('keeps everything and adds sync fields', () => {
    const v1 = {
      stacks: { s1: stack('s1', 5) },
      cards: { c1: { ...card('c1', 's1'), updatedAt: undefined, createdAt: 3, recent: [{ at: 9, choice: 'nailed' }] }, c2: { ...card('c2', 's1'), updatedAt: undefined, createdAt: 4 } },
      log: [entry(T)],
      settings: { theme: 'dark', haptics: true, sessionSize: 10 },
    }
    const v2 = migrateState(v1, 1) as unknown as SyncData
    expect(v2.stacks).toEqual(v1.stacks)
    expect(v2.log).toEqual(v1.log)
    expect(v2.cards.c1.updatedAt).toBe(9)
    expect(v2.cards.c2.updatedAt).toBe(4)
    expect(v2.cards.c1.question).toBe('q')
    expect(v2.tombstones).toEqual({})
    expect(v2.logStamps).toEqual({})
    expect(v2.settingsUpdatedAt).toBe(1) // changed settings still sync, but lose to any real edit elsewhere
    expect((migrateState({ ...v1, settings: { theme: 'system', haptics: true, sessionSize: 10 } }, 1) as unknown as SyncData).settingsUpdatedAt).toBe(0)
  })
  it('loads a v1 store from localStorage without losing data', async () => {
    localStorage.setItem('remember:v1', JSON.stringify({ state: { stacks: { s1: stack('s1') }, cards: { c1: { ...card('c1', 's1'), updatedAt: undefined } }, log: [], settings: { theme: 'system', haptics: false, sessionSize: 10 } }, version: 1 }))
    await useStore.persist.rehydrate()
    const s = useStore.getState()
    expect(s.cards.c1.question).toBe('q')
    expect(s.cards.c1.updatedAt).toBe(1)
    expect(s.settings.haptics).toBe(false)
    expect(s.tombstones).toEqual({})
    expect(JSON.parse(localStorage.getItem('remember:v1')!).version).toBe(2)
  })
})

describe('store stamping', () => {
  beforeEach(() => useStore.setState({ stacks: {}, cards: {}, log: [], tombstones: {}, logStamps: {}, settingsUpdatedAt: 0 }))
  it('deleting a stack leaves tombstones for it and its cards', () => {
    const { createStack, addCard, deleteStack } = useStore.getState()
    const id = createStack('S')
    const c = addCard(id, 'q', 'a')!
    deleteStack(id)
    expect(Object.keys(useStore.getState().tombstones).sort()).toEqual([`card:${c}`, `stack:${id}`].sort())
  })
  it('a review bumps the card, and erase everything tombstones it all', () => {
    const { createStack, addCard, review, eraseEverything } = useStore.getState()
    const id = createStack('S')
    const c = addCard(id, 'q', 'a')!
    const before = useStore.getState().cards[c].updatedAt
    review(c, 'nailed')
    const s = useStore.getState()
    expect(s.cards[c].updatedAt).toBeGreaterThan(before)
    expect(Object.keys(s.logStamps)).toHaveLength(1)
    eraseEverything()
    const e = useStore.getState()
    expect(toItem(e, `log:${Object.keys(s.logStamps)[0]}`)!.deleted).toBe(true)
    expect(e.tombstones[`card:${c}`]).toBeGreaterThan(0)
  })
})
