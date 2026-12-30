import Link from 'next/link'
import type { CSSProperties } from 'react'

import { CoverImage } from '@/components/CoverImage'
import { DifficultyLegend } from '@/components/Difficulty'
import { HomeRoad } from '@/components/HomeRoad'
import { TripCard } from '@/components/TripCard'
import { localePath } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import {
  getDifficultySteps,
  getPageContent,
  getPartners,
  getSiteConfig,
  getUpcomingTrips,
} from '@/lib/content'
import { difficultyOf } from '@/lib/difficulty'
import { hasRichText, hasText } from '@/lib/pageContent'
import { photoGround } from '@/lib/photoGround'
import { alternates, HOME, TRIPS } from '@/lib/seo'

import { PAGE_FRAME } from '../pageFrame'

import { getTiles } from './GalleryPage'
import {
  AboutTeaser,
  GalleryStrip,
  PartnerLogos,
  ROAD_FIRST_GAP,
  TrustStrip,
  WhyUsTeaser,
} from './HomeSections'
import type { PageDefinition } from './pageRoute'

// The site's frame — the heading on the logo's line.
const WRAP = PAGE_FRAME
/** Trips in the cards below the first screen. */
const NEXT = 3

/**
 * The home page (18.12.2026, slide 4 of the reference-sites deck): a first
 * screen with the photo, the heading whose ending is in the accent colour and
 * one action; below it the coming trips as cards, then glimpses of "Dlaczego z
 * nami?", "O nas" and the gallery, the partners' logos, and who organises (`HomeSections`). The next
 * dates and a second button stood on the photo until 25.12.2026: Agata found
 * them a repetition of the cards right below and of the menu.
 *
 * The first screen fills what the white header leaves of the window. Until
 * 27.12.2026 the photo lay under the menu: a logo in a gradient cannot stand on it.
 *
 * On a phone all of it fits what Safari leaves visible (24.12.2026).
 *
 * Down the page stands a mountain road (`HomeRoad`, 23.12.2026), which reads
 * from `data-road` what it goes around and where it ends.
 *
 * Under the photo lies plain navy: what shows until the photo is in. The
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
    const [page, upcoming, about, whyUs, tiles, config, guarantee, steps, partners] =
      await Promise.all([
        getPageContent('home-page', lang, draft),
        getUpcomingTrips(lang),
        getPageContent('about-page', lang),
        getPageContent('why-us-page', lang),
        getTiles(lang),
        getSiteConfig(lang),
        getPageContent('financial-guarantee', lang),
        getDifficultySteps(lang),
        getPartners(),
      ])
    const trips = upcoming.filter((trip) => hasText(trip.title)).slice(0, NEXT)
    const filled = (value: string | null | undefined) => (hasText(value) ? value.trim() : null)
    const heading = filled(page?.heading)
    const accent = filled(page?.headingAccent)
    const lead = filled(page?.lead) ?? t.home.lead
    const photo = page?.heroImage && typeof page.heroImage === 'object' ? page.heroImage : null
    const ground = await photoGround(photo)

    return (
      <main className="relative">
        <section
          data-road="dark"
          className="relative isolate flex min-h-[calc(100svh-var(--header-height)-1px)] flex-col justify-end overflow-hidden bg-accent text-white [--focus:white]"
          style={
            ground === null ? undefined : ({ '--photo-ground': `${ground}%` } as CSSProperties)
          }
        >
          <div className="absolute inset-0 -z-10">
            <CoverImage media={photo} size="original" sizes="100vw" priority />
          </div>
          <div className="relative">
            {photo && <div className="hero-ground" />}
            <div className={`${WRAP} flex flex-col gap-5 pt-24 pb-6 sm:gap-6 sm:pt-44 sm:pb-14`}>
              <h1 className="max-w-4xl text-[min(40px,10vw)] leading-[1.02] sm:text-[64px] lg:text-[80px]">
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
              <p className="max-w-2xl text-[17px] text-on-ink max-sm:leading-normal sm:text-xl">
                {lead}
              </p>
              <Link href={localePath(lang, TRIPS[lang])} className="btn-sky self-start">
                {t.home.cta} →
              </Link>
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
                  <TripCard trip={trip} lang={lang} steps={steps} heading="h3" />
                </li>
              ))}
            </ul>
            {trips.some(difficultyOf) && <DifficultyLegend steps={steps} lang={lang} />}
          </section>
        )}

        <WhyUsTeaser lang={lang} page={whyUs} />
        <AboutTeaser lang={lang} page={about} />
        <GalleryStrip lang={lang} tiles={tiles} />
        <PartnerLogos lang={lang} partners={partners} />
        <TrustStrip lang={lang} config={config} guarantee={hasRichText(guarantee?.content)} />
        <HomeRoad />
      </main>
    )
  },
}
