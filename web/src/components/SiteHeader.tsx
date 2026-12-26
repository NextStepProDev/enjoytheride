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
 * The brand is Agata's logo as she had it drawn, tagline and all (25.12.2026;
 * a navy one of ours without it stood here before): white letters on their sky
 * block, the whole height of the bar; on the home page's photo the all-white
 * one, with no block. `unoptimized`: an SVG is served as it is. Both load at
 * once, or the block would stand empty when the phone menu opens on the photo.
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
    // `-mb`: its own height plus the border.
    <header className="relative z-10 border-b border-line bg-bg under-header:-mb-[calc(var(--header-height)+1px)] on-photo:border-transparent on-photo:bg-transparent on-photo:text-white on-photo:on-hero on-photo:[--focus:white]">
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
          {(['color', 'white'] as const).map((version) => (
            <Image
              key={version}
              src={LOGO[version].src}
              width={LOGO[version].width}
              height={LOGO[version].height}
              alt={BRAND}
              unoptimized
              loading="eager"
              draggable={false}
              className={`h-(--header-height) w-auto max-w-none ${version === 'white' ? 'not-on-photo:hidden' : 'on-photo:hidden'}`}
            />
          ))}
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
