'use server'

import { getPayload } from 'payload'
import config from '@payload-config'

import { hasLocale } from '@/i18n/config'
import { actionAllowed } from '@/lib/actionLimit'
import { sendBookingEmails } from '@/lib/bookingEmails'
import { checkBooking, type BookingCheck, type BookingValues } from '@/lib/bookingForm'
import { createBooking } from '@/lib/bookingService'
import { bookingConsentForStorage } from '@/lib/consent'
import { getSiteConfig, getTermsInForce, getTripBySlug } from '@/lib/content'
import { polishDate } from '@/lib/polishDay'

export type BookingState =
  | { status: 'idle' }
  | {
      status: 'error'
      /** A message for the whole form (dictionary key), or none when fields carry the errors. */
      problem: 'tooManyAttempts' | 'closed' | 'failed' | null
      errors: BookingCheck['errors']
      values: Partial<BookingValues>
    }
  /** The same answer for a new booking and a repeated one — see `createBooking`. */
  | { status: 'done'; email: string }

/**
 * The booking form's action (`components/BookingForm.tsx`). `lang` and `slug`
 * are bound by the page — but a bound argument travels with the request, so
 * both are checked here like anything else the browser sends.
 *
 * Order: the rate limit first (every action that sends email — CLAUDE.md,
 * "Emails"), the trip, the fields, then the transaction; the emails only
 * after it committed.
 */
export async function bookTrip(
  lang: string,
  slug: string,
  _previous: BookingState,
  form: FormData,
): Promise<BookingState> {
  const fail = (
    problem: 'tooManyAttempts' | 'closed' | 'failed',
    values: Partial<BookingValues> = {},
  ): BookingState => ({ status: 'error', problem, errors: {}, values })
  if (!(await actionAllowed())) return fail('tooManyAttempts')
  if (!hasLocale(lang) || typeof slug !== 'string') return fail('closed')

  const trip = await getTripBySlug(lang, slug)
  if (!trip || !trip.title?.trim()) return fail('closed')

  const [siteConfig, terms] = await Promise.all([getSiteConfig(lang), getTermsInForce(lang)])
  const check = checkBooking(
    (name) => form.get(name),
    polishDate(new Date(trip.startDate)),
    !!terms,
  )
  if (Object.keys(check.errors).length > 0) {
    return { status: 'error', problem: null, errors: check.errors, values: check.values }
  }

  try {
    const payload = await getPayload({ config })
    const result = await createBooking(payload, {
      tripId: trip.id,
      values: check.values,
      locale: lang,
      consentText: bookingConsentForStorage(lang, siteConfig.company),
      termsVersion: terms?.label ?? null,
    })
    if (result.kind === 'unavailable') return fail('closed', check.values)
    if (result.kind === 'created') await sendBookingEmails(payload, result.booking, result.trip)
    return { status: 'done', email: check.values.email }
  } catch (error) {
    console.error('booking failed', error)
    return fail('failed', check.values)
  }
}
