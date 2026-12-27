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
import { SocialIcons } from './SocialLinks'

/**
 * The menu on every page (design 17.12.2026). Every item is its own page —
 * the panel edits them — not an anchor on the home page.
 *
 * The brand is Agata's logo (27.12.2026), the same file as everywhere else on the
 * site: letters in a gradient on white. So the bar is white too, on every page, and
 * the home page's photo begins under it. `unoptimized`: an SVG is served as it is.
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
    <header className="relative z-10 border-b border-line bg-white">
      <div
        className={`${PAGE_FRAME} flex h-(--header-height) items-center gap-4 nav:grid nav:grid-cols-[1fr_auto_1fr]`}
      >
        {/* The grid keeps the menu in the middle whatever is beside it, so it does not
            jump where "Zapisz się" is gone. The whole height of the bar is the link:
            the logo's thin letters leave much empty space, and a pointer just off
            them found nothing to click (19.12.2026). The logo is her file, ground and
            margin included: no padding or colour of ours around it. */}
        <Link
          href={localePath(lang)}
          className="flex shrink-0 origin-left items-center self-stretch justify-self-start select-none"
          draggable={false}
        >
          <Image
            src={LOGO.src}
            width={LOGO.width}
            height={LOGO.height}
            alt={BRAND}
            unoptimized
            loading="eager"
            draggable={false}
            className="h-[calc(var(--header-height)*0.8)] w-auto max-w-none"
          />
        </Link>
        <HeaderNav
          links={links}
          label={t.nav.label}
          menuLabels={{ open: t.nav.openMenu, close: t.nav.closeMenu }}
          bookLabel={t.booking.cta}
          languageSwitch={
            <LanguageSwitch target={lang === 'pl' ? 'en' : 'pl'} label={t.nav.switchLanguage} />
          }
          social={<SocialIcons lang={lang} className="flex" />}
        />
      </div>
    </header>
  )
}
