import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { hasLocale, LOCALES, localePath, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { CoverImage } from '@/components/CoverImage'
import { tripEyebrow, TripStatus } from '@/components/TripStatus'
import { RichText } from '@/components/RichText'
import { getTripBySlug } from '@/lib/content'
import { isPreviewRequest } from '@/lib/preview'
import { previewExitUrl, tripPreviewTarget } from '@/lib/previewPaths'
import { filledRows, hasRichText, hasText, textLines } from '@/lib/pageContent'
import { startOfPolishDay } from '@/lib/polishDay'
import { alternates, CONTACT, TRIPS, tripPaths } from '@/lib/seo'
import {
  formatDateRange,
  formatDayCount,
  formatMeasure,
  formatPrice,
  tripDays,
} from '@/lib/tripFormat'
import type { Media, Trip } from '@/payload-types'

type Params = Promise<{ lang: string; slug: string }>

/**
 * A trip exists in a language once it has a title there (`fallback: false`:
 * an untranslated trip has none). Otherwise 404 — an English page made of
 * Polish-less blanks and a price helps nobody.
 */
async function findTrip(lang: Locale, slug: string, draft = false): Promise<Trip | null> {
  const trip = await getTripBySlug(lang, slug, draft)
  return trip && hasText(trip.title) ? trip : null
}

/** The languages this trip has a page in — its `hreflang` pairs. */
async function languagesOf(slug: string): Promise<Locale[]> {
  const found = await Promise.all(LOCALES.map((lang) => findTrip(lang, slug)))
  return LOCALES.filter((_, index) => found[index])
}

function isMedia(value: Media | number | null | undefined): value is Media {
  return typeof value === 'object' && value !== null
}

/**
 * The route files of a trip's page: `wyjazdy/[slug]` serves Polish only,
 * `trips/[slug]` English only (as `pageRoute` does for fixed pages). Each
 * folder has its own `not-found.tsx`, so an unknown trip 404s in the right
 * language — which is why the page is DYNAMIC (`dynamic = 'force-dynamic'`
 * in the route file; see `TripNotFound` for what ISR did). The cost: two
 * Local API reads per visit, deduplicated by `cache`.
 */
export function tripRoute(only: Locale) {
  const accepts = (lang: string): lang is Locale => hasLocale(lang) && lang === only
  return {
    async generateMetadata({ params }: { params: Params }): Promise<Metadata> {
      const { lang, slug } = await params
      if (!accepts(lang)) return {}
      const preview = await isPreviewRequest()
      const trip = await findTrip(lang, slug, preview)
      if (!trip) return {}
      // A preview is never indexed (it is also behind the panel session).
      if (preview) return { title: trip.title, robots: { index: false, follow: false } }
      return {
        title: trip.title,
        ...(hasText(trip.summary) ? { description: trip.summary.trim() } : {}),
        alternates: alternates(lang, tripPaths(slug), await languagesOf(slug)),
      }
    },
    async Page({ params }: { params: Params }) {
      const { lang, slug } = await params
      if (!accepts(lang)) notFound()
      const preview = await isPreviewRequest()
      const trip = await findTrip(lang, slug, preview)
      if (!trip) notFound()
      return (
        <>
          {preview && <PreviewBanner lang={lang} path={tripPreviewTarget(slug, lang)} />}
          <TripContent trip={trip} lang={lang} />
        </>
      )
    },
  }
}

/**
 * Above a previewed trip: says what this is and ends the preview. A plain
 * `<a>` — a `<Link>` prefetch would call the exit route by itself.
 */
function PreviewBanner({ lang, path }: { lang: Locale; path: string }) {
  const t = getDictionary(lang).preview
  return (
    <div role="status" className="bg-ink text-bg">
      <div className={`${WRAP} flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3`}>
        <p className="text-[15px]">{t.banner}</p>
        <a
          href={previewExitUrl(path)}
          className="inline-flex min-h-11 items-center font-medium underline underline-offset-4"
        >
          {t.exit}
        </a>
      </div>
    </div>
  )
}

/** "72 km · 1 500 m" for a day of the programme; empty for a day without riding. */
function dayNumbers(
  lang: Locale,
  day: { distanceKm?: number | null; elevationGainM?: number | null },
) {
  return [
    typeof day.distanceKm === 'number' ? formatMeasure(lang, day.distanceKm, 'km') : null,
    typeof day.elevationGainM === 'number' ? formatMeasure(lang, day.elevationGainM, 'm') : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

const WRAP = 'mx-auto max-w-7xl px-5 sm:px-8 xl:px-12'
const H2 = 'text-[30px] leading-[1.1] sm:text-[40px]'

/**
 * The trip's page (design 17.12.2026): cover, name and a strip of the main
 * numbers; then the description, programme and route beside a box with the
 * price and what it covers; the gallery last. Every section shows only when
 * its fields are filled in for this language.
 *
 * No "Zarezerwuj" yet — the booking form is stage 2; until then the box
 * leads to the contact page.
 */
function TripContent({ trip, lang }: { trip: Trip; lang: Locale }) {
  const t = getDictionary(lang).trips
  const ended = new Date(trip.endDate) < startOfPolishDay(new Date())
  // Day numbers from the panel's order, BEFORE untranslated days are skipped.
  const days = filledRows(
    (trip.days ?? []).map((day, index) => ({ ...day, number: index + 1 })),
    ['title'],
  )
  const gallery = (trip.gallery ?? []).filter(isMedia)
  const included = textLines(trip.included)
  const excluded = textLines(trip.excluded)
  // A map shows only with its size known (next/image needs it). The SAME test
  // decides whether the route section exists, so it never renders as a bare heading.
  const map =
    isMedia(trip.routeMap) && trip.routeMap.url && trip.routeMap.width && trip.routeMap.height
      ? trip.routeMap
      : null
  const eyebrow = tripEyebrow(trip, lang)
  const hasDeposit = typeof trip.deposit === 'number' && trip.deposit > 0
  const hasDescription = hasText(trip.summary) || hasRichText(trip.description)
  const hasRoute = hasRichText(trip.route) || map

  // [label, value, note under it]
  const facts: [string, string, string | null][] = [
    [t.price, formatPrice(lang, trip.price), t.perPerson],
    ...(hasDeposit
      ? [
          [t.deposit, formatPrice(lang, trip.deposit as number), t.onBooking] as [
            string,
            string,
            string,
          ],
        ]
      : []),
    [t.places, String(trip.places), null],
    ...(typeof trip.distanceKm === 'number'
      ? [[t.distance, formatMeasure(lang, trip.distanceKm, 'km'), null] as [string, string, null]]
      : []),
    ...(typeof trip.elevationGainM === 'number'
      ? [
          [t.elevation, formatMeasure(lang, trip.elevationGainM, 'm'), null] as [
            string,
            string,
            null,
          ],
        ]
      : []),
  ]

  return (
    <main className="pb-24">
      <nav aria-label={t.breadcrumb} className={`${WRAP} py-4 text-[15px] text-muted`}>
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link
              href={localePath(lang, TRIPS[lang])}
              className="inline-flex min-h-11 items-center text-accent-dark underline underline-offset-4 hover:text-ink"
            >
              {t.heading}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page">{trip.title}</li>
        </ol>
      </nav>

      {isMedia(trip.cover) && (
        <div className={WRAP}>
          <div className="relative aspect-[4/3] overflow-hidden rounded-card bg-placeholder sm:aspect-[21/9]">
            <CoverImage
              media={trip.cover}
              size="original"
              sizes="(min-width: 80rem) 80rem, 100vw"
              priority
            />
          </div>
        </div>
      )}

      <section aria-label={t.facts} className={`${WRAP} pt-12`}>
        <div className="mb-10 flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
          <div className="flex max-w-3xl flex-col gap-3.5">
            {eyebrow && <p className="eyebrow text-accent-dark">{eyebrow}</p>}
            <h1 className="text-[38px] leading-[1.04] sm:text-[60px]">{trip.title}</h1>
            <p className="text-xl font-medium">
              {formatDateRange(lang, trip.startDate, trip.endDate)} ·{' '}
              {formatDayCount(lang, tripDays(trip.startDate, trip.endDate))}
            </p>
          </div>
          <TripStatus trip={trip} lang={lang} ended={ended} />
        </div>
        {ended && (
          <p role="note" className="mb-8 rounded-card bg-surface px-5 py-4">
            {t.past}
          </p>
        )}
        <dl className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-x-6 gap-y-7 border-t border-b border-t-ink border-b-line py-7">
          {facts.map(([label, value, note]) => (
            <div key={label} className="flex flex-col gap-1">
              <dt className="eyebrow text-muted">{label}</dt>
              <dd className="font-display text-[32px] leading-tight font-semibold">{value}</dd>
              {note && <dd className="text-sm text-muted">{note}</dd>}
            </div>
          ))}
        </dl>
      </section>

      <div className={`${WRAP} flex flex-wrap items-start gap-16 pt-20`}>
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-18">
          {hasDescription && (
            <section aria-labelledby="trip-about" className="flex max-w-3xl flex-col gap-5">
              <h2 id="trip-about" className={H2}>
                {t.about}
              </h2>
              {hasText(trip.summary) && (
                <p className="text-[19px] leading-relaxed">{trip.summary}</p>
              )}
              {trip.description && hasRichText(trip.description) && (
                <RichText data={trip.description} className="rich-text" />
              )}
            </section>
          )}

          {days.length > 0 && (
            <section aria-labelledby="trip-programme" className="flex flex-col gap-6">
              <h2 id="trip-programme" className={H2}>
                {t.programme}
              </h2>
              <div className="border-t border-line">
                {days.map((day) => {
                  const numbers = dayNumbers(lang, day)
                  return (
                    // `<details>`: the whole programme is in the HTML (rule 8).
                    <details key={day.id ?? day.number} className="group border-b border-line">
                      <summary className="flex min-h-[68px] cursor-pointer list-none items-center gap-4 py-2 [&::-webkit-details-marker]:hidden">
                        <span className="eyebrow w-[72px] shrink-0 text-accent-dark">
                          {t.day} {day.number}
                        </span>
                        <span className="flex-1 font-display text-[21px] leading-snug font-semibold">
                          {day.title}
                        </span>
                        <span
                          aria-hidden="true"
                          className="flex size-11 shrink-0 items-center justify-center text-[26px] font-light transition-transform group-open:rotate-45 motion-reduce:transition-none"
                        >
                          +
                        </span>
                      </summary>
                      <div className="flex flex-col gap-2 pb-6 sm:pl-[88px]">
                        {hasText(day.description) && (
                          <p className="whitespace-pre-line">{day.description}</p>
                        )}
                        {numbers && <p className="text-[15px] text-muted">{numbers}</p>}
                      </div>
                    </details>
                  )
                })}
              </div>
            </section>
          )}

          {hasRoute && (
            <section aria-labelledby="trip-route" className="flex flex-col gap-5">
              <h2 id="trip-route" className={H2}>
                {t.route}
              </h2>
              {trip.route && hasRichText(trip.route) && (
                <RichText data={trip.route} className="rich-text max-w-3xl" />
              )}
              {map?.width && map.height && map.url && (
                // The whole map, never cropped — a cut-off route is a wrong route.
                // `alt ?? ''` (rule 18); the LINK takes a name when the map has no alt.
                <a
                  href={map.url}
                  aria-label={map.alt?.trim() ? undefined : t.routeMap}
                  className="block overflow-hidden rounded-card bg-surface"
                >
                  <Image
                    src={map.url}
                    alt={map.alt ?? ''}
                    width={map.width}
                    height={map.height}
                    sizes="(min-width: 80rem) 50rem, 100vw"
                    className="h-auto w-full"
                  />
                </a>
              )}
            </section>
          )}
        </div>

        <aside
          aria-label={t.pricePerPerson}
          className="flex min-w-0 max-w-[420px] flex-[1_1_320px] flex-col gap-5 rounded-card bg-surface p-8 lg:sticky lg:top-6"
        >
          <div>
            <p className="eyebrow text-muted">{t.pricePerPerson}</p>
            <p className="mt-1 font-display text-[40px] leading-tight font-semibold">
              {formatPrice(lang, trip.price)}
            </p>
            {hasDeposit && (
              <p className="mt-1 text-[15px] text-muted">
                {t.deposit} {formatPrice(lang, trip.deposit as number)} {t.onBooking}
              </p>
            )}
          </div>
          {included.length > 0 && (
            <div>
              <h2 className="mb-3 text-xl">{t.included}</h2>
              <ul className="flex flex-col gap-2.5 leading-snug">
                {included.map((item, index) => (
                  <li key={index} className="flex items-start gap-2.5">
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      aria-hidden="true"
                      className="mt-0.5 shrink-0 text-accent-dark"
                    >
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {excluded.length > 0 && (
            <div>
              <h2 className="mb-2 text-xl">{t.excluded}</h2>
              <ul className="flex list-disc flex-col gap-1.5 pl-5 leading-snug text-muted">
                {excluded.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </div>
          )}
          <Link href={localePath(lang, CONTACT[lang])} className="btn w-full">
            {t.ask}
          </Link>
        </aside>
      </div>

      {gallery.length > 0 && (
        <section aria-labelledby="trip-gallery" className={`${WRAP} flex flex-col gap-6 pt-24`}>
          <h2 id="trip-gallery" className={H2}>
            {t.gallery}
          </h2>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,280px),1fr))] gap-3">
            {gallery.map((photo, index) =>
              photo.url ? (
                <li key={photo.id}>
                  <a
                    href={photo.url}
                    aria-label={
                      photo.alt?.trim()
                        ? undefined
                        : `${getDictionary(lang).pages.photo} ${index + 1}`
                    }
                    className="relative block aspect-[4/3] overflow-hidden rounded-card bg-placeholder"
                  >
                    <CoverImage
                      media={photo}
                      size="medium"
                      sizes="(min-width: 80rem) 25rem, (min-width: 40rem) 50vw, 100vw"
                    />
                  </a>
                </li>
              ) : null,
            )}
          </ul>
        </section>
      )}
    </main>
  )
}
