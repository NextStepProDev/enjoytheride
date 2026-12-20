import { NextResponse, type NextRequest } from 'next/server'

import { DEFAULT_LOCALE } from '@/i18n/config'
import { resolveLocaleRoute } from '@/i18n/routing'

/**
 * Marks a request this proxy has already rewritten to `/pl/…`.
 *
 * Measured 12.12.2026 on the standalone server (Next 16.5.0): the rewritten
 * request passes through the proxy A SECOND TIME, now as `/pl/…` — and the
 * "drop the /pl prefix" redirect sent it back to `/`, a 308 loop on every
 * Polish page. A visitor sending this header only gets the Polish page under
 * `/pl/…`, whose canonical still points at the address without the prefix.
 *
 * ⚠️ The marker is honoured ONLY for `/pl/…`, the address of that second pass
 * (found 20.12.2026): a server action's `redirect()` makes Next fetch the new
 * address with the headers of the action request — marker included — and a
 * blanket "marked, so skip" left `/newsletter/potwierdz?result=confirmed`
 * unrewritten: a 404 for every Polish visitor after the confirm button.
 */
const REWRITTEN = 'x-locale-rewritten'

/**
 * The language of the request, for the one place that gets no `params`:
 * `not-found.tsx`. Without it the 404 under /en spoke Polish.
 */
export const LOCALE_HEADER = 'x-site-locale'

function withLocale(request: NextRequest, locale: string, extra?: string) {
  const headers = new Headers(request.headers)
  headers.set(LOCALE_HEADER, locale)
  if (extra) headers.set(extra, '1')
  return { request: { headers } }
}

/**
 * Language routing: Polish at the root, English under /en, `/pl/…` redirected
 * away. The decision itself is the pure `resolveLocaleRoute` (tested).
 */
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname
  if (request.headers.has(REWRITTEN) && (path === '/pl' || path.startsWith('/pl/'))) {
    return NextResponse.next()
  }
  const route = resolveLocaleRoute(path)
  if (route.action === 'next') {
    const locale = request.nextUrl.pathname.split('/')[1] ?? ''
    return NextResponse.next(withLocale(request, locale))
  }
  const url = request.nextUrl.clone()
  url.pathname = route.pathname
  if (route.action === 'redirect') return NextResponse.redirect(url, 308)
  return NextResponse.rewrite(url, withLocale(request, DEFAULT_LOCALE, REWRITTEN))
}

export const config = {
  // NOT the panel, the API, Next's own files, or anything with a dot in the
  // last segment (robots.txt, sitemap.xml, favicon.ico, images in public/).
  // ⚠️ Server actions are POSTs to the page's own address, so they pass
  // through here too — the rewrite keeps them on the right page.
  matcher: ['/((?!admin$|admin/|api/|_next/|.*\\.[^/]+$).*)'],
}
