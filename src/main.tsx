import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './App'
import { dismissSplash, whenSplashDone } from './lib/splash'
import { initSync } from './lib/sync/status'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// the app has painted under the splash: let the logo build finish, then fade the splash out
requestAnimationFrame(() => requestAnimationFrame(dismissSplash))

// optional account sync: only if this browser holds the shared sign-in cookie (no request otherwise)
whenSplashDone().then(initSync)
