import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { FileUp } from 'lucide-react'
import { useStore } from '../lib/store'
import { useDocumentTitle } from '../lib/hooks'
import { cardKey, parseBackup, parseCsv, parsePaste, type Backup, type ParseResult } from '../lib/io'
import { Button } from '../components/Button'
import { Field, inputClass } from '../components/Dialog'
import { BrandIcon } from '../components/BrandIcon'

type Tab = 'paste' | 'csv' | 'backup'
const NEW = '__new__'

export function ImportPage() {
  useDocumentTitle('Import')
  const [tab, setTab] = useState<Tab>('paste')
  return (
    <div className="mx-auto max-w-2xl">
      <p className="font-mono text-xs font-medium text-muted">import</p>
      <h1 className="mt-2 font-display text-[clamp(2rem,6vw,3rem)] leading-[1] font-extrabold tracking-[-0.03em]">Bring your cards in.</h1>
      <p className="mt-3 text-muted">Everything previews first, and exact duplicates are skipped. Nothing leaves this browser.</p>

      <div role="tablist" aria-label="Import from" className="mt-8 inline-flex rounded-full bg-surface p-1">
        {(
          [
            ['paste', 'Paste a list'],
            ['csv', 'CSV'],
            ['backup', 'JSON backup'],
          ] as [Tab, string][]
        ).map(([t, label]) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`tap rounded-full px-4 py-2 text-sm font-bold ${tab === t ? 'bg-card text-fg paper' : 'text-muted hover:text-fg'}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="mt-6">{tab === 'backup' ? <BackupImport /> : <RowsImport key={tab} kind={tab} />}</div>
    </div>
  )
}

function RowsImport({ kind }: { kind: 'paste' | 'csv' }) {
  const navigate = useNavigate()
  const stacks = useStore((s) => s.stacks)
  const cards = useStore((s) => s.cards)
  const importRows = useStore((s) => s.importRows)
  const [text, setText] = useState('')
  const [fileName, setFileName] = useState('')
  const [target, setTarget] = useState<string>(() => Object.keys(stacks)[0] ?? NEW)
  const [newName, setNewName] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const parsed: ParseResult = useMemo(() => (kind === 'paste' ? parsePaste(text) : parseCsv(text)), [kind, text])
  const fallbackName = target === NEW ? newName.trim() || 'Imported' : (stacks[target]?.name ?? 'Imported')

  // preview: count per stack and duplicates, the same way the import will
  const preview = useMemo(() => {
    const byName = new Map(Object.values(stacks).map((s) => [s.name.toLowerCase(), s.id]))
    const keys = new Map<string, Set<string>>()
    for (const c of Object.values(cards)) {
      if (!keys.has(c.stackId)) keys.set(c.stackId, new Set())
      keys.get(c.stackId)!.add(cardKey(c.question, c.answer))
    }
    const groups = new Map<string, { added: number; skipped: number; isNew: boolean }>()
    const seen = new Map<string, Set<string>>()
    for (const r of parsed.rows) {
      const name = (r.stack || fallbackName).trim()
      const id = byName.get(name.toLowerCase())
      const g = groups.get(name) ?? { added: 0, skipped: 0, isNew: !id }
      const set = seen.get(name) ?? new Set(id ? keys.get(id) : [])
      const k = cardKey(r.question, r.answer)
      if (set.has(k)) g.skipped++
      else {
        set.add(k)
        g.added++
      }
      seen.set(name, set)
      groups.set(name, g)
    }
    return [...groups.entries()]
  }, [parsed.rows, stacks, cards, fallbackName])
  const total = preview.reduce((n, [, g]) => n + g.added, 0)
  const skipped = preview.reduce((n, [, g]) => n + g.skipped, 0)

  const readFile = async (f: File) => {
    setFileName(f.name)
    setText(await f.text())
  }

  return (
    <div className="grid gap-5">
      {kind === 'paste' ? (
        <Field label="Your list" hint={<>One card per line: <code className="font-mono">question :: answer</code>. A tab works too.</>}>
          <textarea rows={9} className={`${inputClass} font-mono text-sm`} value={text} onChange={(e) => setText(e.target.value)} placeholder={'What does DNA stand for? :: Deoxyribonucleic acid\nto forget :: olvidar'} />
        </Field>
      ) : (
        <div>
          <span className="mb-1.5 block text-sm font-bold">CSV file</span>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              const f = e.dataTransfer.files[0]
              if (f) readFile(f)
            }}
            className="tap flex w-full flex-col items-center gap-2 rounded-[18px] p-8 text-center ring-2 ring-fg/20 ring-dashed ring-inset hover:bg-surface"
          >
            <FileUp className="size-7 text-muted" />
            <span className="font-bold">{fileName || 'Choose or drop a .csv file'}</span>
            <span className="text-sm text-muted">Columns: question, answer, stack. The stack column is optional.</span>
          </button>
          <input ref={fileRef} type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => e.target.files?.[0] && readFile(e.target.files[0])} />
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={kind === 'csv' ? 'Rows without a stack go to' : 'Into stack'}>
          <select className={inputClass} value={target} onChange={(e) => setTarget(e.target.value)}>
            {Object.values(stacks).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
            <option value={NEW}>New stack…</option>
          </select>
        </Field>
        {target === NEW && (
          <Field label="New stack name">
            <input className={inputClass} value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Bio 101" maxLength={80} />
          </Field>
        )}
      </div>

      {text.trim() && (
        <div className="rounded-[18px] bg-surface p-5" aria-live="polite">
          <div className="flex items-center gap-3">
            <BrandIcon name="import" className="size-6" />
            <p className="font-display text-lg font-bold">
              {total === 0 ? 'Nothing new to add.' : preview.length === 1 ? `${total} ${total === 1 ? 'card' : 'cards'} ready for ${preview[0][0]}.` : `${total} cards ready for ${preview.length} stacks.`}
              {skipped > 0 && ` ${skipped} ${skipped === 1 ? 'duplicate' : 'duplicates'} skipped.`}
            </p>
          </div>
          {preview.length > 1 && (
            <ul className="mt-3 grid gap-1 text-sm">
              {preview.map(([name, g]) => (
                <li key={name} className="flex justify-between">
                  <span>
                    {name} {g.isNew && <span className="text-muted">(new)</span>}
                  </span>
                  <span className="font-mono text-muted">{g.added}</span>
                </li>
              ))}
            </ul>
          )}
          {parsed.errors.length > 0 && (
            <div className="mt-3 text-sm text-danger-text">
              {parsed.errors.slice(0, 5).map((e) => (
                <p key={e}>{e}</p>
              ))}
              {parsed.errors.length > 5 && <p>And {parsed.errors.length - 5} more to fix. The rest can still come in.</p>}
            </div>
          )}
          {parsed.rows.length > 0 && (
            <ul className="mt-4 grid gap-1.5 border-t border-line pt-4 text-sm">
              {parsed.rows.slice(0, 3).map((r, i) => (
                <li key={i} className="truncate">
                  <span className="font-bold">{r.question}</span> <span className="text-muted">→ {r.answer}</span>
                </li>
              ))}
              {parsed.rows.length > 3 && <li className="text-muted">…and {parsed.rows.length - 3} more</li>}
            </ul>
          )}
        </div>
      )}

      <Button
        size="lg"
        disabled={total === 0 || (target === NEW && !newName.trim() && parsed.rows.some((r) => !r.stack))}
        onClick={() => {
          const r = importRows(parsed.rows, fallbackName)
          toast(`${r.added} ${r.added === 1 ? 'card' : 'cards'} added.${r.skipped ? ` ${r.skipped} ${r.skipped === 1 ? 'duplicate' : 'duplicates'} skipped.` : ''}`)
          const first = preview[0]?.[0]
          const id = Object.values(useStore.getState().stacks).find((s) => s.name.toLowerCase() === first?.toLowerCase())?.id
          navigate(preview.length === 1 && id ? `/app/stacks/${id}` : '/app')
        }}
      >
        Import {total > 0 ? `${total} ${total === 1 ? 'card' : 'cards'}` : ''}
      </Button>
    </div>
  )
}

function BackupImport() {
  const navigate = useNavigate()
  const restoreBackup = useStore((s) => s.restoreBackup)
  const mergeBackup = useStore((s) => s.mergeBackup)
  const hasData = useStore((s) => Object.keys(s.stacks).length > 0)
  const [backup, setBackup] = useState<Backup | null>(null)
  const [error, setError] = useState('')
  const [mode, setMode] = useState<'merge' | 'replace'>('merge')
  const fileRef = useRef<HTMLInputElement>(null)

  const read = async (f: File) => {
    setError('')
    setBackup(null)
    try {
      setBackup(parseBackup(await f.text()))
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <div className="grid gap-5">
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          const f = e.dataTransfer.files[0]
          if (f) read(f)
        }}
        className="tap flex w-full flex-col items-center gap-2 rounded-[18px] p-8 text-center ring-2 ring-fg/20 ring-dashed ring-inset hover:bg-surface"
      >
        <FileUp className="size-7 text-muted" />
        <span className="font-bold">Choose or drop a remember backup (.json)</span>
        <span className="text-sm text-muted">Stacks, cards, schedules, choices and streak. Restores exactly.</span>
      </button>
      <input ref={fileRef} type="file" accept=".json,application/json" className="sr-only" onChange={(e) => e.target.files?.[0] && read(e.target.files[0])} />
      {error && <p className="text-danger-text">{error}</p>}
      {backup && (
        <div className="rounded-[18px] bg-surface p-5">
          <p className="font-display text-lg font-bold">
            {backup.cards.length} cards in {backup.stacks.length} {backup.stacks.length === 1 ? 'stack' : 'stacks'}
            {backup.exportedAt && <span className="font-sans text-sm font-normal text-muted"> · saved {new Date(backup.exportedAt).toLocaleDateString()}</span>}
          </p>
          {hasData && (
            <fieldset className="mt-4 grid gap-2">
              <legend className="mb-2 text-sm font-bold">You already have cards here.</legend>
              <label className="flex items-start gap-3 text-sm">
                <input type="radio" name="mode" checked={mode === 'merge'} onChange={() => setMode('merge')} className="mt-1 accent-[#2340D9]" />
                <span>
                  <b>Add to what's here.</b> Matching stacks are joined, duplicates skipped.
                </span>
              </label>
              <label className="flex items-start gap-3 text-sm">
                <input type="radio" name="mode" checked={mode === 'replace'} onChange={() => setMode('replace')} className="mt-1 accent-[#2340D9]" />
                <span>
                  <b>Replace everything.</b> Your current stacks, cards and streak are swapped for the backup.
                </span>
              </label>
            </fieldset>
          )}
          <Button
            size="lg"
            variant={hasData && mode === 'replace' ? 'danger' : 'primary'}
            className="mt-5 w-full"
            onClick={() => {
              if (!hasData || mode === 'replace') {
                restoreBackup(backup)
                toast(`Restored ${backup.cards.length} cards.`)
              } else {
                const r = mergeBackup(backup)
                toast(`${r.added} cards added.${r.skipped ? ` ${r.skipped} duplicates skipped.` : ''}`)
              }
              navigate('/app')
            }}
          >
            {!hasData ? 'Restore backup' : mode === 'replace' ? 'Replace everything' : 'Add these cards'}
          </Button>
        </div>
      )}
    </div>
  )
}
