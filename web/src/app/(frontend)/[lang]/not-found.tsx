import { NotFoundContent } from '@/components/NotFoundContent'
import { DEFAULT_LOCALE } from '@/i18n/config'

/**
 * The fallback 404 of the [lang] segment. `not-found` gets no `params`, and
 * reading the language from a header HERE would make every page under [lang]
 * dynamic (measured 12.12.2026: the home page went from static to rendered on
 * every request). So this one speaks Polish, and every DYNAMIC segment that
 * calls `notFound()` (unknown addresses in `[...rest]`, later an unknown trip
 * slug) gets its own `not-found.tsx` reading `x-site-locale` — see
 * `[...rest]/not-found.tsx`.
 */
export default function NotFound() {
  return <NotFoundContent lang={DEFAULT_LOCALE} />
}
