import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './App'
import { dismissSplash } from './lib/splash'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// the app has painted under the splash: let the logo build finish, then fade the splash out
requestAnimationFrame(() => requestAnimationFrame(dismissSplash))
