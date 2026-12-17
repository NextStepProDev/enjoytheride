import { headers } from 'next/headers'

import { NotFoundContent } from '@/components/NotFoundContent'
import { DEFAULT_LOCALE, hasLocale } from '@/i18n/config'

/**
 * 404 of a trip's page, in the visitor's language: `not-found.tsx` gets no
 * `params`, so the language comes from the header `proxy.ts` sets
 * (`LOCALE_HEADER`, spelled out — importing the proxy would pull it into the
 * page bundle), as `[...rest]/not-found.tsx` does.
 *
 * ⚠️ Works ONLY because a trip's page is dynamic (`tripRoute`). With the page
 * ISR, `headers()` here turned every unknown trip into a 500 "Page changed
 * from static to dynamic at runtime" — on the standalone server only, not in
 * `next dev` (measured 17.12.2026, Next 16.5.1).
 */
export async function TripNotFound() {
  const requested = (await headers()).get('x-site-locale') ?? ''
  return <NotFoundContent lang={hasLocale(requested) ? requested : DEFAULT_LOCALE} />
}
