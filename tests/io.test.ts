import { describe, expect, it } from 'vitest'
import { parseBackup, parseCsv, parsePaste, splitCsv, toCsv } from '../src/lib/io'
import { decodeShare, encodeShare } from '../src/lib/share'
import type { Card } from '../src/lib/types'

describe('paste', () => {
  it('reads question :: answer and tabs, and explains bad lines', () => {
    const r = parsePaste('a :: b\n\nc\td\nno answer here\ne ::  ')
    expect(r.rows).toEqual([{ question: 'a', answer: 'b' }, { question: 'c', answer: 'd' }])
    expect(r.errors[0]).toMatch(/line 4: it has no answer/)
    expect(r.errors[1]).toMatch(/line 5: it has no answer/)
  })
})

describe('csv', () => {
  it('handles quotes, commas and newlines', () => {
    expect(splitCsv('"a, b","say ""hi""\nthere",x\r\n1,2,3')).toEqual([['a, b', 'say "hi"\nthere', 'x'], ['1', '2', '3']])
  })
  it('reads a header in any order and an optional stack column', () => {
    const r = parseCsv('stack,answer,question\nBio,mitochondria,powerhouse?\n,olvidar,to forget\nBio,,missing')
    expect(r.rows).toEqual([
      { question: 'powerhouse?', answer: 'mitochondria', stack: 'Bio' },
      { question: 'to forget', answer: 'olvidar', stack: undefined },
    ])
    expect(r.errors).toEqual(["Couldn't read row 4: it has no answer. Fix it or skip it."])
  })
  it('round-trips through toCsv', () => {
    const cards = [{ question: 'a, "b"', answer: 'c\nd', stackId: 's' }] as Card[]
    const csv = toCsv(cards, { s: { id: 's', name: 'S', createdAt: 0, updatedAt: 0 } })
    expect(parseCsv(csv).rows).toEqual([{ question: 'a, "b"', answer: 'c\nd', stack: 'S' }])
  })
})

describe('backup', () => {
  it('rejects files that are not remember backups', () => {
    expect(() => parseBackup('nope')).toThrow(/valid JSON/)
    expect(() => parseBackup('{"app":"other"}')).toThrow(/remember backup/)
  })
  it('accepts a valid backup and fills defaults', () => {
    const b = parseBackup(JSON.stringify({ app: 'remember', version: 1, stacks: [{ id: 's', name: 'S' }], cards: [{ id: 'c', stackId: 's', question: 'q', answer: 'a' }] }))
    expect(b.cards[0]).toMatchObject({ due: 0, intervalDays: 0, retired: false, recent: [], reviews: 0 })
  })
})

describe('share links', () => {
  it('round-trip a stack through the fragment', async () => {
    const stack = { name: 'Bio 101 ✦', cards: [{ question: 'What is the powerhouse?', answer: 'mitochondria' }, { question: 'ü?', answer: '日本' }] }
    const frag = await encodeShare(stack)
    expect(frag).toMatch(/^[zj][A-Za-z0-9_-]+$/)
    expect(await decodeShare(frag)).toEqual(stack)
  })
  it('refuses a broken link', async () => {
    await expect(decodeShare('xabc')).rejects.toThrow()
  })
})
