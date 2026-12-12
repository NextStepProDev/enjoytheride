import { DEFAULT_LOCALE, LOCALES } from './config'

/**
 * What `proxy.ts` does with an incoming path — a pure function so it is
 * tested without a server.
 *
 * Every page lives under `app/(frontend)/[lang]/`, so Next needs the language
 * in the path. Visitors never see `/pl`, though:
 *   - `/en`, `/en/…`  → served as they are;
 *   - `/pl`, `/pl/…`  → 308 to the same address without the prefix, so the
 *                       Polish page has ONE address in the index, not two;
 *   - anything else   → rewritten (invisibly) to `/pl/…`.
 *
 * Panel, API, Next's own files and files with an extension never reach this
 * (the matcher in `proxy.ts`).
 */
export type LocaleRoute =
  | { action: 'next' }
  | { action: 'redirect'; pathname: string }
  | { action: 'rewrite'; pathname: string }

function prefixOf(pathname: string): string | null {
  const first = pathname.split('/')[1] ?? ''
  return (LOCALES as readonly string[]).includes(first) ? first : null
}

export function resolveLocaleRoute(pathname: string): LocaleRoute {
  const prefix = prefixOf(pathname)
  if (prefix === DEFAULT_LOCALE) {
    const rest = pathname.slice(prefix.length + 1)
    return { action: 'redirect', pathname: rest === '' ? '/' : rest }
  }
  if (prefix) return { action: 'next' }
  return {
    action: 'rewrite',
    pathname: pathname === '/' ? `/${DEFAULT_LOCALE}` : `/${DEFAULT_LOCALE}${pathname}`,
  }
}
