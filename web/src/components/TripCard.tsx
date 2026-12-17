import Link from 'next/link'

import { localePath, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { hasText } from '@/lib/pageContent'
import { tripPaths } from '@/lib/seo'
import { formatDateRange, formatPrice } from '@/lib/tripFormat'
import type { Trip } from '@/payload-types'

import { CoverImage } from './CoverImage'

/** A trip on the list: cover, region, name, dates, summary, price. Placeholder look. */
export function TripCard({ trip, lang }: { trip: Trip; lang: Locale }) {
  const t = getDictionary(lang).trips
  return (
    <article className="flex flex-col gap-3">
      <div className="relative aspect-[4/3] overflow-hidden bg-neutral-100">
        <CoverImage
          media={trip.cover}
          size="medium"
          sizes="(min-width: 64rem) 20rem, (min-width: 40rem) 50vw, 100vw"
        />
      </div>
      {hasText(trip.region) && (
        <p className="text-xs tracking-widest text-neutral-600 uppercase">{trip.region}</p>
      )}
      <h2 className="text-xl font-semibold">
        <Link href={localePath(lang, tripPaths(trip.slug)[lang])}>{trip.title}</Link>
      </h2>
      <p className="text-sm">{formatDateRange(lang, trip.startDate, trip.endDate)}</p>
      {hasText(trip.summary) && <p className="text-neutral-700">{trip.summary}</p>}
      <p className="font-medium">
        {formatPrice(lang, trip.price)} <span className="text-neutral-600">{t.perPerson}</span>
      </p>
    </article>
  )
}
