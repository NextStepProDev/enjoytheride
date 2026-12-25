import { DEFAULT_LOCALE, hasLocale, LOCALES, localePath, type Locale } from '@/i18n/config'

/** A page's address INSIDE each language — they differ once paths are translated. */
export type LocalizedPaths = Record<Locale, string>

export const HOME: LocalizedPaths = { pl: '/', en: '/' }

/**
 * Where the unsubscribe header of a booking email leads (`/o-mailach/wypisz`
 * redirects here). Not in the sitemap and not indexed: nobody looks for it.
 */
export const SERVICE_EMAILS: LocalizedPaths = { pl: '/o-mailach', en: '/about-emails' }

/**
 * The two newsletter pages behind the links in its emails (a token in the
 * query). Not in `TRANSLATED_PAGES`: noindex, and the language switch would
 * drop the token — the email's language already chose the page.
 */
export const NEWSLETTER_CONFIRM: LocalizedPaths = {
  pl: '/newsletter/potwierdz',
  en: '/newsletter/confirm',
}
export const NEWSLETTER_UNSUBSCRIBE: LocalizedPaths = {
  pl: '/newsletter/wypisz',
  en: '/newsletter/unsubscribe',
}

/**
 * The trip list; a trip's page is `<TRIPS>/<slug>` in each language (the
 * slug itself is not translated) — `tripPaths()`.
 */
export const TRIPS: LocalizedPaths = { pl: '/wyjazdy', en: '/trips' }

export function tripPaths(slug: string): LocalizedPaths {
  return { pl: `${TRIPS.pl}/${slug}`, en: `${TRIPS.en}/${slug}` }
}

/**
 * The trips one can book now, each leading to its form: where the header's
 * "Zapisz się" sends a visitor who has not chosen a trip. Not in
 * `TRANSLATED_PAGES`: noindex, so not in the sitemap either.
 */
export const BOOKING: LocalizedPaths = { pl: '/zapisy', en: '/book' }

/** A trip's booking form (stage 2) — not in the sitemap (noindex). */
export function bookingPaths(slug: string): LocalizedPaths {
  return { pl: `${TRIPS.pl}/${slug}/zapis`, en: `${TRIPS.en}/${slug}/book` }
}

const BOOKING_SEGMENT: LocalizedPaths = { pl: 'zapis', en: 'book' }

// Pages whose content Agata writes in the panel (`globals/`). The route name
// is translated, so each language has its own folder under `[lang]` — FAQ is
// the one name both languages share.
export const WHY_US: LocalizedPaths = { pl: '/dlaczego-z-nami', en: '/why-us' }
export const FAQ: LocalizedPaths = { pl: '/faq', en: '/faq' }
export const ABOUT: LocalizedPaths = { pl: '/o-nas', en: '/about' }
export const GALLERY: LocalizedPaths = { pl: '/galeria', en: '/gallery' }
export const CONTACT: LocalizedPaths = { pl: '/kontakt', en: '/contact' }

// The organiser's documents, linked from the footer. The privacy policy is
// NOT here: it describes what the code does, so it lives in code (stage 4,
// as in abcwspinania).
export const TERMS_OF_PARTICIPATION: LocalizedPaths = {
  pl: '/ogolne-warunki-uczestnictwa',
  en: '/terms-of-participation',
}
export const FINANCIAL_GUARANTEE: LocalizedPaths = {
  pl: '/zabezpieczenie-finansowe',
  en: '/financial-guarantee',
}
export const STANDARD_INFORMATION_FORM: LocalizedPaths = {
  pl: '/standardowy-formularz-informacyjny',
  en: '/standard-information-form',
}
export const TERMS_OF_SERVICE: LocalizedPaths = { pl: '/regulamin', en: '/terms-of-service' }
export const PRIVACY_POLICY: LocalizedPaths = {
  pl: '/polityka-prywatnosci',
  en: '/privacy-policy',
}

/**
 * Every page that exists in both languages — the sitemap, and the language
 * switch, which leads to the SAME page in the other language. A new page
 * goes here.
 */
export const TRANSLATED_PAGES: LocalizedPaths[] = [
  HOME,
  TRIPS,
  WHY_US,
  FAQ,
  ABOUT,
  GALLERY,
  CONTACT,
  TERMS_OF_PARTICIPATION,
  FINANCIAL_GUARANTEE,
  STANDARD_INFORMATION_FORM,
  TERMS_OF_SERVICE,
  PRIVACY_POLICY,
  SERVICE_EMAILS,
]

/**
 * The address the visitor sees. On the server `usePathname()` returns the
 * proxy's rewrite (`/pl/wyjazdy`), in the browser the visible one
 * (`/wyjazdy`) — compare against this, or a mark set on one side is missing
 * on the other (and hydration disagrees).
 */
export function visiblePath(pathname: string): string {
  if (pathname === `/${DEFAULT_LOCALE}`) return '/'
  return pathname.startsWith(`/${DEFAULT_LOCALE}/`)
    ? pathname.slice(DEFAULT_LOCALE.length + 1)
    : pathname
}

/** An address as the site knows it: its language, the page inside it, and the trip, if it is one's. */
function readPath(pathname: string) {
  const segments = pathname.split('/')
  const prefix = segments[1] ?? ''
  const lang: Locale = hasLocale(prefix) ? prefix : DEFAULT_LOCALE
  const rest = hasLocale(prefix) ? `/${segments.slice(2).join('/')}` : pathname
  const inside = rest.length > 1 ? rest.replace(/\/$/, '') : '/'
  const trip = inside.match(new RegExp(`^${TRIPS[lang]}/([a-z0-9-]+)(/${BOOKING_SEGMENT[lang]})?$`))
  return { lang, inside, slug: trip?.[1] ?? null, form: Boolean(trip?.[2]) }
}

/**
 * Where the header's "Zapisz się" leads from `pathname`. `choose`: the list of
 * trips, null where the visitor is booking already — on the list and on a form,
 * whose half-filled fields a click would lose. `trip`: on a trip's page, its
 * form; the page itself says whether it can be booked (`data-bookable`), because
 * an address cannot tell a finished trip, or one that does not exist.
 */
export function bookingTargets(pathname: string): { choose: string | null; trip: string | null } {
  const { lang, inside, slug, form } = readPath(pathname)
  return {
    choose: form || inside === BOOKING[lang] ? null : localePath(lang, BOOKING[lang]),
    trip: slug && !form ? localePath(lang, bookingPaths(slug)[lang]) : null,
  }
}

/**
 * Where the language switch leads from `pathname` (the address in the
 * browser): the same page in `target`, or the target's home page when the
 * page is not translated (a 404). A trip's page leads to the same trip — the
 * slug is shared. A trip not yet translated answers 404 there: the switch
 * sits in the layout and cannot know (its `hreflang` pair is left out instead).
 * A `/pl` prefix is tolerated — the proxy rewrites Polish addresses to it
 * internally.
 */
export function translatedPath(pathname: string, target: Locale): string {
  const { lang, inside, slug, form } = readPath(pathname)
  const page = [...TRANSLATED_PAGES, BOOKING].find((paths) => paths[lang] === inside)
  if (page) return localePath(target, page[target])
  if (!slug) return localePath(target, '/')
  return localePath(target, (form ? bookingPaths : tripPaths)(slug)[target])
}

/**
 * `canonical` + `hreflang` alternates for a page that exists in both
 * languages. Without hreflang Google treats /en as a duplicate of the Polish
 * page, or shows the wrong one to the wrong country. Relative — `metadataBase`
 * in the layout expands them.
 */
export function alternates(
  current: Locale,
  paths: LocalizedPaths,
  available: readonly Locale[] = LOCALES,
) {
  // A language the page does not exist in (a trip not yet translated) gets
  // no pair: hreflang pointing at a 404 is an error in Search Console.
  const languages = Object.fromEntries(
    available.map((locale) => [locale, localePath(locale, paths[locale])]),
  )
  return {
    canonical: localePath(current, paths[current]),
    languages: available.includes(DEFAULT_LOCALE)
      ? { ...languages, 'x-default': localePath(DEFAULT_LOCALE, paths[DEFAULT_LOCALE]) }
      : languages,
  }
}
