/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const BASE = process.env.BASE_PATH ?? '/'
// Absolute URL of the deployed site, for canonical and Open Graph tags (social previews need absolute URLs).
const SITE_URL = (process.env.SITE_URL ?? 'https://remember.praneeth-rdy.com').replace(/\/$/, '') + BASE

const siteUrl = (): Plugin => ({
  name: 'site-url',
  transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', SITE_URL),
})

/*
 * Google Analytics 4, in production builds only. `vite` (dev) never applies it, `E2E=1` builds leave it out,
 * and the loader in index.html also checks the hostname, so a local `vite preview` never loads it either.
 * Property remember.praneeth-rdy.com, stream "remember web" (enhanced measurement off).
 * Override with GA_ID=G-XXXX at build time, or GA_ID= (empty) to build without it.
 */
const GA_ID = process.env.E2E ? '' : (process.env.GA_ID ?? 'G-3XRYXGMJ27')
const PROD_HOST = new URL(SITE_URL).hostname
const analytics = (): Plugin => ({
  name: 'google-analytics',
  apply: 'build',
  transformIndexHtml() {
    if (!GA_ON) return []
    // Page views are sent by the app (src/lib/analytics.ts) with the path only and a generic title,
    // so stack names, card text and share-link fragments never reach Google.
    const boot = `if(location.hostname===${JSON.stringify(PROD_HOST)}){window.__GA_ID=${JSON.stringify(GA_ID)};window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag('js',new Date());gtag('config',${JSON.stringify(GA_ID)},{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false});var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+${JSON.stringify(GA_ID)};document.head.appendChild(s)}`
    return [{ tag: 'script', injectTo: 'head', children: boot }]
  },
})

const GA_ON = /^G-[A-Z0-9]+$/.test(GA_ID)
const PRIVACY = {
  title: 'Privacy · remember',
  description: GA_ON
    ? 'Your stacks and cards never leave your browser. remember has no accounts and no server; Google Analytics counts page visits on the live site and never sees your cards.'
    : 'Your stacks and cards never leave your browser. remember has no accounts, no server and no analytics.',
}

/*
 * GitHub Pages has no rewrites: it serves 404.html for unknown paths, so ship the app shell as 404.html
 * too and deep links like /app/stacks/:id survive a refresh. 404.html stays out of search results.
 * /privacy gets its own prerendered copy so it is served with a 200 and can be indexed. Also writes sitemap.xml.
 */
const pagesSpaFallback = (): Plugin => {
  let outDir = 'dist'
  return {
    name: 'pages-spa-fallback',
    apply: 'build',
    configResolved(c) {
      outDir = resolve(c.root, c.build.outDir)
    },
    closeBundle() {
      const html = readFileSync(resolve(outDir, 'index.html'), 'utf8')
      const fallback = html
        .replace(/<meta name="robots"[^>]*>/, '<meta name="robots" content="noindex, follow" />')
        .replace(/<link rel="canonical"[^>]*>\s*/, '')
        .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/, '')
      writeFileSync(resolve(outDir, '404.html'), fallback)

      const privacyUrl = `${SITE_URL}privacy/`
      const privacy = html
        .replace(/<title>[^<]*<\/title>/, `<title>${PRIVACY.title}</title>`)
        .replaceAll(/(<meta (?:name|property)="(?:description|og:description|twitter:description)" content=")[^"]*"/g, `$1${PRIVACY.description}"`)
        .replaceAll(/(<meta (?:property|name)="(?:og:title|twitter:title)" content=")[^"]*"/g, `$1${PRIVACY.title}"`)
        .replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${privacyUrl}" />`)
        .replace(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${privacyUrl}" />`)
        .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/, '')
      mkdirSync(resolve(outDir, 'privacy'), { recursive: true })
      writeFileSync(resolve(outDir, 'privacy/index.html'), privacy)

      const today = new Date().toISOString().slice(0, 10)
      writeFileSync(
        resolve(outDir, 'sitemap.xml'),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE_URL}</loc><lastmod>${today}</lastmod><priority>1.0</priority></url>\n  <url><loc>${privacyUrl}</loc><lastmod>${today}</lastmod><priority>0.3</priority></url>\n</urlset>\n`,
      )
    },
  }
}

// Served from the root of remember.praneeth-rdy.com (public/CNAME). Set BASE_PATH to host it under a path.
export default defineConfig({
  base: BASE,
  plugins: [react(), tailwindcss(), siteUrl(), analytics(), pagesSpaFallback()],
  // lets the privacy text say exactly what this build does (only production builds can include analytics)
  define: { __ANALYTICS__: JSON.stringify(process.argv.includes('build') && GA_ON) },
  test: { environment: 'jsdom', include: ['tests/**/*.test.ts'] },
})
