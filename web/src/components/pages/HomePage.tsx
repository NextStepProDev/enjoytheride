import Link from 'next/link'

import { CoverImage } from '@/components/CoverImage'
import { TripCard } from '@/components/TripCard'
import { localePath } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { getPageContent, getUpcomingTrips } from '@/lib/content'
import { hasText } from '@/lib/pageContent'
import { alternates, HOME, TRIPS, tripPaths, WHY_US } from '@/lib/seo'
import { formatDateRangeShort } from '@/lib/tripFormat'

import type { PageDefinition } from './pageRoute'

const WRAP = 'mx-auto w-full max-w-7xl px-5 sm:px-8 xl:px-12'
// The first screen fills the window under the header: `SiteHeader` is h-20
// plus its 1 px border — change one, change the other.
const FIRST_SCREEN = 'min-h-[calc(100svh-81px)]'
/** Trips in the first screen's strip and in the cards below it. */
const NEXT = 3

/**
 * The home page (18.12.2026, slide 4 of the reference-sites deck): a first
 * screen with the photo (the drone video from mid-January), the heading whose
 * ending is in the accent colour, two actions, and the next dates along its
 * bottom; below it the coming trips as cards.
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
    const [page, upcoming] = await Promise.all([
      getPageContent('home-page', lang, draft),
      getUpcomingTrips(lang),
    ])
    const trips = upcoming.filter((trip) => hasText(trip.title)).slice(0, NEXT)
    const filled = (value: string | null | undefined) => (hasText(value) ? value.trim() : null)
    const heading = filled(page?.heading)
    const accent = filled(page?.headingAccent)
    const lead = filled(page?.lead) ?? t.home.lead

    return (
      <main>
        <section
          className={`relative isolate flex ${FIRST_SCREEN} flex-col justify-end overflow-hidden bg-ink text-white`}
        >
          <div className="absolute inset-0 -z-10">
            <CoverImage media={page?.heroImage} size="original" sizes="100vw" priority />
            {/* Dark at the bottom, where the text is, so it reads on any photo. */}
            <div className="absolute inset-0 bg-linear-to-t from-ink/90 via-ink/50 to-ink/15" />
          </div>
          <div className={`${WRAP} flex flex-col gap-6 pt-24 pb-10 sm:pb-14`}>
            <h1 className="max-w-4xl text-[40px] leading-[1.02] sm:text-[64px] lg:text-[80px]">
              {heading || accent ? (
                <>
                  {heading}
                  {heading && accent && ' '}
                  {accent && <span className="text-accent-light">{accent}</span>}
                </>
              ) : (
                t.home.heading
              )}
            </h1>
            <p className="max-w-2xl text-lg text-on-ink sm:text-xl">{lead}</p>
            <div className="flex flex-wrap gap-3.5">
              <Link href={localePath(lang, TRIPS[lang])} className="btn">
                {t.home.cta} →
              </Link>
              <Link href={localePath(lang, WHY_US[lang])} className="btn-outline">
                {t.nav.whyUs}
              </Link>
            </div>
            {trips.length > 0 && (
              <nav aria-label={t.home.nextDates} className="mt-6 border-t border-white/30 pt-5">
                <ul className="flex flex-col gap-4 sm:flex-row sm:gap-14">
                  {trips.map((trip) => (
                    <li key={trip.id}>
                      <Link
                        href={localePath(lang, tripPaths(trip.slug)[lang])}
                        className="group flex flex-col gap-1"
                      >
                        <span className="eyebrow text-on-ink-muted">{trip.title}</span>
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
        </section>

        {trips.length > 0 && (
          <section aria-labelledby="home-upcoming" className={`${WRAP} py-20`}>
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
                <li key={trip.id}>
                  <TripCard trip={trip} lang={lang} heading="h3" />
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    )
  },
}
