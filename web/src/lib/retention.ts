import type { Where } from 'payload'

import type { BookingStatus } from '@/lib/bookings'
import { startOfPolishDay } from '@/lib/polishDay'
import { CONTRACT_RETENTION_YEARS, UNREALISED_BOOKING_MONTHS } from '@/lib/privacy'

/**
 * How long bookings are kept — the periods the privacy policy promises
 * (`lib/privacy.ts`), enforced every night by `lib/dailySweep.ts`.
 * Pure — tested under `node --test`. Shape from abcwspinania (`lib/expiry.ts`).
 *
 * Counted from the END of the trip:
 * - a booking that became a contract — deposit paid, paid in full, or
 *   cancelled (a cancellation may still bring claims: fees, refunds) —
 *   `CONTRACT_RETENTION_YEARS`, until claims under the package travel
 *   contract are time-barred;
 * - one that never did — "zgłoszony" with nothing paid, the waiting list —
 *   `UNREALISED_BOOKING_MONTHS`.
 *
 * Then the booking is ANONYMISED, not deleted: the trip, status, language,
 * price and the date stay for the organiser's numbers; nothing points to a
 * person any more.
 */
export const RETAINED_AS_CONTRACT: readonly BookingStatus[] = ['deposit', 'paid', 'cancelled']

/** Trips that ended before these instants are past their retention. */
export function bookingRetentionCutoffs(now: Date): { contract: string; noContract: string } {
  const day = startOfPolishDay(now)
  const contract = new Date(day)
  contract.setUTCFullYear(contract.getUTCFullYear() - CONTRACT_RETENTION_YEARS)
  const noContract = new Date(day)
  noContract.setUTCMonth(noContract.getUTCMonth() - UNREALISED_BOOKING_MONTHS)
  return { contract: contract.toISOString(), noContract: noContract.toISOString() }
}

/** The bookings the nightly sweep anonymises. */
export function expiredBookingsWhere(now: Date): Where {
  const { contract, noContract } = bookingRetentionCutoffs(now)
  const statuses = [...RETAINED_AS_CONTRACT]
  return {
    and: [
      { anonymizedAt: { exists: false } },
      {
        or: [
          {
            and: [{ status: { in: statuses } }, { 'trip.endDate': { less_than: contract } }],
          },
          {
            and: [{ status: { not_in: statuses } }, { 'trip.endDate': { less_than: noContract } }],
          },
        ],
      },
    ],
  }
}

/**
 * The sweep's hour, Polish time: at night, when nobody works in the panel,
 * and clear of the clock changes (they happen between 02:00 and 03:00).
 */
export const DAILY_SWEEP_HOUR = 4

const warsawParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Warsaw',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

/** How far Polish wall-clock time is ahead of UTC at `instant`, in ms. */
function warsawOffset(instant: number): number {
  const part = Object.fromEntries(
    warsawParts.formatToParts(new Date(instant)).map(({ type, value }) => [type, Number(value)]),
  )
  const wall = Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute, part.second)
  return wall - Math.floor(instant / 1000) * 1000
}

/**
 * Milliseconds from `now` to the next `DAILY_SWEEP_HOUR`:00 in Poland at
 * least a minute away (from abcwspinania). The minute: a timer may fire a
 * moment before the hour, and "the next 04:00" would then be the same one.
 */
export function msUntilDailySweep(now: Date, hour = DAILY_SWEEP_HOUR): number {
  const today = new Date(now.getTime() + warsawOffset(now.getTime()))
  for (let days = 0; days <= 1; days++) {
    const wall = Date.UTC(
      today.getUTCFullYear(),
      today.getUTCMonth(),
      today.getUTCDate() + days,
      hour,
    )
    const at = wall - warsawOffset(wall)
    if (at - now.getTime() >= 60_000) return at - now.getTime()
  }
  // Unreachable: tomorrow's hour is always more than a minute away.
  return 24 * 60 * 60 * 1000
}
