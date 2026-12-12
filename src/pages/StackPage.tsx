import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { toast } from 'sonner'
import { ArrowLeft, ArrowRight, ClipboardList, Download, MoreHorizontal, Pencil, Search, Trash2, Undo2 } from 'lucide-react'
import { useStore } from '../lib/store'
import { useCardsByStack, useDocumentTitle, useNow } from '../lib/hooks'
import { isDue } from '../lib/scheduler'
import { cardStrength, stackStrength } from '../lib/strength'
import { dueLabel } from '../lib/time'
import { download, parsePaste, slug, toCsv } from '../lib/io'
import { shareUrl } from '../lib/share'
import type { Card } from '../lib/types'
import { Button, ButtonLink } from '../components/Button'
import { StrengthRing } from '../components/StrengthRing'
import { BrandIcon } from '../components/BrandIcon'
import { Dialog, Field, inputClass } from '../components/Dialog'
import { NotFound } from './NotFound'

export function StackPage() {
  const { id = '' } = useParams()
  const stack = useStore((s) => s.stacks[id])
  const cards = useCardsByStack()[id] ?? []
  const now = useNow()
  useDocumentTitle(stack ? stack.name : 'Stack')
  if (!stack) return <NotFound inApp />
  return <StackView key={id} stackId={id} name={stack.name} cards={cards} now={now} />
}

function StackView({ stackId, name, cards, now }: { stackId: string; name: string; cards: Card[]; now: number }) {
  const navigate = useNavigate()
  const reduce = useReducedMotion()
  const { addCard, deleteCard, restoreCard, unretire, renameStack, deleteStack } = useStore.getState()
  const allStacks = useStore((s) => s.stacks)
  const [q, setQ] = useState('')
  const [a, setA] = useState('')
  const [filter, setFilter] = useState('')
  const [editing, setEditing] = useState<Card | null>(null)
  const [pasting, setPasting] = useState(false)
  const [menu, setMenu] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [sharing, setSharing] = useState(false)
  const qRef = useRef<HTMLTextAreaElement>(null)

  const due = cards.filter((c) => isDue(c, now)).length
  const retired = cards.filter((c) => c.retired).length
  const strength = stackStrength(cards, now)
  const shown = useMemo(() => {
    const f = filter.trim().toLowerCase()
    const list = f ? cards.filter((c) => c.question.toLowerCase().includes(f) || c.answer.toLowerCase().includes(f)) : cards
    return [...list].reverse()
  }, [cards, filter])

  const add = () => {
    if (!q.trim() || !a.trim()) return
    addCard(stackId, q, a)
    setQ('')
    setA('')
    qRef.current?.focus()
  }

  const remove = (c: Card) => {
    deleteCard(c.id)
    toast('Card deleted.', { id: 'card-del', action: { label: 'undo', onClick: () => restoreCard(c) } })
  }

  const share = async () => {
    const active = cards.filter((c) => !c.retired)
    if (!active.length) return toast('Add a card first, then share.')
    setSharing(true)
    try {
      const url = await shareUrl({ name, cards: active })
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ title: `${name} on remember`, url }).catch(() => {})
      } else {
        await navigator.clipboard.writeText(url)
        toast('Link copied. Cards only, never your progress.')
      }
    } catch {
      toast("Couldn't make the link. Try again.")
    } finally {
      setSharing(false)
    }
  }

  return (
    <div>
      <Link to="/app" className="tap -ml-2 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-sm font-bold text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Home
      </Link>

      <header className="mt-3 flex flex-wrap items-center gap-5">
        <StrengthRing value={strength} size={76} stroke={8} />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[clamp(2rem,6vw,3rem)] leading-[1] font-extrabold tracking-[-0.03em] break-words">{name}</h1>
          <p className="mt-2 text-muted">
            <span className="font-mono text-fg">{cards.length}</span> {cards.length === 1 ? 'card' : 'cards'} · <span className="font-mono text-fg">{due}</span> due
            {retired > 0 && (
              <>
                {' '}
                · <span className="font-mono">{retired}</span> retired
              </>
            )}
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {due > 0 ? (
            <ButtonLink to={`/app/review?stacks=${stackId}`} size="lg" className="max-sm:flex-1">
              Review {due} <ArrowRight className="size-5" />
            </ButtonLink>
          ) : (
            <ButtonLink to={`/app/review?stacks=${stackId}&ahead=1`} size="lg" variant="secondary" className={`max-sm:flex-1 ${cards.length - retired === 0 ? 'pointer-events-none opacity-45' : ''}`} aria-disabled={cards.length - retired === 0}>
              Practice ahead
            </ButtonLink>
          )}
          <Button variant="secondary" size="lg" className="px-4" onClick={share} busy={sharing} icon={<BrandIcon name="share" className="size-5" />} aria-label="Share stack by link">
            <span className="max-sm:sr-only">Share</span>
          </Button>
          <div className="relative">
            <Button variant="ghost" size="lg" className="px-3" onClick={() => setMenu((m) => !m)} aria-label="More" aria-expanded={menu} aria-haspopup="menu">
              <MoreHorizontal className="size-5" />
            </Button>
            <AnimatePresence>
              {menu && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
                  <motion.div
                    role="menu"
                    initial={{ opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.97 }}
                    transition={{ duration: 0.16 }}
                    className="absolute right-0 z-20 mt-2 w-56 origin-top-right rounded-[16px] bg-card p-1.5 card-edge"
                  >
                    <MenuItem icon={<Pencil className="size-4" />} onClick={() => (setMenu(false), setRenaming(true))}>
                      Rename
                    </MenuItem>
                    <MenuItem icon={<ClipboardList className="size-4" />} onClick={() => (setMenu(false), setPasting(true))}>
                      Paste a list
                    </MenuItem>
                    <MenuItem
                      icon={<Download className="size-4" />}
                      onClick={() => {
                        setMenu(false)
                        download(`remember-${slug(name)}.csv`, toCsv(cards, allStacks), 'text/csv;charset=utf-8')
                      }}
                    >
                      Export CSV
                    </MenuItem>
                    <MenuItem danger icon={<Trash2 className="size-4" />} onClick={() => (setMenu(false), setConfirmDelete(true))}>
                      Delete stack
                    </MenuItem>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      {/* add a card */}
      <section className="mt-8 rounded-[24px] bg-surface p-5 sm:p-6" aria-label="Add a card">
        <div className="mb-4 flex items-center gap-2">
          <h2 className="font-display text-lg font-bold">Add a card</h2>
          <span className="ml-auto hidden font-mono text-[11px] text-muted sm:inline">⌘/Ctrl + Enter to add</span>
        </div>
        <form
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault()
            add()
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              add()
            }
          }}
        >
          <Field label="Question">
            <textarea ref={qRef} rows={2} className={`${inputClass} resize-none`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="What does DNA stand for?" />
          </Field>
          <Field label="Answer">
            <textarea rows={2} className={`${inputClass} resize-none`} value={a} onChange={(e) => setA(e.target.value)} placeholder="Deoxyribonucleic acid" />
          </Field>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Button type="submit" disabled={!q.trim() || !a.trim()}>
              Add card
            </Button>
            <Button type="button" variant="secondary" onClick={() => setPasting(true)}>
              Paste a list
            </Button>
          </div>
        </form>
      </section>

      {/* the cards */}
      <section className="mt-10" aria-label="Cards">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h2 className="mr-auto font-display text-2xl font-extrabold tracking-tight">Cards</h2>
          {cards.length > 6 && (
            <label className="relative w-full sm:w-64">
              <span className="sr-only">Search cards</span>
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
              <input className={`${inputClass} h-11 py-0 pl-10`} placeholder="Search cards" value={filter} onChange={(e) => setFilter(e.target.value)} />
            </label>
          )}
        </div>
        {cards.length === 0 ? (
          <div className="rounded-[22px] p-10 text-center ring-2 ring-line ring-dashed ring-inset">
            <BrandIcon name="card" className="mx-auto size-10 text-muted" />
            <p className="mt-3 font-display text-xl font-bold">No cards yet.</p>
            <p className="mt-1 text-muted">Add one above, or paste a whole list. Three is enough to start.</p>
          </div>
        ) : (
          <ul className="grid gap-2.5">
            <AnimatePresence initial={false}>
              {shown.map((c) => (
                <motion.li
                  key={c.id}
                  layout={!reduce}
                  initial={reduce ? false : { opacity: 0, y: -10, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, x: -40, transition: { duration: 0.2 } }}
                  transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                  className={`group relative grid grid-cols-[1fr_auto] items-center gap-4 overflow-hidden rounded-[18px] bg-card py-3.5 pr-3 pl-9 ring-2 ring-line ring-inset ${c.retired ? 'opacity-60' : ''}`}
                >
                  <span aria-hidden="true" className="absolute inset-y-0 left-5 w-[2px] bg-forgot/60" />
                  <div className="min-w-0">
                    <p className="font-bold break-words">{c.question}</p>
                    <p className="mt-0.5 text-[15px] break-words text-muted">{c.answer}</p>
                    <p className="mt-1.5 font-mono text-[11px] text-muted">
                      {c.retired ? 'retired' : c.reviews === 0 ? 'new · due now' : dueLabel(c.due, now)}
                      {c.reviews > 0 && ` · strength ${cardStrength(c, now)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-0.5 sm:opacity-60 sm:transition-opacity sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                    {c.retired && (
                      <IconBtn label="Bring back" onClick={() => (unretire(c.id), toast('Back in the queue.'))}>
                        <Undo2 className="size-4" />
                      </IconBtn>
                    )}
                    <IconBtn label="Edit card" onClick={() => setEditing(c)}>
                      <Pencil className="size-4" />
                    </IconBtn>
                    <IconBtn label="Delete card" onClick={() => remove(c)}>
                      <Trash2 className="size-4" />
                    </IconBtn>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
            {shown.length === 0 && <p className="py-6 text-center text-muted">No cards match "{filter}".</p>}
          </ul>
        )}
      </section>

      <EditCardDialog card={editing} onClose={() => setEditing(null)} />
      <PasteDialog open={pasting} onClose={() => setPasting(false)} stackId={stackId} stackName={name} />
      <RenameDialog open={renaming} onClose={() => setRenaming(false)} name={name} onSave={(n) => renameStack(stackId, n)} />
      <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete this stack?">
        <p className="text-muted">
          "{name}" and its {cards.length} {cards.length === 1 ? 'card' : 'cards'} will be removed from this browser. This can't be undone. Export a CSV first if you might want them back.
        </p>
        <div className="mt-6 flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={() => setConfirmDelete(false)}>
            Keep it
          </Button>
          <Button
            variant="danger"
            className="flex-1"
            onClick={() => {
              deleteStack(stackId)
              navigate('/app')
              toast(`Deleted "${name}".`)
            }}
          >
            Delete stack
          </Button>
        </div>
      </Dialog>
    </div>
  )
}

function MenuItem({ icon, children, onClick, danger }: { icon: React.ReactNode; children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button role="menuitem" onClick={onClick} className={`tap flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left text-sm font-bold hover:bg-fg/6 ${danger ? 'text-danger-text' : ''}`}>
      {icon}
      {children}
    </button>
  )
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} className="tap grid size-10 place-items-center rounded-full text-muted hover:bg-fg/8 hover:text-fg">
      {children}
    </button>
  )
}

function EditCardDialog({ card, onClose }: { card: Card | null; onClose: () => void }) {
  const updateCard = useStore((s) => s.updateCard)
  const stacks = useStore((s) => s.stacks)
  const [q, setQ] = useState('')
  const [a, setA] = useState('')
  const [stackId, setStackId] = useState('')
  const [shownFor, setShownFor] = useState<string | null>(null)
  if (card && shownFor !== card.id) {
    setShownFor(card.id)
    setQ(card.question)
    setA(card.answer)
    setStackId(card.stackId)
  }
  return (
    <Dialog
      open={!!card}
      onClose={() => {
        setShownFor(null)
        onClose()
      }}
      title="Edit card"
    >
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!card) return
          updateCard(card.id, { question: q, answer: a, stackId })
          setShownFor(null)
          onClose()
        }}
      >
        <Field label="Question">
          <textarea rows={3} className={`${inputClass} resize-none`} value={q} onChange={(e) => setQ(e.target.value)} />
        </Field>
        <Field label="Answer">
          <textarea rows={3} className={`${inputClass} resize-none`} value={a} onChange={(e) => setA(e.target.value)} />
        </Field>
        {Object.keys(stacks).length > 1 && (
          <Field label="Stack">
            <select className={inputClass} value={stackId} onChange={(e) => setStackId(e.target.value)}>
              {Object.values(stacks).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Button type="submit" size="lg" disabled={!q.trim() || !a.trim()}>
          Save card
        </Button>
      </form>
    </Dialog>
  )
}

function PasteDialog({ open, onClose, stackId, stackName }: { open: boolean; onClose: () => void; stackId: string; stackName: string }) {
  const addCards = useStore((s) => s.addCards)
  const [text, setText] = useState('')
  const parsed = useMemo(() => parsePaste(text), [text])
  return (
    <Dialog open={open} onClose={onClose} title="Paste a list" wide>
      <p className="-mt-2 mb-4 text-muted">
        One card per line: <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[13px]">question :: answer</code>. A tab works too, so you can paste two columns from a spreadsheet.
      </p>
      <textarea
        rows={8}
        className={`${inputClass} font-mono text-sm`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={'What is the powerhouse of the cell? :: The mitochondria\nto remember :: recordar'}
        autoFocus
      />
      {text.trim() && (
        <div className="mt-3 text-sm">
          <p className="font-bold">
            {parsed.rows.length} {parsed.rows.length === 1 ? 'card' : 'cards'} ready for {stackName}.
          </p>
          {parsed.errors.slice(0, 4).map((e) => (
            <p key={e} className="text-danger-text">
              {e}
            </p>
          ))}
          {parsed.errors.length > 4 && <p className="text-danger-text">And {parsed.errors.length - 4} more lines to fix.</p>}
        </div>
      )}
      <Button
        size="lg"
        className="mt-5 w-full"
        disabled={!parsed.rows.length}
        onClick={() => {
          const r = addCards(stackId, parsed.rows)
          toast(`${r.added} ${r.added === 1 ? 'card' : 'cards'} added to ${stackName}.${r.skipped ? ` ${r.skipped} ${r.skipped === 1 ? 'duplicate' : 'duplicates'} skipped.` : ''}`)
          setText('')
          onClose()
        }}
      >
        Add {parsed.rows.length || ''} {parsed.rows.length === 1 ? 'card' : 'cards'}
      </Button>
    </Dialog>
  )
}

function RenameDialog({ open, onClose, name, onSave }: { open: boolean; onClose: () => void; name: string; onSave: (n: string) => void }) {
  const [value, setValue] = useState(name)
  const [wasOpen, setWasOpen] = useState(false)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setValue(name)
  }
  return (
    <Dialog open={open} onClose={onClose} title="Rename stack">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!value.trim()) return
          onSave(value)
          onClose()
        }}
      >
        <Field label="Name">
          <input className={inputClass} value={value} onChange={(e) => setValue(e.target.value)} maxLength={80} autoFocus />
        </Field>
        <Button type="submit" size="lg" className="mt-6 w-full" disabled={!value.trim()}>
          Save
        </Button>
      </form>
    </Dialog>
  )
}
