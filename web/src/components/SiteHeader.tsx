import Link from 'next/link'

import { localePath, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { BRAND } from '@/lib/site'
import { ABOUT, CONTACT, FAQ, GALLERY, TRIPS, WHY_US } from '@/lib/seo'

import { LanguageSwitch } from './LanguageSwitch'

/**
 * The menu on every page. A placeholder look until the design arrives.
 * "Zarezerwuj" joins with the booking form (stage 2) — a button that leads
 * nowhere would be worse than none.
 */
export function SiteHeader({ lang }: { lang: Locale }) {
  const t = getDictionary(lang)
  const links = [
    [TRIPS, t.nav.trips],
    [WHY_US, t.nav.whyUs],
    [FAQ, t.nav.faq],
    [ABOUT, t.nav.about],
    [GALLERY, t.nav.gallery],
    [CONTACT, t.nav.contact],
  ] as const

  return (
    <header className="border-b border-neutral-200">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-6 py-4">
        <Link href={localePath(lang)} className="font-semibold">
          {BRAND}
        </Link>
        <nav aria-label={t.nav.label}>
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {links.map(([paths, label]) => (
              <li key={paths.pl}>
                <Link href={localePath(lang, paths[lang])}>{label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <span className="text-sm">
          <LanguageSwitch target={lang === 'pl' ? 'en' : 'pl'} label={t.nav.switchLanguage} />
        </span>
      </div>
    </header>
  )
}
