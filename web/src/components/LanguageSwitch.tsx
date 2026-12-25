'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import type { Locale } from '@/i18n/config'
import { FLAG } from '@/lib/brandAssets'
import { translatedPath } from '@/lib/seo'

/**
 * The link to the same page in the other language (`lib/seo.ts`,
 * `TRANSLATED_PAGES`); to its home page where there is no pair. A LINK, not a
 * button: it leads to another address. Client-side only because the layout
 * does not know which page it wraps.
 *
 * It shows the flag of the language it leads to (Agata, 25.12.2026, instead of
 * "English"); the language's name stays for screen readers and on hover. The
 * hairline around it is for the Polish flag, whose white half has no edge.
 */
export function LanguageSwitch({ target, label }: { target: Locale; label: string }) {
  const pathname = usePathname() ?? '/'
  return (
    <Link
      href={translatedPath(pathname, target)}
      hrefLang={target}
      lang={target}
      aria-label={label}
      title={label}
      className="inline-flex size-11 items-center justify-center rounded-full hover:bg-surface on-photo:hover:bg-white/15"
    >
      <Image
        src={FLAG[target]}
        width={27}
        height={18}
        alt=""
        unoptimized
        loading="eager"
        className="rounded-[3px] ring-1 ring-ink/25 on-photo:ring-white/50"
      />
    </Link>
  )
}
