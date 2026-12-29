import { HandUnderlined } from '@/components/HandUnderlined'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { hasLocale, LOCALES, localePath, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { CoverImage } from '@/components/CoverImage'
import { DifficultyInfo, DifficultyLegend, DifficultyMark } from '@/components/Difficulty'
import { Lightbox, type Query } from '@/components/Lightbox'
import { PreviewBanner } from '@/components/PreviewBanner'
import { ProgrammeRoad } from '@/components/ProgrammeRoad'
import { tripEyebrow, TripStatus } from '@/components/TripStatus'
import { RichText } from '@/components/RichText'
import { bookingHref } from '@/components/pages/BookingPage'
import { contactHref } from '@/lib/contactForm'
import { getDifficultySteps, getSiteConfig, getTripBySlug } from '@/lib/content'
import { difficultyOf, type DifficultyStep } from '@/lib/difficulty'
import { offeredExtras } from '@/lib/extras'
import { photoHref, tileDomId } from '@/lib/gallery'
import { isPreviewRequest } from '@/lib/preview'
import { tripPreviewTarget } from '@/lib/previewPaths'
import { filledRows, hasRichText, hasText, textLines } from '@/lib/pageContent'
import { startOfPolishDay } from '@/lib/polishDay'
import { alternates, TRIPS, tripPaths } from '@/lib/seo'
import {
  formatDateRange,
  formatDayCount,
  formatMeasure,
  formatPrice,
  tripDays,
} from '@/lib/tripFormat'
import type { Media, Trip } from '@/payload-types'

import { PAGE_FRAME } from '../pageFrame'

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
    async Page({ params, searchParams }: { params: Params; searchParams: Promise<Query> }) {
      const { lang, slug } = await params
      if (!accepts(lang)) notFound()
      const preview = await isPreviewRequest()
      const trip = await findTrip(lang, slug, preview)
      if (!trip) notFound()
      const { depositPercent } = await getSiteConfig(lang)
      return (
        <>
          {preview && <PreviewBanner lang={lang} path={tripPreviewTarget(slug, lang)} />}
          <TripContent
            trip={trip}
            depositPercent={depositPercent}
            steps={await getDifficultySteps(lang)}
            lang={lang}
            query={await searchParams}
            preview={preview}
          />
        </>
      )
    },
  }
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

// The site's frame — the heading on the logo's line.
const WRAP = PAGE_FRAME
const H2 = 'text-[30px] leading-[1.1] sm:text-[40px]'

/**
 * The trip's page (design 17.12.2026): cover, name and a strip of the main
 * numbers; then the description, programme and route beside a box with the
 * price and what it covers; the gallery last. Every section shows only when
 * its fields are filled in for this language.
 *
 * The box ends with "Zapisz się" (the booking form, stage 2) — or "Zapisz się
 * na listę rezerwową" when the places are counted out — until the trip
 * starts, and "Zapytaj o ten wyjazd" under it.
 */
function TripContent({
  trip,
  depositPercent,
  steps,
  lang,
  query,
  preview,
}: {
  trip: Trip
  /** One for every trip (`lib/deposit.ts`); 0 = none, and nothing is said. */
  depositPercent: number
  /** The steps of difficulty in words, for the legend and this trip's own. */
  steps: DifficultyStep[]
  lang: Locale
  query: Query
  preview: boolean
}) {
  const t = getDictionary(lang).trips
  const booking = getDictionary(lang).booking
  const today = startOfPolishDay(new Date())
  const ended = new Date(trip.endDate) < today
  // Bookable through its first day, as `createBooking` decides.
  const started = new Date(trip.startDate) < today
  // Day numbers from the panel's order, BEFORE untranslated days are skipped.
  const days = filledRows(
    (trip.days ?? []).map((day, index) => ({ ...day, number: index + 1 })),
    ['title'],
  )
  // Only photos the enlargement can show: a file and its size (next/image).
  const gallery = (trip.gallery ?? []).filter(isMedia).flatMap((photo) =>
    photo.url && photo.width && photo.height
      ? [
          {
            ...photo,
            url: photo.url,
            width: photo.width,
            height: photo.height,
            alt: photo.alt ?? '',
          },
        ]
      : [],
  )
  const tripPath = localePath(lang, tripPaths(trip.slug)[lang])
  const included = textLines(trip.included)
  const excluded = textLines(trip.excluded)
  // Nobody can book a trip that has started, and its price is not the next one's
  // (29.12.2026): the page keeps what it was like, not what it cost.
  const extras = started ? [] : offeredExtras(trip)
  const eyebrow = tripEyebrow(trip, lang)
  const difficulty = difficultyOf(trip)
  // For who may still book. On a finished trip today's percent would be untrue
  // the day it changes, and "when booking" is over.
  const deposit = !started && depositPercent > 0 ? `${depositPercent}%` : null
  const hasDescription = hasText(trip.summary) || hasRichText(trip.description)
  const hasRoute = hasRichText(trip.route)

  // [label, value, note under it]
  const facts: [string, string, string | null][] = [
    ...(!started
      ? [[t.price, formatPrice(lang, trip.price), t.perPerson] as [string, string, string]]
      : []),
    ...(deposit ? [[t.deposit, deposit, t.onBooking] as [string, string, string]] : []),
    ...(!started && typeof trip.minParticipants === 'number'
      ? [[t.participants, `${t.minimum} ${trip.minParticipants}`, null] as [string, string, null]]
      : []),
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
    // `data-bookable`: the header's "Zapisz się" leads to this trip's form. Not in a
    // preview: a draft has none.
    <main className="pb-24" data-bookable={started || preview ? undefined : ''}>
      <nav aria-label={t.breadcrumb} className={`${WRAP} py-4 text-[15px] text-muted`}>
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link
              href={localePath(lang, TRIPS[lang])}
              className="inline-flex min-h-11 items-center text-accent-mid underline underline-offset-4 hover:text-ink"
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
            {eyebrow && <p className="eyebrow text-accent-mid">{eyebrow}</p>}
            <h1 className="text-[38px] leading-[1.04] sm:text-[60px]">
              <HandUnderlined text={trip.title} />
            </h1>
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
        {(facts.length > 0 || difficulty) && (
          <dl className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-x-6 gap-y-7 border-t border-b border-t-ink border-b-line py-7">
            {facts.map(([label, value, note]) => (
              <div key={label} className="@container flex flex-col gap-1">
                <dt className="eyebrow text-muted">{label}</dt>
                {/* Sized by its column: "PLN 12,990" cannot break, and at a fixed
                  size it pushed a phone's page sideways (24.12.2026). */}
                <dd className="font-display text-[min(32px,14.5cqw)] leading-tight font-semibold">
                  {value}
                </dd>
                {note && <dd className="text-sm text-muted">{note}</dd>}
              </div>
            ))}
            {difficulty && (
              <div className="flex flex-col gap-1">
                <dt className="eyebrow text-muted">
                  {t.difficulty}
                  <DifficultyInfo steps={steps} lang={lang} />
                </dt>
                <dd className="flex h-10 items-center">
                  <DifficultyMark level={difficulty} lang={lang} size="large" />
                </dd>
                {steps[difficulty - 1]?.name && (
                  <dd className="text-sm text-muted">{steps[difficulty - 1]?.name}</dd>
                )}
              </div>
            )}
          </dl>
        )}
        {difficulty && <DifficultyLegend steps={steps} lang={lang} current={difficulty} />}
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
              {/* The free column on the left is the road's; every day stands open. */}
              <div className="relative pl-[calc(var(--road-column)+1.25rem)] [--road-column:4.5rem] sm:pl-[calc(var(--road-column)+2.5rem)] sm:[--road-column:10rem]">
                <ol>
                  {days.map((day) => {
                    const numbers = dayNumbers(lang, day)
                    return (
                      <li
                        key={day.id ?? day.number}
                        data-climb={day.elevationGainM ?? 0}
                        // Room for its hairpins, however short the text.
                        style={{ minHeight: 124 + Math.min(day.elevationGainM ?? 0, 3000) / 26 }}
                        className="flex max-w-2xl flex-col gap-2 pb-10"
                      >
                        <p className="eyebrow text-accent-mid">
                          {t.day} {day.number}
                        </p>
                        <h3 className="text-[21px] leading-snug sm:text-[24px]">{day.title}</h3>
                        {hasText(day.description) && (
                          <p className="whitespace-pre-line">{day.description}</p>
                        )}
                        {numbers && (
                          <p className="font-display text-[17px] font-semibold">{numbers}</p>
                        )}
                      </li>
                    )
                  })}
                </ol>
                <ProgrammeRoad />
              </div>
            </section>
          )}

          {hasRoute && (
            <section aria-labelledby="trip-route" className="flex flex-col gap-5">
              <h2 id="trip-route" className={H2}>
                {t.route}
              </h2>
              {trip.route && <RichText data={trip.route} className="rich-text max-w-3xl" />}
            </section>
          )}
        </div>

        <aside
          aria-label={started ? t.ask : t.pricePerPerson}
          className="flex min-w-0 max-w-[420px] flex-[1_1_320px] flex-col gap-5 rounded-card bg-surface p-8 lg:sticky lg:top-6"
        >
          {!started && (
            <div>
              <p className="eyebrow text-muted">{t.pricePerPerson}</p>
              <p className="mt-1 font-display text-[40px] leading-tight font-semibold">
                {formatPrice(lang, trip.price)}
              </p>
              {deposit && (
                <p className="mt-1 text-[15px] text-muted">
                  {t.deposit} {deposit} {t.onBooking}
                </p>
              )}
            </div>
          )}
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
                      className="mt-0.5 shrink-0 text-accent-mid"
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
          {extras.length > 0 && (
            <div>
              <h2 className="mb-2 text-xl">{t.extras}</h2>
              <ul className="flex flex-col gap-2 leading-snug">
                {extras.map((extra) => (
                  <li key={extra.id} className="flex items-baseline justify-between gap-4">
                    <span>{extra.name}</span>
                    <span className="shrink-0 font-medium">
                      {extra.price ? `+ ${formatPrice(lang, extra.price)}` : t.free}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!started && (
            <Link href={bookingHref(lang, trip.slug)} className="btn btn-gradient w-full">
              {trip.bookingStatus === 'full' ? booking.ctaWaitlist : booking.cta} →
            </Link>
          )}
          {/* The contact form opens with this trip already chosen. */}
          <Link
            href={contactHref(lang, trip.slug)}
            className={started ? 'btn w-full' : 'link-more justify-center'}
          >
            {t.ask}
          </Link>
        </aside>
      </div>

      {gallery.length > 0 && (
        <section aria-labelledby="trip-gallery" className={`${WRAP} flex flex-col gap-6 pt-24`}>
          <h2 id="trip-gallery" className={H2}>
            {t.gallery}
          </h2>
          {/* A photo opens enlarged on this page (`Lightbox`), not as a bare file. */}
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,280px),1fr))] gap-3">
            {gallery.map((photo, index) => (
              <li key={photo.id} data-reveal="">
                <Link
                  id={tileDomId(photo.id)}
                  href={photoHref(tripPath, lang, photo.id)}
                  scroll={false}
                  aria-label={
                    photo.alt?.trim()
                      ? undefined
                      : `${getDictionary(lang).pages.photo} ${index + 1}`
                  }
                  className="relative block aspect-[4/3] rounded-card bg-placeholder hover:opacity-90 [&_img]:rounded-card"
                >
                  <CoverImage
                    media={photo}
                    size="medium"
                    sizes="(min-width: 80rem) 25rem, (min-width: 40rem) 50vw, 100vw"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Lightbox lang={lang} path={tripPath} photos={gallery} query={query} />
    </main>
  )
}
