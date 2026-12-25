'use server'

import { refresh } from 'next/cache'
import { getPayload } from 'payload'
import config from '@payload-config'

import { hasLocale } from '@/i18n/config'
import { actionAllowed, bookingAllowed, visitorMailAllowed } from '@/lib/actionLimit'
import { sendBookingEmails } from '@/lib/bookingEmails'
import {
  checkBooking,
  WAITLIST_FIELD,
  type BookingCheck,
  type BookingValues,
} from '@/lib/bookingForm'
import { normalizeEmail } from '@/lib/bookings'
import { createBooking } from '@/lib/bookingService'
import { bookingConsentForStorage, imageConsentForStorage } from '@/lib/consent'
import { subscribe } from '@/lib/newsletter'
import {
  getSiteConfig,
  getStandardInformationFormInForce,
  getTermsInForce,
  getTripBySlug,
} from '@/lib/content'
import { OFFER_FIELD, offerKey, offeredExtras } from '@/lib/extras'
import { judgeForm } from '@/lib/formGuard'
import { polishDate } from '@/lib/polishDay'

export type BookingState =
  | { status: 'idle' }
  | {
      status: 'error'
      /** A message for the whole form (dictionary key), or none when fields carry the errors. */
      problem: 'tooManyAttempts' | 'closed' | 'failed' | 'tooFast' | 'changed' | 'nowFull' | null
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
    problem: 'tooManyAttempts' | 'closed' | 'failed' | 'tooFast' | 'changed' | 'nowFull',
    values: Partial<BookingValues> = {},
  ): BookingState => ({ status: 'error', problem, errors: {}, values })
  if (!(await actionAllowed())) return fail('tooManyAttempts')
  if (!hasLocale(lang) || typeof slug !== 'string') return fail('closed')

  // A bot gets the same "thank you" as a person, and nothing is saved or
  // sent (`lib/formGuard.ts`): an error would tell it what to change.
  // Except "too fast": a person with the browser's autofill can be quick,
  // and losing their booking in silence is worse than a bot learning to
  // wait — they are asked to check and send again, with the form kept.
  const verdict = judgeForm((name) => form.get(name), process.env.PAYLOAD_SECRET ?? '', Date.now())
  if (verdict === 'tooFast') {
    const trip = await getTripBySlug(lang, slug)
    const offered = trip ? offeredExtras(trip) : []
    const kept = checkBooking((name) => form.get(name), '9999-12-31', false, false, offered).values
    return fail('tooFast', kept)
  }
  if (verdict !== 'person') {
    console.warn(`booking form: bot caught (${verdict})`)
    const typed = form.get('email')
    return { status: 'done', email: typeof typed === 'string' ? normalizeEmail(typed) : '' }
  }

  const trip = await getTripBySlug(lang, slug)
  if (!trip || !trip.title?.trim()) return fail('closed')

  const [siteConfig, terms, sfi] = await Promise.all([
    getSiteConfig(lang),
    getTermsInForce(lang),
    getStandardInformationFormInForce(lang),
  ])
  const offered = offeredExtras(trip)
  const check = checkBooking(
    (name) => form.get(name),
    polishDate(new Date(trip.startDate)),
    !!terms,
    !!sfi,
    offered,
  )
  // Not what the form showed any more (`offerKey`): the page is rendered
  // again with today's price, deposit and extras, and nothing is booked until the
  // person has seen them.
  if (form.get(OFFER_FIELD) !== offerKey(trip.price, siteConfig.depositPercent, offered)) {
    refresh()
    return fail('changed', check.values)
  }
  if (Object.keys(check.errors).length > 0) {
    return { status: 'error', problem: null, errors: check.errors, values: check.values }
  }
  // The places ran out while the form was being filled in: the person is told, and
  // sends again for the waiting list. Without it they read "booked" on the page
  // and learnt the truth from the email (found 25.12.2026).
  if (trip.bookingStatus === 'full' && !form.get(WAITLIST_FIELD)) {
    refresh()
    return fail('nowFull', check.values)
  }

  if (!(await bookingAllowed())) return fail('tooManyAttempts', check.values)

  try {
    const payload = await getPayload({ config })
    const result = await createBooking(payload, {
      tripId: trip.id,
      values: check.values,
      locale: lang,
      consentText: bookingConsentForStorage(lang, siteConfig.company),
      termsVersion: terms?.label ?? null,
      sfiVersion: sfi?.label ?? null,
      imageConsentText: check.values.image
        ? imageConsentForStorage(lang, siteConfig.company)
        : null,
    })
    if (result.kind === 'unavailable') return fail('closed', check.values)
    if (result.kind === 'created') {
      await sendBookingEmails(payload, result.booking, result.trip)
      // The voluntary marketing box = a newsletter sign-up (decided 21.12.2026):
      // the same double opt-in as the footer's form — a pending row and an
      // email with a button, nothing sent to the list until it is clicked. A
      // repeated booking (`duplicate`) sends nothing, as for the booking itself.
      // After the commit, on its own: a failure never undoes a booking.
      if (check.values.marketing) {
        // Under the site-wide daily cap, like the footer's form, but not its
        // per-address budget: a family books from one address, and each booking
        // has already spent one of `bookingAllowed`. Over the cap the booking
        // stands and only the sign-up is left out, with a warning in the log.
        if (visitorMailAllowed()) {
          try {
            await subscribe(payload, check.values.email, lang, siteConfig.company)
          } catch (error) {
            console.error('newsletter sign-up from the booking form failed', error)
          }
        } else {
          console.warn('booking form: newsletter sign-up over its budget, booking kept')
        }
      }
    }
    return { status: 'done', email: check.values.email }
  } catch (error) {
    console.error('booking failed', error)
    return fail('failed', check.values)
  }
}
