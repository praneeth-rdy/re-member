import type { Card, LogEntry, Settings, Stack } from './types'

export interface ParsedRow {
  question: string
  answer: string
  stack?: string
}
export interface ParseResult {
  rows: ParsedRow[]
  errors: string[]
}

/** one card per line: question :: answer (a tab works too) */
export function parsePaste(text: string): ParseResult {
  const rows: ParsedRow[] = []
  const errors: string[] = []
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return
    const sep = line.includes('::') ? '::' : line.includes('\t') ? '\t' : null
    if (!sep) {
      errors.push(`Couldn't read line ${i + 1}: it has no answer. Add " :: " and the answer, or skip it.`)
      return
    }
    const at = line.indexOf(sep)
    const question = line.slice(0, at).trim()
    const answer = line.slice(at + sep.length).trim()
    if (!question) errors.push(`Couldn't read line ${i + 1}: it has no question.`)
    else if (!answer) errors.push(`Couldn't read line ${i + 1}: it has no answer. Fix it or skip it.`)
    else rows.push({ question, answer })
  })
  return { rows, errors }
}

/** RFC 4180-ish CSV: quoted fields, doubled quotes, newlines inside quotes */
export function splitCsv(text: string): string[][] {
  const out: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  const src = text.replace(/^﻿/, '')
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = false
      } else field += ch
    } else if (ch === '"' && field === '') quoted = true
    else if (ch === ',') {
      row.push(field)
      field = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++
      row.push(field)
      out.push(row)
      row = []
      field = ''
    } else field += ch
  }
  if (field !== '' || row.length) {
    row.push(field)
    out.push(row)
  }
  return out.filter((r) => r.some((f) => f.trim() !== ''))
}

/** columns: question, answer, stack (a header row is optional) */
export function parseCsv(text: string): ParseResult {
  const table = splitCsv(text)
  const rows: ParsedRow[] = []
  const errors: string[] = []
  let qi = 0
  let ai = 1
  let si = 2
  let start = 0
  const head = table[0]?.map((h) => h.trim().toLowerCase())
  if (head && head.includes('question') && head.includes('answer')) {
    qi = head.indexOf('question')
    ai = head.indexOf('answer')
    si = head.indexOf('stack')
    start = 1
  }
  for (let r = start; r < table.length; r++) {
    const cols = table[r]
    const question = (cols[qi] ?? '').trim()
    const answer = (cols[ai] ?? '').trim()
    const stack = si >= 0 ? (cols[si] ?? '').trim() : ''
    if (!question) errors.push(`Couldn't read row ${r + 1}: it has no question.`)
    else if (!answer) errors.push(`Couldn't read row ${r + 1}: it has no answer. Fix it or skip it.`)
    else rows.push({ question, answer, stack: stack || undefined })
  }
  return { rows, errors }
}

const csvField = (s: string) => (/[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s)

export function toCsv(cards: Card[], stacks: Record<string, Stack>): string {
  const lines = ['question,answer,stack']
  for (const c of cards) lines.push([c.question, c.answer, stacks[c.stackId]?.name ?? ''].map(csvField).join(','))
  return lines.join('\r\n') + '\r\n'
}

export interface Backup {
  app: 'remember'
  version: 1
  exportedAt: string
  stacks: Stack[]
  cards: Card[]
  log: LogEntry[]
  settings?: Partial<Settings>
}

export function toBackup(stacks: Stack[], cards: Card[], log: LogEntry[], settings: Settings): Backup {
  return { app: 'remember', version: 1, exportedAt: new Date().toISOString(), stacks, cards, log, settings }
}

/** validate a JSON backup; throws an Error with a plain message when it can't be used */
export function parseBackup(text: string): Backup {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error("Couldn't read this file: it isn't valid JSON.")
  }
  const b = data as Partial<Backup>
  if (!b || b.app !== 'remember' || !Array.isArray(b.stacks) || !Array.isArray(b.cards))
    throw new Error("Couldn't read this file: it isn't a remember backup.")
  const stackIds = new Set<string>()
  for (const s of b.stacks) {
    if (typeof s?.id !== 'string' || typeof s?.name !== 'string') throw new Error("Couldn't read this backup: a stack is missing its name.")
    stackIds.add(s.id)
  }
  b.cards.forEach((c, i) => {
    if (typeof c?.question !== 'string' || typeof c?.answer !== 'string' || !stackIds.has(c.stackId))
      throw new Error(`Couldn't read card ${i + 1} in this backup. Nothing was changed.`)
  })
  return {
    app: 'remember',
    version: 1,
    exportedAt: String(b.exportedAt ?? ''),
    stacks: b.stacks,
    cards: b.cards.map((c) => ({
      ...c,
      updatedAt: Number(c.updatedAt) || Number(c.createdAt) || 0,
      due: Number(c.due) || 0,
      intervalDays: Number(c.intervalDays) || 0,
      retired: Boolean(c.retired),
      recent: Array.isArray(c.recent) ? c.recent : [],
      reviews: Number(c.reviews) || 0,
      lapses: Number(c.lapses) || 0,
    })),
    log: Array.isArray(b.log) ? b.log : [],
    settings: b.settings,
  }
}

export const cardKey = (q: string, a: string) => `${q.trim()}\u0000${a.trim()}`

export function download(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'stack'
