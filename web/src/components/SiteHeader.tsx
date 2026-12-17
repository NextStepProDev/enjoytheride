import Link from 'next/link'

import { localePath, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { BRAND } from '@/lib/site'
import { ABOUT, CONTACT, FAQ, GALLERY, TRIPS, WHY_US } from '@/lib/seo'

import { HeaderNav } from './HeaderNav'
import { LanguageSwitch } from './LanguageSwitch'

/**
 * The menu on every page (design 17.12.2026). Every item is its own page —
 * the panel edits them — not an anchor on the home page.
 *
 * The brand is a wordmark until Agata's logo arrives.
 * "Zarezerwuj" joins with the booking form (stage 2) — a button that leads
 * nowhere would be worse than none.
 */
export function SiteHeader({ lang }: { lang: Locale }) {
  const t = getDictionary(lang)
  const links = (
    [
      [TRIPS, t.nav.trips],
      [WHY_US, t.nav.whyUs],
      [FAQ, t.nav.faq],
      [ABOUT, t.nav.about],
      [GALLERY, t.nav.gallery],
      [CONTACT, t.nav.contact],
    ] as const
  ).map(([paths, label]) => ({ href: localePath(lang, paths[lang]), label }))

  return (
    <header className="relative z-10 border-b border-line bg-bg">
      <div className="mx-auto flex h-20 max-w-7xl items-center gap-4 px-5 sm:px-8 xl:px-12">
        <Link
          href={localePath(lang)}
          className="flex min-h-11 shrink-0 items-center font-display text-xl font-bold tracking-tight"
        >
          {BRAND}
        </Link>
        <HeaderNav
          links={links}
          label={t.nav.label}
          menuLabels={{ open: t.nav.openMenu, close: t.nav.closeMenu }}
          languageSwitch={
            <LanguageSwitch target={lang === 'pl' ? 'en' : 'pl'} label={t.nav.switchLanguage} />
          }
        />
      </div>
    </header>
  )
}
