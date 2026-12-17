import Link from 'next/link'

import { localePath, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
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
import { tripEyebrow, TripStatus } from './TripStatus'

/**
 * A trip on a list (design 17.12.2026): no frame or shadow — a 4:3 photo with
 * the booking status on it, then kind · region, name, dates and numbers, and
 * the price under a line. Editorial, not a shop tile.
 *
 * The whole card is clickable, but the only link is the name (stretched over
 * the card with `after:`), so a screen reader hears one link with the trip's
 * name rather than the whole card read out as a link text.
 * Lists only show trips that have not ended, hence `ended={false}`.
 */
export function TripCard({ trip, lang }: { trip: Trip; lang: Locale }) {
  const t = getDictionary(lang).trips
  const eyebrow = tripEyebrow(trip, lang)
  const numbers = [
    formatDateRange(lang, trip.startDate, trip.endDate),
    formatDayCount(lang, tripDays(trip.startDate, trip.endDate)),
    typeof trip.distanceKm === 'number' ? formatMeasure(lang, trip.distanceKm, 'km') : null,
    typeof trip.elevationGainM === 'number' ? formatMeasure(lang, trip.elevationGainM, 'm') : null,
  ].filter(Boolean)

  return (
    <article className="group relative flex flex-col gap-[18px]">
      <div className="relative aspect-[4/3] overflow-hidden rounded-card bg-placeholder">
        <CoverImage
          media={trip.cover}
          size="medium"
          sizes="(min-width: 80rem) 25rem, (min-width: 40rem) 50vw, 100vw"
        />
        <TripStatus trip={trip} lang={lang} ended={false} className="absolute top-3.5 left-3.5" />
      </div>
      <div className="flex flex-col gap-2">
        {eyebrow && <p className="eyebrow text-muted">{eyebrow}</p>}
        <h2 className="text-[26px] leading-tight group-hover:text-accent-dark">
          <Link
            href={localePath(lang, tripPaths(trip.slug)[lang])}
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-card focus-visible:after:outline-3 focus-visible:after:outline-offset-4 focus-visible:after:outline-accent"
          >
            {trip.title}
          </Link>
        </h2>
        <p className="text-[15px] text-muted">{numbers.join(' · ')}</p>
        <p className="mt-1.5 flex items-baseline justify-between gap-3 border-t border-line pt-3.5">
          <span className="text-[15px] text-muted">{t.pricePerPerson}</span>
          <span className="font-display text-[22px] font-semibold">
            {formatPrice(lang, trip.price)}
          </span>
        </p>
      </div>
    </article>
  )
}
