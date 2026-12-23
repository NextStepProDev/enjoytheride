import Image from 'next/image'
import Link from 'next/link'

import { localePath, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { LOGO } from '@/lib/brandAssets'
import { BRAND } from '@/lib/site'
import { ABOUT, CONTACT, FAQ, GALLERY, TRIPS, WHY_US } from '@/lib/seo'

import { HeaderNav } from './HeaderNav'
import { LanguageSwitch } from './LanguageSwitch'
import { PAGE_FRAME } from './pageFrame'

/**
 * The menu on every page (design 17.12.2026). Every item is its own page —
 * the panel edits them — not an anchor on the home page.
 *
 * The brand is Agata's logo in navy, without its tagline — at header height
 * the tagline would be unreadable. `unoptimized`: an SVG is served as it is.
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
    // `-mb`: its own height, h-20 plus the border — change one, change the other.
    <header className="relative z-10 border-b border-line bg-bg under-header:-mb-[calc(5rem+1px)] on-photo:border-transparent on-photo:bg-transparent on-photo:text-white on-photo:on-hero on-photo:[--focus:white]">
      <div className={`${PAGE_FRAME} flex h-20 items-center gap-4`}>
        {/* The whole height of the bar and a margin to the right is the link:
            the logo's thin letters leave much empty space, and a pointer just
            off the image's box found nothing to click (19.12.2026). */}
        <Link
          href={localePath(lang)}
          className="flex shrink-0 origin-left items-center self-stretch pr-6 select-none"
          draggable={false}
        >
          <Image
            src={LOGO.navy.src}
            width={LOGO.navy.width}
            height={LOGO.navy.height}
            alt={BRAND}
            unoptimized
            priority
            draggable={false}
            className="h-12 w-auto sm:h-14 on-photo:brightness-0 on-photo:invert"
          />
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
