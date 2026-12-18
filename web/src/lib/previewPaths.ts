import { hasLocale, localePath, type Locale } from '@/i18n/config'
import { ABOUT, CONTACT, FAQ, HOME, tripPaths, WHY_US, type LocalizedPaths } from '@/lib/seo'

/**
 * Draft preview — the pure part (no Payload import, so `node --test` runs it).
 *
 * The panel's "Podgląd" button on a trip (`?slug=`) or on a content page
 * (`?page=`) opens `PREVIEW_ROUTE` with the language being edited. The route
 * (`app/(frontend)/api/draft-preview`) checks the panel session, turns on
 * Next's draft mode and redirects to the page, which then shows the latest
 * draft — to a panel account only (`lib/preview.ts`). Under `/api/`, so the
 * language proxy leaves it alone.
 */
export const PREVIEW_ROUTE = '/api/draft-preview'
export const PREVIEW_EXIT_ROUTE = `${PREVIEW_ROUTE}/exit`

/** The same rule as the `slug` field's `validate` in `collections/Trips.ts`. */
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function isTripSlug(value: unknown): value is string {
  return typeof value === 'string' && SLUG.test(value)
}

/**
 * The content pages with drafts (`globals/`, `versions.drafts`) and their
 * addresses. A global without drafts publishes on save — nothing to preview.
 * The documents (terms etc.) are deliberately not here: their version history
 * is the record of what a participant accepted.
 */
export const PREVIEW_PAGES = {
  'home-page': HOME,
  'why-us-page': WHY_US,
  'faq-page': FAQ,
  'about-page': ABOUT,
  'contact-page': CONTACT,
} satisfies Record<string, LocalizedPaths>

export type PreviewPage = keyof typeof PREVIEW_PAGES

export function isPreviewPage(value: unknown): value is PreviewPage {
  return typeof value === 'string' && Object.hasOwn(PREVIEW_PAGES, value)
}

function languageOf(locale: unknown): Locale {
  return typeof locale === 'string' && hasLocale(locale) ? locale : 'pl'
}

/** What a trip's button opens; null while the trip has no valid slug yet. */
export function tripPreviewUrl(slug: unknown, locale: unknown): string | null {
  if (!isTripSlug(slug)) return null
  return `${PREVIEW_ROUTE}?${new URLSearchParams({ slug, locale: languageOf(locale) })}`
}

/** What a content page's button opens. */
export function pagePreviewUrl(page: PreviewPage, locale: unknown): string {
  return `${PREVIEW_ROUTE}?${new URLSearchParams({ page, locale: languageOf(locale) })}`
}

/** The trip's visible address in `locale` — where the preview lands. */
export function tripPreviewTarget(slug: string, locale: Locale): string {
  return localePath(locale, tripPaths(slug)[locale])
}

/**
 * Where the preview route sends the browser, from its query: a trip
 * (`slug`) or a content page (`page`), in `locale`. Null for anything else —
 * the route answers 400.
 */
export function previewTarget(params: URLSearchParams): string | null {
  const locale = params.get('locale') ?? 'pl'
  if (!hasLocale(locale)) return null
  const slug = params.get('slug')
  const page = params.get('page')
  if (slug !== null && page !== null) return null
  if (isTripSlug(slug)) return tripPreviewTarget(slug, locale)
  if (isPreviewPage(page)) return localePath(locale, PREVIEW_PAGES[page][locale])
  return null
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
