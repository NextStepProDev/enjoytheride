import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { hasLocale, LOCALES, localePath, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { CoverImage } from '@/components/CoverImage'
import { RichText } from '@/components/RichText'
import { getTripBySlug } from '@/lib/content'
import { filledRows, hasRichText, hasText } from '@/lib/pageContent'
import { startOfPolishDay } from '@/lib/polishDay'
import { alternates, TRIPS, tripPaths } from '@/lib/seo'
import { formatDateRange, formatMeasure, formatPrice, tripDays } from '@/lib/tripFormat'
import type { Media, Trip } from '@/payload-types'

type Params = Promise<{ lang: string; slug: string }>

/**
 * A trip exists in a language once it has a title there (`fallback: false`:
 * an untranslated trip has none). Otherwise 404 — an English page made of
 * Polish-less blanks and a price helps nobody.
 */
async function findTrip(lang: Locale, slug: string): Promise<Trip | null> {
  const trip = await getTripBySlug(lang, slug)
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
      const trip = await findTrip(lang, slug)
      if (!trip) return {}
      return {
        title: trip.title,
        ...(hasText(trip.summary) ? { description: trip.summary.trim() } : {}),
        alternates: alternates(lang, tripPaths(slug), await languagesOf(slug)),
      }
    },
    async Page({ params }: { params: Params }) {
      const { lang, slug } = await params
      if (!accepts(lang)) notFound()
      const trip = await findTrip(lang, slug)
      if (!trip) notFound()
      return <TripContent trip={trip} lang={lang} />
    },
  }
}

function TripContent({ trip, lang }: { trip: Trip; lang: Locale }) {
  const t = getDictionary(lang).trips
  const ended = new Date(trip.endDate) < startOfPolishDay(new Date())
  // Day numbers from the panel's order, BEFORE untranslated days are skipped.
  const days = filledRows(
    (trip.days ?? []).map((day, index) => ({ ...day, number: index + 1 })),
    ['title'],
  )
  const gallery = (trip.gallery ?? []).filter(isMedia)

  const facts: [string, string][] = [
    [t.dates, formatDateRange(lang, trip.startDate, trip.endDate)],
    [t.days, String(tripDays(trip.startDate, trip.endDate))],
    [t.price, `${formatPrice(lang, trip.price)} ${t.perPerson}`],
    ...(typeof trip.deposit === 'number' && trip.deposit > 0
      ? [[t.deposit, formatPrice(lang, trip.deposit)] as [string, string]]
      : []),
    [t.places, String(trip.places)],
    ...(typeof trip.distanceKm === 'number'
      ? [[t.distance, formatMeasure(lang, trip.distanceKm, 'km')] as [string, string]]
      : []),
    ...(typeof trip.elevationGainM === 'number'
      ? [[t.elevation, formatMeasure(lang, trip.elevationGainM, 'm')] as [string, string]]
      : []),
  ]

  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <p className="text-sm">
        <Link href={localePath(lang, TRIPS[lang])} className="underline underline-offset-4">
          {t.backToList}
        </Link>
      </p>
      {isMedia(trip.cover) && (
        <div className="relative mt-6 aspect-[16/9] overflow-hidden bg-neutral-100">
          <CoverImage
            media={trip.cover}
            size="original"
            sizes="(min-width: 56rem) 56rem, 100vw"
            priority
          />
        </div>
      )}
      {hasText(trip.region) && (
        <p className="mt-8 text-xs tracking-widest text-neutral-600 uppercase">{trip.region}</p>
      )}
      <h1 className="mt-2 text-4xl font-semibold tracking-tight">{trip.title}</h1>
      {ended && (
        <p role="note" className="mt-6 border-l-4 border-neutral-400 pl-4 text-neutral-700">
          {t.past}
        </p>
      )}
      {hasText(trip.summary) && <p className="mt-6 text-lg text-neutral-700">{trip.summary}</p>}

      <section aria-label={t.facts} className="mt-10">
        <dl className="grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-3">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-neutral-600">{label}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {trip.description && hasRichText(trip.description) && (
        <RichText data={trip.description} className="rich-text mt-12" />
      )}

      {days.length > 0 && (
        <section className="mt-12">
          <h2 className="text-2xl font-semibold">{t.programme}</h2>
          <div className="mt-4 divide-y divide-neutral-200 border-y border-neutral-200">
            {days.map((day) => (
              // `<details>`: the whole programme is in the HTML (rule 8).
              <details key={day.id ?? day.number} className="py-4">
                <summary className="cursor-pointer font-medium">
                  {t.day} {day.number}: {day.title}
                </summary>
                {hasText(day.description) && (
                  <p className="mt-2 whitespace-pre-line text-neutral-700">{day.description}</p>
                )}
              </details>
            ))}
          </div>
        </section>
      )}

      {trip.route && hasRichText(trip.route) && (
        <section className="mt-12">
          <h2 className="text-2xl font-semibold">{t.route}</h2>
          <RichText data={trip.route} className="rich-text mt-4" />
        </section>
      )}

      {gallery.length > 0 && (
        <section className="mt-12">
          <h2 className="text-2xl font-semibold">{t.gallery}</h2>
          <ul className="mt-4 columns-1 gap-4 sm:columns-2">
            {gallery.map((photo) => {
              const shape = photo.sizes?.medium?.width ? photo.sizes.medium : photo
              const src = photo.sizes?.medium?.url ?? photo.url
              if (!src || !photo.url || !shape.width || !shape.height) return null
              return (
                <li key={photo.id} className="mb-4 break-inside-avoid">
                  <a href={photo.url}>
                    <Image
                      src={src}
                      alt={photo.alt ?? ''}
                      width={shape.width}
                      height={shape.height}
                      sizes="(min-width: 40rem) 27rem, 100vw"
                      className="h-auto w-full"
                    />
                  </a>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </main>
  )
}
