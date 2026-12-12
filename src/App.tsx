import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { Toaster } from 'sonner'
import { ShuffleLoader, withMinLoop } from './components/ShuffleLoader'
import { AppShell } from './components/AppShell'
import { trackPage } from './lib/analytics'
import { useTheme } from './lib/hooks'
import { whenSplashDone } from './lib/splash'
import { titleFor } from './seo/routes'
import { useStore } from './lib/store'

const pages = {
  home: () => import('./pages/Home'),
  stack: () => import('./pages/StackPage'),
  review: () => import('./pages/Review'),
  importer: () => import('./pages/ImportPage'),
  settings: () => import('./pages/Settings'),
  wrapped: () => import('./pages/Wrapped'),
  share: () => import('./pages/SharePage'),
  privacy: () => import('./pages/Privacy'),
  notFound: () => import('./pages/NotFound'),
}
const Home = lazy(withMinLoop(() => pages.home().then((m) => ({ default: m.Home }))))
const StackPage = lazy(withMinLoop(() => pages.stack().then((m) => ({ default: m.StackPage }))))
const Review = lazy(withMinLoop(() => pages.review().then((m) => ({ default: m.Review }))))
const ImportPage = lazy(withMinLoop(() => pages.importer().then((m) => ({ default: m.ImportPage }))))
const Settings = lazy(withMinLoop(() => pages.settings().then((m) => ({ default: m.Settings }))))
const Wrapped = lazy(withMinLoop(() => pages.wrapped().then((m) => ({ default: m.Wrapped }))))
const SharePage = lazy(withMinLoop(() => pages.share().then((m) => ({ default: m.SharePage }))))
const Privacy = lazy(withMinLoop(() => pages.privacy().then((m) => ({ default: m.Privacy }))))
const NotFound = lazy(withMinLoop(() => pages.notFound().then((m) => ({ default: m.NotFound }))))

// warm every screen once the splash is gone, so later route changes rarely need the loader
whenSplashDone().then(() => setTimeout(() => Object.values(pages).forEach((load) => load().catch(() => {})), 400))

function RouteEffects() {
  const { pathname } = useLocation()
  const stackId = pathname.match(/^\/stacks\/([^/]+)/)?.[1]
  const stackName = useStore((s) => (stackId ? s.stacks[stackId]?.name : undefined))
  useEffect(() => {
    document.title = titleFor(pathname, stackName)
  }, [pathname, stackName])
  useEffect(() => {
    trackPage(pathname)
    window.scrollTo({ top: 0 })
  }, [pathname])
  return null
}

function LegacyApp() {
  const { pathname, search, hash } = useLocation()
  return <Navigate to={(pathname.replace(/^\/app/, '') || '/') + search + hash} replace />
}

export function App() {
  useTheme()
  return (
    <BrowserRouter>
      <RouteEffects />
      <Suspense fallback={<ShuffleLoader />}>
        <Routes>
          {/* one site: the app is the home page; first-time visitors get the welcome there */}
          <Route element={<AppShell />}>
            <Route index element={<Home />} />
            <Route path="stacks/:id" element={<StackPage />} />
            <Route path="import" element={<ImportPage />} />
            <Route path="settings" element={<Settings />} />
            <Route path="wrapped" element={<Wrapped />} />
            <Route path="privacy" element={<Privacy />} />
            <Route path="share" element={<SharePage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path="/review" element={<Review />} />
          {/* the app used to live under /app: keep old bookmarks working */}
          <Route path="/app/*" element={<LegacyApp />} />
        </Routes>
      </Suspense>
      <Toaster
        position="bottom-center"
        offset={88}
        mobileOffset={{ bottom: 92 }}
        toastOptions={{
          unstyled: true,
          classNames: {
            toast: 'flex w-[min(92vw,380px)] items-center gap-3 rounded-[14px] bg-ink px-4 py-3.5 text-[15px] font-semibold text-white shadow-[0_3px_0_rgba(0,0,0,.35)] dark:bg-[#f1f3ff] dark:text-ink',
            title: 'flex-1',
            description: 'text-white/70 dark:text-ink/70 text-sm font-normal',
            actionButton: 'font-mono text-xs font-medium text-almost dark:text-ballpoint hover:underline px-1',
            cancelButton: 'font-mono text-xs text-white/60',
          },
        }}
      />
    </BrowserRouter>
  )
}
