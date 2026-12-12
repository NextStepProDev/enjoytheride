/**
 * The two languages of the site — one list for routing, the panel's content
 * localisation (`payload.config.ts`) and the dictionaries.
 *
 * Polish is the default and lives at the root (`/`, `/wyjazdy/…`); English
 * lives under `/en`. Pure: no Next or Payload import, so `node --test` can
 * load it, and so can `proxy.ts`.
 */
export const LOCALES = ['pl', 'en'] as const

export type Locale = (typeof LOCALES)[number]

export const DEFAULT_LOCALE: Locale = 'pl'

export function hasLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value)
}

/** The language's name in its own language — the panel's switch, the site's link. */
export const LOCALE_LABEL: Record<Locale, string> = { pl: 'Polski', en: 'English' }

/** `<html lang>` and Open Graph's `og:locale` for each language. */
export const OG_LOCALE: Record<Locale, string> = { pl: 'pl_PL', en: 'en_GB' }

/**
 * The public address of `path` in `locale`: Polish without a prefix, English
 * under `/en`. `path` is the address INSIDE a language ("/", "/kontakt").
 */
export function localePath(locale: Locale, path = '/'): string {
  const clean = path.startsWith('/') ? path : `/${path}`
  if (locale === DEFAULT_LOCALE) return clean
  return clean === '/' ? `/${locale}` : `/${locale}${clean}`
}
