'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import type { Locale } from '@/i18n/config'
import { translatedPath } from '@/lib/seo'

/**
 * The link to the same page in the other language (`lib/seo.ts`,
 * `TRANSLATED_PAGES`); to its home page where there is no pair. A LINK, not a
 * button: it leads to another address. Client-side only because the layout
 * does not know which page it wraps.
 */
export function LanguageSwitch({ target, label }: { target: Locale; label: string }) {
  const pathname = usePathname() ?? '/'
  return (
    <Link
      href={translatedPath(pathname, target)}
      hrefLang={target}
      lang={target}
      className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-muted hover:bg-surface hover:text-ink on-photo:text-white on-photo:hover:bg-white/15 on-photo:hover:text-white"
    >
      {label}
    </Link>
  )
}
