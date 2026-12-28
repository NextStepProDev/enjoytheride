import type { Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import type { Trip } from '@/payload-types'

const LOOK: Record<NonNullable<Trip['bookingStatus']>, string> = {
  open: 'border border-line bg-bg text-ink',
  last_places: 'bg-accent text-white',
  full: 'bg-muted text-white',
}

/**
 * "Zapisy otwarte / Ostatnie miejsca / Brak miejsc". The three differ in
 * LIGHTNESS (light, dark, mid), not only in hue. Nothing for a finished trip:
 * "Booking open" on a trip that has ended would be wrong.
 */
export function TripStatus({
  trip,
  lang,
  ended,
  className = '',
}: {
  trip: Trip
  lang: Locale
  ended: boolean
  className?: string
}) {
  if (ended || !trip.bookingStatus) return null
  return (
    <span className={`eyebrow rounded-full px-3 py-2 ${LOOK[trip.bookingStatus]} ${className}`}>
      {getDictionary(lang).trips.status[trip.bookingStatus]}
    </span>
  )
}

/** "Szosa · Włochy, Dolomity" — the line above a trip's name; empty when neither is set. */
export function tripEyebrow(trip: Trip, lang: Locale): string {
  const kind = trip.kind ? getDictionary(lang).trips.kind[trip.kind] : null
  return [kind, trip.region?.trim()].filter(Boolean).join(' · ')
}
