import { ACCOUNT_PRIVACY_URL, SYNC_CONFIGURED } from '../lib/sync/status'

const link = 'font-bold text-accent-text hover:underline'

/** the one place that says what happens to people's data; used by /privacy and Settings */
export function PrivacyPoints() {
  return (
    <ul className="grid gap-4 text-[15px] leading-relaxed">
      {SYNC_CONFIGURED ? (
        <>
          <Point title="Signed out, your cards stay in this browser.">
            Stacks, cards, review history, streak and settings are saved in this browser's local storage on this device. You don't need an account, and while you're signed out none of it is uploaded anywhere: remember doesn't even contact the sync service. Clearing your browser's site data, or "Delete everything" in Settings, removes it for good.
          </Point>
          <Point title="Sync is optional.">
            Signing in is optional. If you sign in to sync (in Settings), your stacks, cards and review history are also stored with your praneeth-rdy account, so your devices can share them. Settings such as theme and haptics stay on each device. Signing out stops syncing and keeps the copy in this browser. You can delete the account copy any time from your account page. See the{' '}
            <a className={link} href={ACCOUNT_PRIVACY_URL}>
              account privacy page
            </a>
            .
          </Point>
          <Point title="Backups are up to you.">A JSON backup or CSV export is a file saved to your device. Without sync, that's how you move your cards: export a backup here and import it there.</Point>
        </>
      ) : (
        <>
          <Point title="Your cards stay in this browser.">
            Stacks, cards, review history, streak and settings are saved in this browser's local storage on this device. There is no account and no remember server, so none of it is uploaded anywhere. Clearing your browser's site data, or "Delete everything" in Settings, removes it for good.
          </Point>
          <Point title="Moving them is up to you.">
            A JSON backup or CSV export is a file saved to your device. Nothing is synced between devices: to move your cards, export a backup here and import it there.
          </Point>
        </>
      )}
      <Point title="Share links carry the cards, not your progress.">
        When you share a stack, its questions and answers are packed into the link after the <code className="font-mono text-[13px]">#</code>. Browsers don't send that part to any server, so the cards go straight from link to browser. Anyone who has the link can read those cards, so share it like you'd share the cards themselves.
      </Point>
      {__ANALYTICS__ ? (
        <Point title="Analytics count visits, never your cards.">
          The live site, remember.praneeth-rdy.com, uses Google Analytics 4 to see how many people visit and which screens they open. It receives the screen's name and path (for example "Stack" and /stacks/:id, never the stack's name), plus what Google Analytics collects with every page view: a random cookie ID, browser, device, screen size, rough location and the site you came from. It never receives stack names, card text, your choices or anything you type. Google signals and ad personalization are turned off. Analytics doesn't load at all in local development or tests.
        </Point>
      ) : (
        <Point title={SYNC_CONFIGURED ? 'No analytics.' : 'No analytics, no cookies.'}>
          This version of remember doesn't load any analytics or tracking scripts{SYNC_CONFIGURED ? '. The only cookie is the sign-in cookie, set by auth.praneeth-rdy.com when you sign in to sync.' : ' and sets no cookies.'}
        </Point>
      )}
      <Point title="Nothing else.">
        Fonts are served from this site, not from Google Fonts. The pages are hosted on GitHub Pages, which, like any web host, receives the usual request details (such as your IP address) when your browser downloads them.
      </Point>
    </ul>
  )
}

function Point({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <li className="relative pl-6">
      <span aria-hidden="true" className="absolute top-2.5 left-0 size-2.5 rounded-full bg-ballpoint dark:bg-[#7d93ff]" />
      <p className="font-bold">{title}</p>
      <p className="mt-1 text-muted">{children}</p>
    </li>
  )
}
