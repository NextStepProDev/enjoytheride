import type { Payload } from 'payload'

import { expiredBookingsWhere, msUntilDailySweep } from '@/lib/retention'

/**
 * The nightly sweep (stage 4, 18.12.2026; from abcwspinania's
 * `accountCleanup.ts`): what the privacy policy promises about retention,
 * done without anyone remembering.
 */

/** What an anonymised booking shows in the panel instead of a name. */
export const ANONYMIZED_NAME = 'Dane usunięte'

/**
 * Strips the personal data from bookings past their retention
 * (`lib/retention.ts`). What stays: the trip, status, language, price,
 * deposit, the booking's date — the organiser's numbers, pointing to nobody.
 *
 * Through the database adapter, row by row: the collection would refuse
 * the empty required names, and its hook would rebuild `fullName` from them.
 */
export async function anonymizeExpiredBookings(payload: Payload, now = new Date()) {
  const { docs } = await payload.find({
    collection: 'bookings',
    where: expiredBookingsWhere(now),
    pagination: false,
    depth: 0,
    select: { status: true },
    overrideAccess: true,
  })
  const at = now.toISOString()
  for (const booking of docs) {
    await payload.db.updateOne({
      collection: 'bookings',
      id: booking.id,
      data: {
        firstName: '',
        lastName: '',
        fullName: ANONYMIZED_NAME,
        email: null,
        phone: null,
        birthDate: null,
        street: null,
        postalCode: null,
        city: null,
        country: null,
        companion: null,
        message: null,
        notes: null,
        consentText: null,
        consentDate: null,
        emailIssue: null,
        emailIssueAt: null,
        anonymizedAt: at,
      },
    })
  }
  if (docs.length) payload.logger.info(`Anonymised ${docs.length} booking(s) past retention`)
  return docs.length
}

/** Every step of the sweep, each failing on its own. Resolves when all are done. */
export async function runDailySweep(payload: Payload): Promise<void> {
  await anonymizeExpiredBookings(payload).catch((error: unknown) => {
    console.warn('Booking anonymisation failed, will retry tomorrow:', error)
  })
}

/**
 * Runs the sweep every night at `DAILY_SWEEP_HOUR` Polish time, from the
 * server process (`instrumentation.ts`). Not Payload's job queue: its cron
 * starts only when something calls `getPayload({ cron: true })`, and it
 * brings a table and endpoints for one nightly update (abcwspinania's
 * reasoning). `unref`'d, so it never keeps a process alive; a failure is a
 * warning, and the next night tries again — every step works from dates,
 * not from "since the last run", so a skipped night loses nothing.
 */
export function scheduleDailySweep(getPayload: () => Promise<Payload>): void {
  const next = () => {
    setTimeout(() => {
      void getPayload()
        .then(runDailySweep)
        .catch((error: unknown) => console.warn('Nightly sweep could not start:', error))
        .finally(next)
    }, msUntilDailySweep(new Date())).unref()
  }
  next()
}
