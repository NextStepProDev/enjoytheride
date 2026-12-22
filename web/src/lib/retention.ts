import type { Where } from 'payload'

import type { BookingStatus } from '@/lib/bookings'
import { polishDate, startOfPolishDay } from '@/lib/polishDay'
import {
  CONTACT_MESSAGE_MONTHS,
  CONTRACT_RETENTION_YEARS,
  DELIVERY_RECORD_MONTHS,
  NEWSLETTER_PROOF_YEARS,
  PENDING_NEWSLETTER_DAYS,
  UNREALISED_BOOKING_MONTHS,
} from '@/lib/privacy'

/**
 * How long bookings are kept — the periods the privacy policy promises
 * (`lib/privacy.ts`), enforced every night by `lib/dailySweep.ts`.
 * Pure — tested under `node --test`. Shape from abcwspinania (`lib/expiry.ts`).
 *
 * Counted from the END of the trip:
 * - a booking that became a contract — deposit paid, paid in full, or
 *   cancelled (a cancellation may still bring claims: fees, refunds) —
 *   until claims under the package travel contract are time-barred:
 *   `CONTRACT_RETENTION_YEARS` from the trip's end, and the period ends on
 *   the LAST DAY OF THAT YEAR (art. 118 KC — Agata, 18.12.2026). A trip
 *   ended on 5.01.2027 is kept through 31.12.2030, nearly four years;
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
  // A trip that ended in year Y is kept through 31 December of Y + 3, so in
  // Polish year P everything that ended before 1 January of P - 3 is past.
  const year = Number(polishDate(now).slice(0, 4)) - CONTRACT_RETENTION_YEARS
  const contract = startOfPolishDay(new Date(Date.UTC(year, 0, 1, 12)))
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

/*
 * The newsletter: a sign-up waits `PENDING_NEWSLETTER_DAYS` for its click —
 * an address nobody confirmed was perhaps typed by someone else, and there
 * is no consent to keep it for. An unsubscribed one is kept
 * `NEWSLETTER_PROOF_YEARS` as proof, then deleted.
 */

/**
 * Sign-ups still unconfirmed `PENDING_NEWSLETTER_DAYS` after they were made
 * (`consentDate`, set anew by every sign-up — `createdAt` is the address's
 * FIRST one). `wasConfirmed` splits them: an address never confirmed is
 * deleted; one that was subscribed before, unsubscribed and signed up again
 * goes back to `unsubscribed` — its row is the proof of that withdrawal.
 */
export function stalePendingNewsletterWhere(now: Date, wasConfirmed: boolean): Where {
  const cutoff = new Date(now.getTime() - PENDING_NEWSLETTER_DAYS * 86_400_000).toISOString()
  return {
    and: [
      { status: { equals: 'pending' } },
      { consentDate: { less_than: cutoff } },
      { confirmedAt: { exists: wasConfirmed } },
    ],
  }
}

/** Unsubscribed addresses past `NEWSLETTER_PROOF_YEARS` — deleted by the sweep. */
export function expiredNewsletterProofWhere(now: Date): Where {
  const cutoff = new Date(now)
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - NEWSLETTER_PROOF_YEARS)
  return {
    and: [
      { status: { equals: 'unsubscribed' } },
      { unsubscribedAt: { less_than: cutoff.toISOString() } },
    ],
  }
}

/** Contact-form messages older than `CONTACT_MESSAGE_MONTHS` — deleted by the sweep. */
export function expiredMessagesWhere(now: Date): Where {
  const cutoff = new Date(now)
  cutoff.setUTCMonth(cutoff.getUTCMonth() - CONTACT_MESSAGE_MONTHS)
  return { createdAt: { less_than: cutoff.toISOString() } }
}

/** Broadcast delivery rows (one address each) older than `DELIVERY_RECORD_MONTHS` and no longer pending — deleted by the sweep. */
export function expiredDeliveriesWhere(now: Date): Where {
  const cutoff = new Date(now)
  cutoff.setUTCMonth(cutoff.getUTCMonth() - DELIVERY_RECORD_MONTHS)
  // A row still `pending` is a broadcast in progress: its queue stays, however old.
  return {
    and: [
      { createdAt: { less_than: cutoff.toISOString() } },
      { status: { not_equals: 'pending' } },
    ],
  }
}
