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
  async headers() {
    return [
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
    // tests and build all pass (abcwspinania, 23.09.2026). Add the matching
    // nginx `location` block at the same time.
    localPatterns: [{ pathname: '/api/media/file/**' }, { pathname: '/images/**' }],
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
