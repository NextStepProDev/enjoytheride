import Link from 'next/link'

import { localePath, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { difficultyOf, type DifficultyStep } from '@/lib/difficulty'
import { tripPaths } from '@/lib/seo'
import {
  formatDateRange,
  formatDayCount,
  formatMeasure,
  formatPrice,
  tripDays,
} from '@/lib/tripFormat'
import type { Trip } from '@/payload-types'

import { CoverImage } from './CoverImage'
import { DifficultyInfo, DifficultyMark } from './Difficulty'
import { tripEyebrow, TripStatus } from './TripStatus'

/**
 * A trip on a list (18.12.2026, after the reference sites Agata picked): no
 * frame or shadow — a 4:3 photo with the booking status on it, kind · region,
 * the name, then the facts as rows under hairlines (dates, route,
 * difficulty, price),
 * each with a small uppercase label, the price larger.
 *
 * The whole card is clickable, but the only link is the name (stretched over
 * the card with `after:`), so a screen reader hears one link with the trip's
 * name rather than the whole card read out as a link text. "See details" is
 * therefore a picture of a link, hidden from screen readers.
 * Lists only show trips that have not ended, hence `ended={false}`.
 */
export function TripCard({
  trip,
  lang,
  steps,
  heading: Heading = 'h2',
}: {
  trip: Trip
  lang: Locale
  /** The steps of difficulty in words; the page also renders their `DifficultyLegend`. */
  steps: DifficultyStep[]
  /** `h3` under a section's own `h2` (the home page); `h2` on the list. */
  heading?: 'h2' | 'h3'
}) {
  const t = getDictionary(lang).trips
  const difficulty = difficultyOf(trip)
  const eyebrow = tripEyebrow(trip, lang)
  const route = [
    typeof trip.distanceKm === 'number' ? formatMeasure(lang, trip.distanceKm, 'km') : null,
    typeof trip.elevationGainM === 'number' ? formatMeasure(lang, trip.elevationGainM, 'm') : null,
  ].filter(Boolean)
  const rows: [label: string, value: string][] = [
    [
      t.dates,
      `${formatDateRange(lang, trip.startDate, trip.endDate)} · ${formatDayCount(lang, tripDays(trip.startDate, trip.endDate))}`,
    ],
    ...(route.length > 0 ? [[t.route, route.join(' · ')] as [string, string]] : []),
  ]

  // The whole card is the link (the title's, stretched over it), but the link
  // itself is inline text, which the global press rule cannot scale: the card
  // sinks instead, with the same press and spring (`globals.css`).
  return (
    <article className="group press-card relative flex flex-col gap-[18px]">
      <div className="relative aspect-[4/3] overflow-hidden rounded-card bg-placeholder">
        <CoverImage
          media={trip.cover}
          size="medium"
          sizes="(min-width: 80rem) 25rem, (min-width: 40rem) 50vw, 100vw"
        />
        <TripStatus trip={trip} lang={lang} ended={false} className="absolute top-3.5 left-3.5" />
      </div>
      <div className="flex flex-col">
        {eyebrow && <p className="eyebrow mb-2 text-muted">{eyebrow}</p>}
        <Heading className="mb-4 text-[24px] leading-tight group-hover:text-accent-mid">
          <Link
            href={localePath(lang, tripPaths(trip.slug)[lang])}
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-card focus-visible:after:outline-3 focus-visible:after:outline-offset-4 focus-visible:after:outline-accent"
          >
            {trip.title}
          </Link>
        </Heading>
        <dl>
          {rows.map(([label, value]) => (
            <div
              key={label}
              className="flex items-baseline justify-between gap-4 border-t border-line py-2.5"
            >
              <dt className="eyebrow shrink-0 text-muted">{label}</dt>
              <dd className="text-right text-[15px]">{value}</dd>
            </div>
          ))}
          {difficulty && (
            <div className="flex items-center justify-between gap-2 border-t border-line py-2.5">
              <dt className="eyebrow shrink-0 text-muted">
                {t.difficulty}
                <DifficultyInfo steps={steps} lang={lang} />
              </dt>
              <dd className="flex flex-wrap items-center justify-end gap-x-2.5 text-right text-[15px]">
                {steps[difficulty - 1]?.name}
                <DifficultyMark level={difficulty} lang={lang} />
              </dd>
            </div>
          )}
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-t border-line pt-3">
            <dt className="eyebrow shrink-0 text-muted">{t.pricePerPerson}</dt>
            <dd className="font-display text-[24px] font-bold whitespace-nowrap">
              {formatPrice(lang, trip.price)}
            </dd>
          </div>
        </dl>
        <p aria-hidden="true" className="mt-3 font-semibold text-accent-mid">
          {t.details} →
        </p>
      </div>
    </article>
  )
}
