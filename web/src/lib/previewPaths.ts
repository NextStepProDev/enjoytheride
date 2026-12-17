import { hasLocale, localePath, type Locale } from '@/i18n/config'
import { tripPaths } from '@/lib/seo'

/**
 * Draft preview — the pure part (no Payload import, so `node --test` runs it).
 *
 * The panel's "Podgląd" button on a trip opens `PREVIEW_ROUTE` with the slug
 * and the language being edited. The route (`app/(frontend)/api/draft-preview`)
 * checks the panel session, turns on Next's draft mode and redirects to the
 * trip's page, which then shows the latest draft — to a panel account only
 * (`lib/preview.ts`). Under `/api/`, so the language proxy leaves it alone.
 */
export const PREVIEW_ROUTE = '/api/draft-preview'
export const PREVIEW_EXIT_ROUTE = `${PREVIEW_ROUTE}/exit`

/** The same rule as the `slug` field's `validate` in `collections/Trips.ts`. */
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function isTripSlug(value: unknown): value is string {
  return typeof value === 'string' && SLUG.test(value)
}

/** What the panel's button opens; null while the trip has no valid slug yet. */
export function tripPreviewUrl(slug: unknown, locale: unknown): string | null {
  if (!isTripSlug(slug)) return null
  const lang = typeof locale === 'string' && hasLocale(locale) ? locale : 'pl'
  return `${PREVIEW_ROUTE}?${new URLSearchParams({ slug, locale: lang })}`
}

/** The trip's visible address in `locale` — where the preview lands. */
export function tripPreviewTarget(slug: string, locale: Locale): string {
  return localePath(locale, tripPaths(slug)[locale])
}

/**
 * Where "Zakończ podgląd" goes back to: a path on THIS site only. Anything
 * else (`//evil.example`, `/\evil.example`, a full URL) becomes the home
 * page, so the exit link cannot be turned into an open redirect.
 *
 * Only visible ASCII without a backslash, ANYWHERE in the path (an allow
 * list, not a deny list): browsers drop tabs and newlines while parsing a
 * URL, so `/\t/x` reaches them as `//x` — another host; and a header takes
 * bytes only, so a control character or a raw "ą" made `Response` throw (a
 * 500). Our own paths are plain ASCII.
 */
const SAFE_PATH = /^\/[\x21-\x5b\x5d-\x7e]*$/

export function safeReturnPath(value: unknown): string {
  if (typeof value !== 'string' || value.startsWith('//')) return '/'
  return SAFE_PATH.test(value) ? value : '/'
}

/** The exit link for the page at `path`. */
export function previewExitUrl(path: string): string {
  return `${PREVIEW_EXIT_ROUTE}?${new URLSearchParams({ to: safeReturnPath(path) })}`
}
