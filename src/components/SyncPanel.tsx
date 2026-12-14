import { useState } from 'react'
import { ACCOUNT_URL, SYNC_CONFIGURED, signInUrl, useSync, type SyncState } from '../lib/sync/status'
import { buttonClass, Button } from './Button'

const link = 'font-bold text-accent-text hover:underline'

const LABEL: Partial<Record<SyncState, [string, string]>> = {
  starting: ['Checking', 'bg-fg/30'],
  syncing: ['Syncing', 'bg-almost'],
  synced: ['Synced', 'bg-nailed'],
  offline: ["Offline · changes will sync when you're back online", 'bg-fg/30'],
  error: ["Couldn't sync, trying again", 'bg-forgot'],
  deleted: ['Sync is off', 'bg-fg/30'],
  'account-deleting': ['Sync is off', 'bg-fg/30'],
}

/** the one place sync shows up: a quiet row in Settings. Hidden when the build has no sync config. */
export function SyncPanel() {
  const { state, email, signOut } = useSync()
  const [leaving, setLeaving] = useState(false)
  if (!SYNC_CONFIGURED) return null

  if (state === 'off')
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold">Sync</span>
          <span className="block text-xs text-muted">Optional. Sign in to keep your cards on all your devices.</span>
        </span>
        <a href={signInUrl()} className={buttonClass('secondary', 'sm')}>
          Sign in to sync
        </a>
      </div>
    )

  const [label, dot] = LABEL[state] ?? ['', 'bg-fg/30']
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold">Sync</span>
          <span className="block truncate text-xs text-muted">{email ? `Signed in as ${email}` : 'Signed in'}</span>
        </span>
        <span className="inline-flex items-center gap-2 font-mono text-xs font-medium text-muted" role="status" aria-live="polite">
          <span aria-hidden="true" className={`size-2 rounded-full ${dot} ${state === 'syncing' ? 'animate-pulse' : ''}`} /> {label}
        </span>
      </div>
      {state === 'deleted' && (
        <p className="text-sm text-muted">
          Sync is off: remember data was deleted from your account. You can restore it from your{' '}
          <a className={link} href={ACCOUNT_URL}>
            account page
          </a>{' '}
          for 30 days.
        </p>
      )}
      {state === 'account-deleting' && (
        <p className="text-sm text-muted">
          Your account is set to be deleted.{' '}
          <a className={link} href={ACCOUNT_URL}>
            Manage it on your account page
          </a>
          .
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {signOut && (
          <Button
            variant="secondary"
            size="sm"
            busy={leaving}
            onClick={async () => {
              setLeaving(true)
              try {
                await signOut()
              } finally {
                setLeaving(false)
              }
            }}
          >
            Sign out
          </Button>
        )}
        <a className={`text-sm ${link}`} href={ACCOUNT_URL}>
          Manage account and data
        </a>
      </div>
      {signOut && <p className="text-xs text-muted">Signing out here signs you out of all praneeth-rdy apps on this device. Your cards stay in this browser.</p>}
    </div>
  )
}
