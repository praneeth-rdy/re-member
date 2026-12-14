import { beforeEach, describe, expect, it } from 'vitest'
import { allKeys, applyRemote, changedKeys, keysChangedSince, logDay, logEntryId, stamp, toItem, type SyncData } from '../src/lib/sync/items'
import { migrateState } from '../src/lib/migrate'
import { useStore } from '../src/lib/store'
import type { Card, LogEntry, Stack } from '../src/lib/types'

const T = Date.UTC(2026, 11, 14, 12)
const stack = (id: string, updatedAt = 1): Stack => ({ id, name: id.toUpperCase(), createdAt: 1, updatedAt })
const card = (id: string, stackId: string, updatedAt = 1, question = 'q'): Card => ({
  id, stackId, question, answer: 'a', createdAt: 1, updatedAt, due: 0, intervalDays: 0, retired: false, recent: [], reviews: 0, lapses: 0,
})
const data = (patch: Partial<SyncData> = {}): SyncData => ({
  stacks: {}, cards: {}, log: [], tombstones: {}, logStamps: {}, undone: {}, ...patch,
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
  it('every new stamp is strictly newer than the previous one, even in the same millisecond', () => {
    const day = logDay(T)
    // edit, then delete, then re-add, all at the same instant T
    const s0 = data({ stacks: { s1: stack('s1', T) }, cards: { c1: card('c1', 's1', T) } })
    const edited = { ...s0, cards: { c1: { ...s0.cards.c1, question: 'x' } } }
    const s1 = { ...edited, ...stamp(s0, edited, T) } as SyncData
    expect(s1.cards.c1.updatedAt).toBe(T + 1)
    const s2 = { ...s1, cards: {}, ...stamp(s1, { ...s1, cards: {} }, T) } as SyncData
    expect(s2.tombstones['card:c1']).toBe(T + 2)
    const back = { ...s2, cards: { c1: s1.cards.c1 } }
    expect(stamp(s2, back, T)!.cards!.c1.updatedAt).toBe(T + 3)
    const deletedStack = stamp(s0, { ...s0, stacks: {} }, T)!
    expect(deletedStack.tombstones!['stack:s1']).toBe(T + 1)
    // review day: an undo in the same millisecond as the review
    const r0 = data({ log: [entry(T)], logStamps: { [day]: T } })
    const undo = { ...r0, log: [], undone: { [`${T}|c1`]: T } }
    expect(stamp(r0, undo, T)!.logStamps![day]).toBe(T + 1)
    // a day from before stamps existed dates from its newest review; a clock behind it still moves forward
    const old = data({ log: [entry(T + 500)] })
    expect(stamp(old, { ...old, log: [...old.log, entry(T + 10, 'c2')] }, T)!.logStamps![day]).toBe(T + 501)
  })
  it('stamps the log days that changed', () => {
    const prev = data({ log: [entry(T - 86_400_000)] })
    const fix = stamp(prev, { ...prev, log: [...prev.log, entry(T)] }, T)!
    expect(fix.logStamps).toEqual({ [logDay(T)]: T })
    expect(stamp(prev, { ...prev }, T)).toBeNull()
  })
  it('prunes deletion records older than 90 days, and keeps newer ones', () => {
    const DAY = 86_400_000
    const prev = data({
      stacks: { s1: stack('s1') },
      tombstones: { 'card:old': T - 91 * DAY, 'card:recent': T - 89 * DAY },
      undone: { [`${T - 95 * DAY}|c1`]: T - 95 * DAY, [`${T - DAY}|c2`]: T - DAY },
      log: [entry(T - 100 * DAY)],
      logStamps: { '2026-01-01': T - 200 * DAY, [logDay(T - 100 * DAY)]: T - 100 * DAY },
    })
    // any local change prunes what is due
    const fix = stamp(prev, { ...prev, log: [...prev.log, entry(T)] }, T)!
    expect(fix.tombstones).toEqual({ 'card:recent': T - 89 * DAY })
    expect(Object.keys(fix.undone!)).toEqual([`${T - DAY}|c2`])
    expect(fix.logStamps!['2026-01-01']).toBeUndefined() // an old deleted day goes
    expect(fix.logStamps![logDay(T - 100 * DAY)]).toBe(T - 100 * DAY) // a day that still has reviews stays
    // pruning alone doesn't queue anything for upload
    expect(changedKeys(prev, { ...prev, ...fix })).not.toContain('card:old')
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
    expect(toItem(s, 'settings:settings')).toBeNull() // settings stay on each device
    expect(keysChangedSince(s, 8)).toEqual(expect.arrayContaining(['card:gone', `log:${logDay(T)}`]))
    expect(keysChangedSince(s, 8)).not.toContain('stack:s1')
  })
  it('lists changed keys between two states', () => {
    const prev = data({ stacks: { s1: stack('s1') }, cards: { c1: card('c1', 's1') } })
    const next = { ...prev, cards: {}, tombstones: { 'card:c1': 3 }, logStamps: { '2026-12-14': 4 } }
    expect(changedKeys(prev, next).sort()).toEqual(['card:c1', 'log:2026-12-14'])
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
  it('ignores settings rows: settings stay on each device', () => {
    expect(applyRemote(data(), [{ kind: 'settings', id: 'settings', data: { theme: 'dark' }, deleted: false, updated_at: 11 }], T).next).toBeNull()
  })
  it('an undo after the review was pushed sticks on every device, even when another device pushes later', () => {
    const day = logDay(T)
    const e = entry(T, 'a')
    const e2 = entry(T + 5, 'b')
    // a simple server: last writer wins on updated_at, like the sync_items trigger
    const server = new Map<string, ReturnType<typeof toItem>>()
    const push = (s: SyncData) => {
      const item = toItem(s, `log:${day}`)!
      const cur = server.get(day)
      if (!cur || item.updated_at >= cur.updated_at) server.set(day, item)
    }
    const pull = (s: SyncData, now: number) => {
      const r = applyRemote(s, [server.get(day)!], now)
      const next = { ...s, ...r.next } as SyncData
      if (r.repush.length) push(next)
      return next
    }
    // A reviews and pushes; B pulls it
    let a = data({ log: [e], logStamps: { [day]: T } })
    push(a)
    let b = pull(data(), T + 1)
    expect(b.log).toEqual([e])
    // A undoes; B reviews another card the same day and pushes after A
    a = { ...a, log: [], undone: { [logEntryId(e)]: T + 2 }, logStamps: { [day]: T + 2 } }
    push(a)
    b = { ...b, log: [e, e2], logStamps: { [day]: T + 6 } }
    push(b) // overwrites A's undo on the server (newer)
    a = pull(a, T + 7) // A merges, sees the server lost its undo, and sends it back
    b = pull(b, T + 8)
    expect(a.log).toEqual([e2])
    expect(b.log).toEqual([e2])
    expect((server.get(day)!.data as { undone: string[] }).undone).toEqual([logEntryId(e)])
    // a stale copy of the review pulled again can't bring it back
    expect(applyRemote(b, [{ kind: 'log', id: day, data: { entries: [e] }, deleted: false, updated_at: T + 1 }], T + 9).next?.log ?? b.log).toEqual([e2])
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

describe('store migration', () => {
  it('keeps everything and adds sync fields', () => {
    const v1 = {
      stacks: { s1: stack('s1', 5) },
      cards: { c1: { ...card('c1', 's1'), updatedAt: undefined, createdAt: 3, recent: [{ at: 9, choice: 'nailed' }] }, c2: { ...card('c2', 's1'), updatedAt: undefined, createdAt: 4 } },
      log: [entry(T)],
      settings: { theme: 'dark', haptics: true, sessionSize: 10 },
    }
    const v2 = migrateState(v1, 1) as unknown as SyncData & { settings: unknown }
    expect(v2.stacks).toEqual(v1.stacks)
    expect(v2.log).toEqual(v1.log)
    expect(v2.cards.c1.updatedAt).toBe(9)
    expect(v2.cards.c2.updatedAt).toBe(4)
    expect(v2.cards.c1.question).toBe('q')
    expect(v2.tombstones).toEqual({})
    expect(v2.logStamps).toEqual({})
    expect(v2.undone).toEqual({})
    expect(v2.settings).toEqual(v1.settings)
  })
  it('v2 -> v3 drops settingsUpdatedAt (settings no longer sync) and keeps the rest', () => {
    const v2 = { stacks: { s1: stack('s1') }, cards: { c1: card('c1', 's1', 7) }, log: [entry(T)], settings: { theme: 'dark' }, tombstones: { 'card:x': 3 }, logStamps: { d: 4 }, settingsUpdatedAt: 5 }
    const v3 = migrateState(v2, 2)
    expect(v3).toEqual({ ...v2, settingsUpdatedAt: undefined, undone: {} } as unknown as typeof v3)
    expect('settingsUpdatedAt' in v3).toBe(false)
  })
  it('loads a v1 store from localStorage without losing data', async () => {
    localStorage.setItem('remember:v1', JSON.stringify({ state: { stacks: { s1: stack('s1') }, cards: { c1: { ...card('c1', 's1'), updatedAt: undefined } }, log: [], settings: { theme: 'system', haptics: false, sessionSize: 10 } }, version: 1 }))
    await useStore.persist.rehydrate()
    const s = useStore.getState()
    expect(s.cards.c1.question).toBe('q')
    expect(s.cards.c1.updatedAt).toBe(1)
    expect(s.settings.haptics).toBe(false)
    expect(s.tombstones).toEqual({})
    expect(JSON.parse(localStorage.getItem('remember:v1')!).version).toBe(3)
  })
})

describe('store stamping', () => {
  beforeEach(() => useStore.setState({ stacks: {}, cards: {}, log: [], tombstones: {}, logStamps: {}, undone: {} }))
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
  it('undoing a review records it as undone, so the undo syncs', () => {
    const { createStack, addCard, review, undoReview } = useStore.getState()
    const c = addCard(createStack('S'), 'q', 'a')!
    const undo = review(c, 'forgot')!
    const e = useStore.getState().log.at(-1)!
    undoReview(undo)
    const s = useStore.getState()
    expect(s.log).toEqual([])
    expect(Object.keys(s.undone)).toEqual([logEntryId(e)])
    expect(toItem(s, `log:${logDay(e.t)}`)).toMatchObject({ deleted: false, data: { entries: [], undone: [logEntryId(e)] } })
  })
})
