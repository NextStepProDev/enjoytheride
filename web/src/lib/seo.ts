import { DEFAULT_LOCALE, LOCALES, localePath, type Locale } from '@/i18n/config'

/** A page's address INSIDE each language — they differ once paths are translated. */
export type LocalizedPaths = Record<Locale, string>

export const HOME: LocalizedPaths = { pl: '/', en: '/' }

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
