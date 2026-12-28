import Link from 'next/link'

import { localePath, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { tripPaths } from '@/lib/seo'
import { formatMonth } from '@/lib/tripFormat'
import type { Trip } from '@/payload-types'

import { CoverImage } from './CoverImage'

/** Fewer finished trips than this left the band looking empty. */
const MIN_PAST = 3
/** Two full rows on a wide screen, four on a phone — at first, and at each "show older". */
const SHOWN = 8

const GRID = 'grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4'

/**
 * "Za nami" — the trips that have ended, under the current ones (24.12.2026).
 * A section of its own on a band, because the order turns here: the list above
 * runs from the nearest date into the future, this one from the latest trip
 * back. Nothing to book, so no price or places: posters with the name on the
 * photo, unlike the cards above.
 */
export function PastTrips({ trips, lang }: { trips: Trip[]; lang: Locale }) {
  if (trips.length < MIN_PAST) return null
  const t = getDictionary(lang).trips
  return (
    // `-mb-24` takes back the page's own bottom padding (`ContentPage`): the
    // band goes down to the footer, whose rounded edge takes its colour.
    <section
      aria-labelledby="past-trips"
      data-band-end=""
      className="band band-surface mt-24 -mb-24 pt-16 pb-10 sm:pt-20"
    >
      <h2 id="past-trips" className="text-[32px] leading-[1.05] sm:text-[44px]">
        {t.pastHeading}
      </h2>
      <p className="mt-3 text-lg text-muted">{t.pastLead}</p>
      <ul className={`mt-10 ${GRID}`}>
        {trips.slice(0, SHOWN).map((trip) => (
          <li key={trip.id} data-reveal="">
            <PastTripCard trip={trip} lang={lang} />
          </li>
        ))}
      </ul>
      <OlderTrips trips={trips.slice(SHOWN)} lang={lang} />
    </section>
  )
}

/**
 * The older ones, the next `SHOWN` at each click: a `<details>` whose content
 * ends with the next `<details>`. Native, so it works without a script and
 * every link is in the HTML (rule 8). Opened, the button leaves the eye but not
 * the keyboard; `details[open]>&`, because `group-open` would also hide the
 * buttons further in.
 */
function OlderTrips({ trips, lang }: { trips: Trip[]; lang: Locale }) {
  if (trips.length === 0) return null
  return (
    <details className="mt-10 text-center open:mt-3 sm:open:mt-5">
      <summary className="btn-outline cursor-pointer list-none [&::-webkit-details-marker]:hidden [details[open]>&]:sr-only">
        {getDictionary(lang).trips.pastOlder}
      </summary>
      <ul className={`text-left ${GRID}`}>
        {trips.slice(0, SHOWN).map((trip) => (
          <li key={trip.id}>
            <PastTripCard trip={trip} lang={lang} />
          </li>
        ))}
      </ul>
      <OlderTrips trips={trips.slice(SHOWN)} lang={lang} />
    </details>
  )
}

/**
 * A finished trip as a poster: the name and the month on an upright photo.
 * The shade lies behind the TEXT (`.poster-ink`), so it holds on any photo and
 * under a name of any length. The 4:5 is a spacer sharing one cell with the
 * text, not `aspect-ratio`: a long name on a phone makes the card taller
 * instead of sticking out of it. Without a photo the card is navy. One link stretched over the card, as in `TripCard`.
 */
function PastTripCard({ trip, lang }: { trip: Trip; lang: Locale }) {
  const kind = trip.kind ? getDictionary(lang).trips.kind[trip.kind] : null
  return (
    <article className="group/card press-card relative isolate grid h-full grid-cols-1 text-white before:col-start-1 before:row-start-1 before:pt-[125%] before:content-['']">
      <div className="absolute inset-0 -z-10 overflow-hidden rounded-card bg-accent">
        <div className="absolute inset-0 transition-[scale] duration-700 ease-out group-hover/card:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover/card:scale-100">
          <CoverImage
            media={trip.cover}
            size="medium"
            sizes="(min-width: 80rem) 18rem, (min-width: 64rem) 25vw, 50vw"
          />
        </div>
      </div>
      <div className="col-start-1 row-start-1 self-end poster-ink rounded-card px-3.5 pt-14 pb-3.5 sm:px-5 sm:pb-5">
        <h3 className="on-hero text-[15px] leading-tight sm:text-[18px]">
          <Link
            href={localePath(lang, tripPaths(trip.slug)[lang])}
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-card focus-visible:after:outline-3 focus-visible:after:outline-offset-4 focus-visible:after:outline-accent"
          >
            {/* A dash never starts a line: it belongs to the word before it. */}
            {trip.title.replace(/ ([–—])/g, '\u00A0$1')}
          </Link>
        </h3>
        <p className="mt-1.5 text-[14px] text-on-ink sm:text-[15px]">
          {formatMonth(lang, trip.startDate)}
          {kind && <span className="hidden sm:inline"> · {kind}</span>}
        </p>
      </div>
    </article>
  )
}
