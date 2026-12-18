/**
 * Booking rules — pure functions, no Payload, tested under `node --test`.
 * The collection (`collections/Bookings.ts`), the booking service and the
 * site's trip status all read these, so a rule changes in one place.
 *
 * Shape from abcwspinania (`lib/bookings.ts`): ONE PERSON = ONE BOOKING
 * (decided 18.12.2026 — a couple books twice). Each booking carries what the
 * contract (stage 3) is built from: the person, their address and birth
 * date, the trip, and the price and deposit as they were at booking.
 */

export const BOOKING_STATUSES = ['new', 'deposit', 'paid', 'waitlist', 'cancelled'] as const

export type BookingStatus = (typeof BOOKING_STATUSES)[number]

/** For the panel — Agata reads these. Order = the usual path of a booking. */
export const BOOKING_STATUS_OPTIONS = [
  { label: 'zgłoszony', value: 'new' },
  { label: 'zaliczka wpłacona', value: 'deposit' },
  { label: 'opłacony', value: 'paid' },
  { label: 'lista rezerwowa', value: 'waitlist' },
  { label: 'rezygnacja', value: 'cancelled' },
] satisfies { label: string; value: BookingStatus }[]

/**
 * Bookings that TAKE A PLACE. The waiting list waits for one and a
 * cancellation gave one back — neither counts against the trip's places.
 */
export const ACTIVE_STATUSES: readonly BookingStatus[] = ['new', 'deposit', 'paid']

/** Places left, never below zero — Agata may add a booking past the limit by hand. */
export function placesLeft(places: number, taken: number): number {
  return Math.max(0, places - taken)
}

type TripBookingStatus = 'open' | 'last_places' | 'full'

/**
 * The label the site shows. FULL is counted: no places left = "Brak miejsc"
 * whatever the panel says, and new bookings go on the waiting list. Agata's
 * own "Brak miejsc" also closes the trip (a group she fills by phone), and
 * "Ostatnie miejsca" stays hers to set — a number that suits one trip of
 * eight places says nothing about one of thirty.
 */
export function tripBookingStatus(
  manual: TripBookingStatus | null | undefined,
  places: number,
  taken: number,
): TripBookingStatus {
  if (placesLeft(places, taken) === 0) return 'full'
  return manual ?? 'open'
}

/** The status a new booking starts with: a place, or the waiting list. */
export function newBookingStatus(
  manual: TripBookingStatus | null | undefined,
  places: number,
  taken: number,
): BookingStatus {
  return tripBookingStatus(manual, places, taken) === 'full' ? 'waitlist' : 'new'
}

/**
 * Lower case, trimmed: duplicates are found by exact comparison, and
 * "Ania@x.pl" and "ania@x.pl" are one person's mailbox.
 */
export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase()
}

interface PlaceHolder {
  status?: string | null
  /** The trip's id, or the trip itself when populated. */
  trip?: number | { id: number } | null
}

const tripIdOf = (trip: PlaceHolder['trip']): number | null =>
  typeof trip === 'number' ? trip : (trip?.id ?? null)

const holdsPlace = (b: PlaceHolder | null | undefined): boolean =>
  Boolean(b?.status && (ACTIVE_STATUSES as readonly string[]).includes(b.status))

/**
 * The trip that got a place back from this change of a booking, or null —
 * for the "Zwolniło się miejsce" email to Agata (`lib/waitlistNotice.ts`,
 * from abcwspinania). A place comes back when a booking that held one stops
 * holding it there: a cancellation, a move to the waiting list, a move to
 * another trip, a deletion (`after` = null). A new booking frees nothing.
 */
export function tripWithFreedPlace(
  before: PlaceHolder | null | undefined,
  after: PlaceHolder | null,
): number | null {
  if (!before || !holdsPlace(before)) return null
  const trip = tripIdOf(before.trip)
  if (after && holdsPlace(after) && tripIdOf(after.trip) === trip) return null
  return trip
}
