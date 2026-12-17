import { DEFAULT_LOCALE, hasLocale, LOCALES, localePath, type Locale } from '@/i18n/config'

/** A page's address INSIDE each language — they differ once paths are translated. */
export type LocalizedPaths = Record<Locale, string>

export const HOME: LocalizedPaths = { pl: '/', en: '/' }

/**
 * Where the unsubscribe header of a booking email leads (`/o-mailach/wypisz`
 * redirects here). Not in the sitemap and not indexed: nobody looks for it.
 */
export const SERVICE_EMAILS: LocalizedPaths = { pl: '/o-mailach', en: '/about-emails' }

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
export const TERMS_OF_SERVICE: LocalizedPaths = { pl: '/regulamin', en: '/terms-of-service' }

/**
 * Every page that exists in both languages — the sitemap, and the language
 * switch, which leads to the SAME page in the other language. A new page
 * goes here.
 */
export const TRANSLATED_PAGES: LocalizedPaths[] = [
  HOME,
  WHY_US,
  FAQ,
  ABOUT,
  GALLERY,
  CONTACT,
  TERMS_OF_PARTICIPATION,
  FINANCIAL_GUARANTEE,
  TERMS_OF_SERVICE,
  SERVICE_EMAILS,
]

/**
 * Where the language switch leads from `pathname` (the address in the
 * browser): the same page in `target`, or the target's home page when the
 * page is not translated (a 404). A `/pl` prefix is tolerated — the proxy
 * rewrites Polish addresses to it internally.
 */
export function translatedPath(pathname: string, target: Locale): string {
  const segments = pathname.split('/')
  const prefix = segments[1] ?? ''
  const current: Locale = hasLocale(prefix) ? prefix : DEFAULT_LOCALE
  const rest = hasLocale(prefix) ? `/${segments.slice(2).join('/')}` : pathname
  const inside = rest.length > 1 ? rest.replace(/\/$/, '') : '/'
  const page = TRANSLATED_PAGES.find((paths) => paths[current] === inside)
  return localePath(target, page ? page[target] : '/')
}

/**
 * `canonical` + `hreflang` alternates for a page that exists in both
 * languages. Without hreflang Google treats /en as a duplicate of the Polish
 * page, or shows the wrong one to the wrong country. Relative — `metadataBase`
 * in the layout expands them.
 */
export function alternates(current: Locale, paths: LocalizedPaths) {
  const languages = Object.fromEntries(
    LOCALES.map((locale) => [locale, localePath(locale, paths[locale])]),
  )
  return {
    canonical: localePath(current, paths[current]),
    languages: { ...languages, 'x-default': localePath(DEFAULT_LOCALE, paths[DEFAULT_LOCALE]) },
  }
}
