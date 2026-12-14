import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Download, Monitor, Moon, Sun, Upload } from 'lucide-react'
import { useStore } from '../lib/store'
import { download, toBackup, toCsv } from '../lib/io'
import { dayKey } from '../lib/time'
import type { ThemePref } from '../lib/types'
import { Button } from '../components/Button'
import { Dialog, inputClass } from '../components/Dialog'
import { PrivacyPoints } from '../components/PrivacyContent'
import { ReCard } from '../components/Logo'
import { SyncPanel } from '../components/SyncPanel'
import { syncActive, useSync } from '../lib/sync/status'

export function Settings() {
  const settings = useStore((s) => s.settings)
  const setSettings = useStore((s) => s.setSettings)
  const stacks = useStore((s) => s.stacks)
  const cards = useStore((s) => s.cards)
  const eraseEverything = useStore((s) => s.eraseEverything)
  const [erasing, setErasing] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const cardList = Object.values(cards)
  const canVibrate = typeof navigator !== 'undefined' && 'vibrate' in navigator
  const synced = syncActive(useSync((s) => s.state))
  const where = synced ? 'this browser and your synced account' : 'this browser'

  return (
    <div className="mx-auto max-w-2xl">
      <p className="font-mono text-xs font-medium text-muted">settings</p>
      <h1 className="mt-2 font-display text-[clamp(2rem,6vw,3rem)] leading-[1] font-extrabold tracking-[-0.03em]">Make it yours.</h1>

      <Section title="Look and feel">
        <div>
          <p className="mb-2 text-sm font-bold">Theme</p>
          <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-2 rounded-[16px] bg-surface p-1.5">
            {(
              [
                ['system', 'System', Monitor],
                ['light', 'Light', Sun],
                ['dark', 'Dark', Moon],
              ] as [ThemePref, string, typeof Sun][]
            ).map(([v, label, Icon]) => (
              <button
                key={v}
                role="radio"
                aria-checked={settings.theme === v}
                onClick={() => setSettings({ theme: v })}
                className={`tap flex h-11 items-center justify-center gap-2 rounded-[12px] text-sm font-bold ${settings.theme === v ? 'bg-card text-fg paper' : 'text-muted hover:text-fg'}`}
              >
                <Icon className="size-4" /> {label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">System follows your device's light or dark setting.</p>
        </div>
        <Toggle
          label="Haptics"
          hint={canVibrate ? 'A soft tap when you choose.' : "This browser can't vibrate, so this does nothing here."}
          checked={settings.haptics}
          onChange={(v) => setSettings({ haptics: v })}
        />
      </Section>

      <Section title="Your data">
        <p className="-mt-1 text-sm text-muted">
          <span className="font-mono text-fg">{cardList.length}</span> cards in <span className="font-mono text-fg">{Object.keys(stacks).length}</span> stacks, saved in {synced ? 'this browser and synced to your account' : 'this browser'}.
        </p>
        <SyncPanel />
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            icon={<Download className="size-4" />}
            onClick={() => {
              const s = useStore.getState()
              download(`remember-backup-${dayKey()}.json`, JSON.stringify(toBackup(Object.values(s.stacks), Object.values(s.cards), s.log, s.settings)), 'application/json')
              toast('Backup saved. Keep it somewhere safe.')
            }}
          >
            JSON backup
          </Button>
          <Button variant="secondary" icon={<Download className="size-4" />} disabled={!cardList.length} onClick={() => download(`remember-cards-${dayKey()}.csv`, toCsv(cardList, stacks), 'text/csv;charset=utf-8')}>
            Export CSV
          </Button>
          <Link to="/import" className="tap inline-flex h-11 items-center gap-2 rounded-full px-5 text-[15px] font-bold ring-2 ring-fg/15 ring-inset hover:ring-fg/35">
            <Upload className="size-4" /> Import
          </Link>
        </div>
        <div className="rounded-[16px] p-4 ring-2 ring-forgot/40 ring-inset">
          <p className="font-bold">Delete everything</p>
          <p className="mt-1 text-sm text-muted">Removes every stack, card and your streak from {where}. Export a backup first if you might want them back.</p>
          <Button variant="danger" size="sm" className="mt-3" onClick={() => setErasing(true)} disabled={!Object.keys(stacks).length}>
            Delete everything
          </Button>
        </div>
      </Section>

      <Section title="Data and privacy">
        <PrivacyPoints />
      </Section>

      <div className="mt-12 flex items-center gap-4 text-sm text-muted">
        <ReCard className="h-9" />
        <p>
          remember, right before you forget. Open source under MIT on{' '}
          <a className="font-bold text-accent-text hover:underline" href="https://github.com/praneeth-rdy/re-member" rel="noopener">
            GitHub
          </a>
          .
        </p>
      </div>

      <Dialog open={erasing} onClose={() => setErasing(false)} title="Delete everything?">
        <p className="text-muted">
          This removes all {cardList.length} cards, every stack and your streak from {where}. It can't be undone. Type <b className="text-fg">delete</b> to confirm.
        </p>
        <input className={`${inputClass} mt-4`} value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoFocus aria-label="Type delete to confirm" />
        <Button
          variant="danger"
          size="lg"
          className="mt-5 w-full"
          disabled={confirmText.trim().toLowerCase() !== 'delete'}
          onClick={() => {
            eraseEverything()
            setErasing(false)
            setConfirmText('')
            toast(synced ? 'Everything was deleted, here and from your synced account.' : 'Everything was deleted from this browser.')
          }}
        >
          Delete everything
        </Button>
      </Dialog>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="mb-4 font-display text-xl font-extrabold tracking-tight">{title}</h2>
      <div className="grid gap-5 rounded-[22px] bg-card p-5 ring-2 ring-line ring-inset sm:p-6">{children}</div>
    </section>
  )
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-4">
      <span className="flex-1">
        <span className="block text-sm font-bold">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden="true" className="relative h-8 w-14 rounded-full bg-fg/15 transition-colors peer-checked:bg-ballpoint peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ballpoint after:absolute after:top-1 after:left-1 after:size-6 after:rounded-full after:bg-white after:shadow after:transition-transform after:duration-300 after:[transition-timing-function:cubic-bezier(.34,1.56,.64,1)] peer-checked:after:translate-x-6" />
    </label>
  )
}
