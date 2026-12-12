import { headers } from 'next/headers'

import { NotFoundContent } from '@/components/NotFoundContent'
import { DEFAULT_LOCALE, hasLocale } from '@/i18n/config'

/**
 * 404 for unknown addresses, in the visitor's language. The language comes
 * from the header `proxy.ts` sets on every page request (`LOCALE_HEADER`,
 * spelled out — importing the proxy would pull it into the page bundle).
 * Safe to be dynamic here: this segment is rendered on demand anyway.
 */
export default async function NotFound() {
  const requested = (await headers()).get('x-site-locale') ?? ''
  return <NotFoundContent lang={hasLocale(requested) ? requested : DEFAULT_LOCALE} />
}
