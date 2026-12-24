import Image from 'next/image'
import Link from 'next/link'
import type { CSSProperties } from 'react'

import { CoverImage } from '@/components/CoverImage'
import { HomeRoad } from '@/components/HomeRoad'
import { TripCard } from '@/components/TripCard'
import { localePath } from '@/i18n/config'
import { LOGO } from '@/lib/brandAssets'
import { getDictionary } from '@/i18n/dictionaries'
import { getPageContent, getSiteConfig, getUpcomingTrips } from '@/lib/content'
import { focalPosition, hasRichText, hasText } from '@/lib/pageContent'
import { photoInk } from '@/lib/photoInk'
import { alternates, HOME, TRIPS, tripPaths, WHY_US } from '@/lib/seo'
import { formatDateRangeShort } from '@/lib/tripFormat'

import { PAGE_FRAME } from '../pageFrame'

import { getTiles } from './GalleryPage'
import { AboutTeaser, GalleryStrip, ROAD_FIRST_GAP, TrustStrip, WhyUsTeaser } from './HomeSections'
import type { PageDefinition } from './pageRoute'

// The site's frame — the heading on the logo's line.
const WRAP = PAGE_FRAME
/** Trips in the first screen's strip and in the cards below it. */
const NEXT = 3

/** The first screen's buttons on a phone: narrower, so that both fit one row. */
const PHONE_PILL = 'max-sm:flex-auto max-sm:gap-1.5 max-sm:px-3 max-sm:text-[min(15px,3.9vw)]'

/**
 * The home page (18.12.2026, slide 4 of the reference-sites deck): a first
 * screen with the photo (the drone video from mid-January), the heading whose
 * ending is in the accent colour, two actions, and the next dates along its
 * bottom; below it the coming trips as cards, then glimpses of "O nas",
 * "Dlaczego z nami?" and the gallery, and who organises (`HomeSections`).
 *
 * The first screen fills the window and lies UNDER the header, whose menu
 * stands on the photo in white (23.12.2026): `data-under-header` says so, the
 * rest is in `globals.css`.
 *
 * On a phone all of it fits what Safari leaves visible (24.12.2026): the two
 * buttons share a row and only the NEAREST date shows — the cards with the rest
 * come right below.
 *
 * Down the page stands a mountain road (`HomeRoad`, 23.12.2026), which reads
 * from `data-road` where it starts, what it goes around and where it ends.
 *
 * Under the photo lies the brand: navy with the white logo drawn large —
 * what shows until the photo is in, and a calm frame while it loads. The
 * accent words are the logo's sky — with no underline: the subpages' hand-
 * drawn line stays theirs (decided 19.12.2026).
 *
 * The texts are the `home-page` global, with drafts and the preview. With
 * nothing written in a language the page still stands: the site's name and
 * the dictionary's line — the home page is never "being prepared" or noindex.
 */
export const homePage: PageDefinition = {
  preview: 'home-page',
  async metadata(lang, draft) {
    const description = (await getPageContent('home-page', lang, draft))?.metaDescription?.trim()
    // No `title`: the layout's default (the site's name), not "… | Enjoy the Ride".
    return { alternates: alternates(lang, HOME), ...(description ? { description } : {}) }
  },
  async render(lang, draft) {
    const t = getDictionary(lang)
    // The glimpses read the PUBLISHED pages: the preview is of this page only.
    const [page, upcoming, about, whyUs, tiles, config, guarantee] = await Promise.all([
      getPageContent('home-page', lang, draft),
      getUpcomingTrips(lang),
      getPageContent('about-page', lang),
      getPageContent('why-us-page', lang),
      getTiles(lang),
      getSiteConfig(lang),
      getPageContent('financial-guarantee', lang),
    ])
    const trips = upcoming.filter((trip) => hasText(trip.title)).slice(0, NEXT)
    const filled = (value: string | null | undefined) => (hasText(value) ? value.trim() : null)
    const heading = filled(page?.heading)
    const accent = filled(page?.headingAccent)
    const lead = filled(page?.lead) ?? t.home.lead
    const photo = page?.heroImage && typeof page.heroImage === 'object' ? page.heroImage : null
    const ink = await photoInk(photo)

    return (
      <main className="relative">
        <section
          data-under-header=""
          data-road="dark"
          className="relative isolate flex min-h-svh flex-col justify-end overflow-hidden bg-accent text-white [--focus:white]"
          style={
            photo && ink
              ? ({
                  '--photo-ink': `url("${ink}")`,
                  '--photo-focus': focalPosition(photo),
                } as CSSProperties)
              : undefined
          }
        >
          <div className="absolute inset-0 -z-10">
            <Image
              src={LOGO.white.src}
              width={LOGO.white.width}
              height={LOGO.white.height}
              alt=""
              unoptimized
              loading="eager"
              className="absolute -top-[4%] -right-[12%] h-auto w-[min(95vw,1100px)] max-w-none rotate-[-6deg] opacity-[0.13]"
            />
            <CoverImage media={photo} size="original" sizes="100vw" priority />
            {/* Ink behind the menu; `hero-ink` below lies behind the text. */}
            <div className="hero-scrim absolute inset-0" />
          </div>
          <div className="hero-text">
            <div className="hero-ink" data-photo={ink ? '' : undefined} />
            <div className={`${WRAP} flex flex-col gap-5 pt-24 pb-6 sm:gap-6 sm:pt-44 sm:pb-14`}>
              <h1 className="on-hero-large max-w-4xl text-[min(40px,10vw)] leading-[1.02] sm:text-[64px] lg:text-[80px]">
                {heading || accent ? (
                  <>
                    {heading}
                    {heading && accent && ' '}
                    {/* `inline-block`: the coloured words stay on one line while they fit. */}
                    {accent && <span className="inline-block text-accent-light">{accent}</span>}
                  </>
                ) : (
                  t.home.heading
                )}
              </h1>
              <p className="on-hero max-w-2xl text-[17px] text-on-ink max-sm:leading-normal sm:text-xl">
                {lead}
              </p>
              <div className="flex flex-wrap gap-2.5 sm:gap-3.5">
                <Link href={localePath(lang, TRIPS[lang])} className={`btn-sky ${PHONE_PILL}`}>
                  {t.home.cta} →
                </Link>
                <Link
                  href={localePath(lang, WHY_US[lang])}
                  className={`btn-outline on-hero ${PHONE_PILL}`}
                >
                  {t.nav.whyUs}
                </Link>
              </div>
              {trips.length > 0 && (
                <nav
                  data-road="rule"
                  aria-label={t.home.nextDates}
                  className="on-hero border-t border-white/30 pt-4 sm:mt-6 sm:pt-5"
                >
                  <ul className="flex flex-col gap-4 sm:flex-row sm:gap-14">
                    {trips.map((trip, index) => (
                      <li key={trip.id} className={index > 0 ? 'max-sm:hidden' : undefined}>
                        <Link
                          href={localePath(lang, tripPaths(trip.slug)[lang])}
                          className="group flex flex-col gap-1"
                        >
                          <span className="eyebrow text-on-ink">{trip.title}</span>
                          <span className="font-display text-[22px] font-bold group-hover:text-accent-light sm:text-[26px]">
                            {formatDateRangeShort(lang, trip.startDate, trip.endDate)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              )}
            </div>
          </div>
        </section>

        {trips.length > 0 && (
          <section
            aria-labelledby="home-upcoming"
            data-road="past"
            className={`${WRAP} ${ROAD_FIRST_GAP} pb-20`}
          >
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 id="home-upcoming" className="text-[34px] leading-tight sm:text-[48px]">
                {t.home.upcoming}
              </h2>
              <Link href={localePath(lang, TRIPS[lang])} className="link-more">
                {t.home.allTrips} →
              </Link>
            </div>
            <ul className="mt-10 grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-x-8 gap-y-12">
              {trips.map((trip) => (
                <li key={trip.id} data-reveal="">
                  <TripCard trip={trip} lang={lang} heading="h3" />
                </li>
              ))}
            </ul>
          </section>
        )}

        <AboutTeaser lang={lang} page={about} />
        <WhyUsTeaser lang={lang} page={whyUs} />
        <GalleryStrip lang={lang} tiles={tiles} />
        <TrustStrip lang={lang} config={config} guarantee={hasRichText(guarantee?.content)} />
        <HomeRoad />
      </main>
    )
  },
}
