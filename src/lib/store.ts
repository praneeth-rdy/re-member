import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { nanoid } from 'nanoid'
import type { Card, Choice, Settings, Stack } from './types'
import { schedule } from './scheduler'
import { cardKey, type Backup, type ParsedRow } from './io'
import { SAMPLE_STACKS } from './samples'
import { migrateState, STORE_VERSION } from './migrate'
import { LOG_KEEP, logEntryId, stamp, type SyncData } from './sync/items'

/**
 * Everything lives in this browser's localStorage under one key. Signed out, nothing is sent anywhere.
 * Signed in, src/lib/sync copies changes to and from the account in the background.
 */
export const STORAGE_KEY = 'remember:v1'

/** settings are per device and never sync */
type Data = SyncData & { settings: Settings }

export interface ReviewUndo {
  card: Card
  logLength: number
}

interface Actions {
  createStack: (name: string) => string
  renameStack: (id: string, name: string) => void
  deleteStack: (id: string) => void
  addCard: (stackId: string, question: string, answer: string) => string | null
  /** adds cards, skipping exact duplicates already in the stack; returns how many were added and skipped */
  addCards: (stackId: string, rows: { question: string; answer: string }[]) => { added: number; skipped: number }
  importRows: (rows: ParsedRow[], fallbackStackName: string) => { added: number; skipped: number; stacks: number }
  updateCard: (id: string, patch: Partial<Pick<Card, 'question' | 'answer' | 'stackId'>>) => void
  deleteCard: (id: string) => void
  restoreCard: (card: Card) => void
  unretire: (id: string) => void
  review: (cardId: string, choice: Choice) => ReviewUndo | null
  undoReview: (undo: ReviewUndo) => void
  restoreBackup: (b: Backup) => void
  mergeBackup: (b: Backup) => { added: number; skipped: number }
  loadSamples: () => string[]
  setSettings: (patch: Partial<Settings>) => void
  eraseEverything: () => void
}

const newCard = (stackId: string, question: string, answer: string, now = Date.now()): Card => ({
  id: nanoid(10),
  stackId,
  question: question.trim(),
  answer: answer.trim(),
  createdAt: now,
  updatedAt: now,
  due: 0, // new cards are due straight away
  intervalDays: 0,
  retired: false,
  recent: [],
  reviews: 0,
  lapses: 0,
})

const initial: Data = {
  stacks: {},
  cards: {},
  log: [],
  settings: { theme: 'system', haptics: true, sessionSize: 10 },
  tombstones: {},
  logStamps: {},
  undone: {},
}

type State = Data & Actions

export const useStore = create<State>()(
  persist(
    (rawSet, get) => {
      /*
       * Every local change goes through here: changed stacks and cards get a fresh updatedAt, deletions leave
       * tombstones, changed review days get new stamps, so sync can tell which copy is newer.
       * Changes pulled from the account are written with useStore.setState and keep their own stamps.
       */
      const set = (partial: Partial<State> | ((s: State) => Partial<State>)) => {
        const prev = get()
        const patch = typeof partial === 'function' ? partial(prev) : partial
        const fix = stamp(prev, { ...prev, ...patch }, Date.now())
        rawSet(fix ? { ...patch, ...fix } : patch)
      }
      return {
        ...initial,

        createStack(name) {
          const id = nanoid(10)
          const now = Date.now()
          set((s) => ({ stacks: { ...s.stacks, [id]: { id, name: name.trim() || 'Untitled stack', createdAt: now, updatedAt: now } } }))
          return id
        },
        renameStack(id, name) {
          set((s) => (s.stacks[id] ? { stacks: { ...s.stacks, [id]: { ...s.stacks[id], name: name.trim() || s.stacks[id].name, updatedAt: Date.now() } } } : s))
        },
        deleteStack(id) {
          set((s) => {
            const stacks = { ...s.stacks }
            delete stacks[id]
            const cards = Object.fromEntries(Object.entries(s.cards).filter(([, c]) => c.stackId !== id))
            return { stacks, cards }
          })
        },
        addCard(stackId, question, answer) {
          if (!question.trim() || !answer.trim()) return null
          const card = newCard(stackId, question, answer)
          set((s) => ({ cards: { ...s.cards, [card.id]: card }, stacks: touch(s.stacks, stackId) }))
          return card.id
        },
        addCards(stackId, rows) {
          const existing = new Set(Object.values(get().cards).filter((c) => c.stackId === stackId).map((c) => cardKey(c.question, c.answer)))
          const fresh: Record<string, Card> = {}
          let skipped = 0
          const now = Date.now()
          rows.forEach((r, i) => {
            const k = cardKey(r.question, r.answer)
            if (existing.has(k)) {
              skipped++
              return
            }
            existing.add(k)
            const c = newCard(stackId, r.question, r.answer, now + i)
            fresh[c.id] = c
          })
          const added = Object.keys(fresh).length
          if (added) set((s) => ({ cards: { ...s.cards, ...fresh }, stacks: touch(s.stacks, stackId) }))
          return { added, skipped }
        },
        importRows(rows, fallbackStackName) {
          const byName = new Map(Object.values(get().stacks).map((s) => [s.name.toLowerCase(), s.id]))
          const groups = new Map<string, ParsedRow[]>()
          for (const r of rows) {
            const name = (r.stack || fallbackStackName).trim() || 'Imported'
            groups.set(name, [...(groups.get(name) ?? []), r])
          }
          let added = 0
          let skipped = 0
          let created = 0
          for (const [name, list] of groups) {
            let id = byName.get(name.toLowerCase())
            if (!id) {
              id = get().createStack(name)
              byName.set(name.toLowerCase(), id)
              created++
            }
            const r = get().addCards(id, list)
            added += r.added
            skipped += r.skipped
          }
          return { added, skipped, stacks: created }
        },
        updateCard(id, patch) {
          set((s) => {
            const c = s.cards[id]
            if (!c) return s
            const next = { ...c, ...patch }
            if (patch.question !== undefined) next.question = patch.question.trim() || c.question
            if (patch.answer !== undefined) next.answer = patch.answer.trim() || c.answer
            return { cards: { ...s.cards, [id]: next } }
          })
        },
        deleteCard(id) {
          set((s) => {
            const cards = { ...s.cards }
            delete cards[id]
            return { cards }
          })
        },
        restoreCard(card) {
          set((s) => (s.stacks[card.stackId] ? { cards: { ...s.cards, [card.id]: card } } : s))
        },
        unretire(id) {
          set((s) => (s.cards[id] ? { cards: { ...s.cards, [id]: { ...s.cards[id], retired: false, due: Date.now() } } } : s))
        },
        review(cardId, choice) {
          const card = get().cards[cardId]
          if (!card) return null
          const undo = { card, logLength: get().log.length }
          const now = Date.now()
          set((s) => ({
            cards: { ...s.cards, [cardId]: schedule(card, choice, now) },
            log: [...s.log, { t: now, c: cardId, s: card.stackId, k: choice }].slice(-LOG_KEEP),
          }))
          return undo
        },
        undoReview(undo) {
          // the undone reviews are remembered by id, so a copy already synced can't bring them back
          set((s) => {
            const undone = { ...s.undone }
            for (const e of s.log.slice(undo.logLength)) undone[logEntryId(e)] = Date.now()
            return { cards: { ...s.cards, [undo.card.id]: undo.card }, log: s.log.slice(0, undo.logLength), undone }
          })
        },
        restoreBackup(b) {
          set((s) => ({
            stacks: Object.fromEntries(b.stacks.map((x) => [x.id, x])),
            cards: Object.fromEntries(b.cards.map((x) => [x.id, x])),
            log: b.log,
            settings: { ...s.settings, ...(b.settings ?? {}) },
          }))
        },
        mergeBackup(b) {
          let added = 0
          let skipped = 0
          const idMap = new Map<string, string>()
          const byName = new Map(Object.values(get().stacks).map((s) => [s.name.toLowerCase(), s.id]))
          for (const st of b.stacks) idMap.set(st.id, byName.get(st.name.toLowerCase()) ?? get().createStack(st.name))
          const cards = { ...get().cards }
          const keys = new Set(Object.values(cards).map((c) => c.stackId + cardKey(c.question, c.answer)))
          for (const c of b.cards) {
            const stackId = idMap.get(c.stackId)!
            const k = stackId + cardKey(c.question, c.answer)
            if (keys.has(k)) {
              skipped++
              continue
            }
            keys.add(k)
            const id = cards[c.id] ? nanoid(10) : c.id
            cards[id] = { ...c, id, stackId }
            added++
          }
          set({ cards })
          return { added, skipped }
        },
        loadSamples() {
          return SAMPLE_STACKS.map((s) => {
            const id = get().createStack(s.name)
            get().addCards(id, s.cards.map(([question, answer]) => ({ question, answer })))
            return id
          })
        },
        setSettings(patch) {
          set((s) => ({ settings: { ...s.settings, ...patch } }))
        },
        eraseEverything() {
          // tombstones and stamps stay: when signed in, the deletion syncs to the account and other devices
          set({ stacks: {}, cards: {}, log: [], undone: {} })
        },
      }
    },
    {
      name: STORAGE_KEY,
      version: STORE_VERSION,
      storage: createJSONStorage(() => localStorage),
      migrate: (persisted, version) => migrateState(persisted, version) as unknown as State,
      partialize: (s) => ({
        stacks: s.stacks,
        cards: s.cards,
        log: s.log,
        settings: s.settings,
        tombstones: s.tombstones,
        logStamps: s.logStamps,
        undone: s.undone,
      }),
    },
  ),
)

function touch(stacks: Record<string, Stack>, id: string) {
  return stacks[id] ? { ...stacks, [id]: { ...stacks[id], updatedAt: Date.now() } } : stacks
}

// keep tabs in sync: another tab's change rehydrates this one
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) useStore.persist.rehydrate()
  })
}
