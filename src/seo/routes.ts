// One source of truth for page titles and descriptions.
// Used at build time (vite.config.ts writes a real HTML file per route, so deep links return 200
// with the right <title>) and at runtime (document.title follows navigation).
// Only the home page and the privacy page are meant for search results; the other screens hold
// browser-local data.

export const SITE_NAME = 'remember'
export const HOME_TITLE = 'remember · flashcards that come back right before you forget'
export const HOME_DESCRIPTION =
  'remember is a free spaced-repetition flashcard app. Write your own cards, recall, flip, then pick when each card comes back. No account, no AI, and your cards never leave your browser.'

export interface RouteMeta {
  /** path without slashes; '' is home */
  path: string
  title: string
  description: string
  index: boolean
}

export const ROUTES: RouteMeta[] = [
  { path: '', title: HOME_TITLE, description: HOME_DESCRIPTION, index: true },
  {
    path: 'privacy',
    title: 'privacy · remember',
    description: 'Your stacks and cards never leave your browser. remember has no accounts and no server. Here is exactly what is stored, and where.',
    index: true,
  },
  { path: 'review', title: 'review · remember', description: 'Recall, flip, then choose when each card comes back.', index: false },
  { path: 'import', title: 'import · remember', description: 'Paste a list, import a CSV or restore a JSON backup.', index: false },
  { path: 'settings', title: 'settings · remember', description: 'Theme, haptics, backups and your data.', index: false },
  { path: 'wrapped', title: 'wrapped · remember', description: 'Your year in cards.', index: false },
  { path: 'share', title: 'shared stack · remember', description: 'Someone shared a stack of flashcards with you.', index: false },
]

/** the title for a path; stack pages pass their stack's name */
export function titleFor(pathname: string, stackName?: string): string {
  const seg = pathname.replace(/^\/+|\/+$/g, '').split('/')
  if (seg[0] === 'stacks') return stackName ? `${stackName} · remember` : 'stack · remember'
  return ROUTES.find((r) => r.path === seg[0])?.title ?? HOME_TITLE
}
