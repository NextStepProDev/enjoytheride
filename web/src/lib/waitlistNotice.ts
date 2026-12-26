import type { Payload, PayloadRequest } from 'payload'

import { takenPlaces } from '@/lib/bookingService'
import { placesLeft, tripBookingStatus } from '@/lib/bookings'
import { publicUrl } from '@/lib/email/links'
import { placeFreedEmail } from '@/lib/email/templates'
import { startOfPolishDay } from '@/lib/polishDay'

/**
 * "Zwolniło się miejsce" — tells Agata that a trip with a waiting list has a
 * free place again (from abcwspinania, decided 18.12.2026). Called from the
 * hooks: a booking that stopped holding a place (`tripWithFreedPlace`), a
 * trip given more places, or reopened from "Brak miejsc". Nobody is moved
 * up automatically.
 *
 * Counted with the hook's `req`, inside its transaction, so the change that
 * freed the place is already in the count. Never throws — a failed email
 * must not undo Agata's change in the panel.
 */
export async function announceFreedPlace(
  payload: Payload,
  tripId: number,
  req?: Partial<PayloadRequest>,
): Promise<void> {
  try {
    // Without `ADMIN_NOTIFY_EMAIL` (local, CI) not sent, as Agata's booking notice.
    const to = process.env.ADMIN_NOTIFY_EMAIL?.trim()
    if (!to) return
    const trip = await payload.findByID({
      collection: 'trips',
      id: tripId,
      depth: 0,
      locale: 'pl',
      fallbackLocale: false,
      joins: false,
      req,
      overrideAccess: true,
      disableErrors: true,
    })
    if (!trip) return
    // A trip already over has no place to give (rule 25: Polish days).
    if (Date.parse(trip.endDate) < startOfPolishDay(new Date()).getTime()) return
    const taken = await takenPlaces(payload, tripId, req)
    // Agata's own "Brak miejsc" keeps the trip closed: nothing to announce. Those
    // who wait close it for new bookings only — here they are the reason to write.
    if (tripBookingStatus(trip.bookingStatus, trip.places, taken, 0) === 'full') return
    const { docs: waiting } = await payload.find({
      collection: 'bookings',
      where: { and: [{ trip: { equals: tripId } }, { status: { equals: 'waitlist' } }] },
      sort: 'createdAt',
      limit: 20,
      depth: 0,
      req,
      overrideAccess: true,
    })
    if (waiting.length === 0) return
    const email = placeFreedEmail({
      tripTitle: trip.title ?? '',
      startDate: trip.startDate,
      endDate: trip.endDate,
      placesLeft: placesLeft(trip.places, taken),
      waiting: waiting.map((b) => ({
        name: [b.firstName, b.lastName].filter(Boolean).join(' '),
        phone: b.phone ?? null,
        email: b.email ?? null,
      })),
      panelUrl: `${publicUrl()}/admin/collections/trips/${tripId}`,
    })
    await payload.sendEmail({ to, subject: email.subject, html: email.html, text: email.text })
  } catch (error) {
    payload.logger.error({ err: error, trip: tripId }, 'Failed to announce a freed place')
  }
}
