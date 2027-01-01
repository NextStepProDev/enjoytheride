import path from 'path'
import { fileURLToPath } from 'url'

import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

/**
 * The Content-Security-Policy for the PUBLIC SITE — set here, NOT in nginx:
 * the panel needs a looser one, and only the app knows which routes are the
 * panel. A header sent from both places reaches the browser twice.
 *
 *  • 'unsafe-inline' in script-src — Next injects hydration data without a nonce;
 *  • 'unsafe-inline' in style-src — Tailwind and next/font;
 *  • 'unsafe-eval' ONLY in dev — React's dev build calls eval() for stacks.
 *
 * ⚠️ Payload's code editor (monaco) loads from cdn.jsdelivr.net, which this
 * policy forbids. No collection has a `code`/`json` field, so it never starts;
 * adding one means a decision (abcwspinania rule 19).
 */
const DEV = process.env.NODE_ENV !== 'production'

// Files from public/ (the logo, fixed photos) Next serves with `max-age=0`, so
// the browser would ask about every one on every visit. A week + a day of
// serving the old copy while revalidating. Deliberately NO `immutable`: the
// names carry no hash — a file replaced under the same name would stay
// invisible for a week at least. Change a file, change its name.
// Set HERE only (abcwspinania set it in nginx too): one source, one header.
const STATIC_MEDIA_CACHE = 'public, max-age=604800, stale-while-revalidate=86400'

const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${DEV ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ')

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  // Next guesses a page's structure from its address. Polish addresses carry no
  // language prefix, so from /en it took `/wyjazdy` for the home page of a
  // language called "wyjazdy", got a 404 for that and asked again at once,
  // without end: four English pages (trips, why us, FAQ, about) kept
  // requesting their Polish pair for as long as they stayed open (found
  // 23.12.2026, Next 16.5.3). On every Next upgrade: open /en/trips with the
  // network tab — some 50 requests, then silence.
  experimental: {
    optimisticRouting: false,
    // No upgrade reminders for AI tools: `next dev` wrote them into AGENTS.md.
    // Holes in Next are caught by `npm run audit` and Dependabot.
    agentUpgrade: false,
  },
  async headers() {
    return [
      { source: '/images/:path*', headers: [{ key: 'Cache-Control', value: STATIC_MEDIA_CACHE }] },
      { source: '/logo/:path*', headers: [{ key: 'Cache-Control', value: STATIC_MEDIA_CACHE }] },
      {
        // Everything EXCEPT the panel and the API.
        source: '/((?!admin|api/).*)',
        headers: [{ key: 'Content-Security-Policy', value: CSP }],
      },
    ]
  },
  // Opening the dev site by IP or from a phone on the home Wi-Fi is a
  // different origin for Next — without this, client components never come
  // alive there. `next dev` only.
  allowedDevOrigins: ['127.0.0.1', '192.168.*.*'],
  turbopack: {
    root: path.resolve(dirname),
  },
  images: {
    // ⚠️ EVERY upload collection needs its entry here (Payload serves files at
    // /api/<slug>/file/**). An address outside this list makes `next/image`
    // THROW — the page returns 500, and only once a real file exists, so lint,
    // tests and build all pass (abcwspinania, 23.09.2026). An upload
    // collection also needs its nginx `location` block (cache); folders of
    // public/ get theirs from STATIC_MEDIA_CACHE above instead.
    localPatterns: [
      { pathname: '/api/media/file/**' },
      { pathname: '/api/gallery-photos/file/**' },
      { pathname: '/images/**' },
      { pathname: '/logo/**' },
    ],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
}

const withPayloadConfig = withPayload(nextConfig, { devBundleServerPackages: false })

/**
 * `withPayload` adds `Accept-CH` / `Critical-CH` to EVERY address for the
 * panel's colour scheme. On the site `Critical-CH` makes Chrome request each
 * page twice on a first visit (abcwspinania audit, 25.10.2026: a 600 ms
 * "redirect" in Lighthouse). Narrowed to /admin. On every Payload upgrade:
 * `curl -sI localhost:3000/ | grep -i critical-ch` must be empty.
 */
const payloadHeaders = withPayloadConfig.headers
withPayloadConfig.headers = async () =>
  (payloadHeaders ? await payloadHeaders() : []).map((rule) =>
    rule.source === '/:path*' && rule.headers.some((h) => h.key === 'Critical-CH')
      ? { ...rule, source: '/admin/:path*' }
      : rule,
  )

export default withPayloadConfig
