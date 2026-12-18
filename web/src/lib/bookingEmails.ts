import type { Payload } from 'payload'

import { localePath } from '@/i18n/config'
import { bookingNoticeEmail, bookingReceivedEmail } from '@/lib/email/templates'
import { publicUrl, SERVICE_EMAILS_UNSUBSCRIBE_PATH } from '@/lib/email/links'
import type { Booking, Trip } from '@/payload-types'

/**
 * The two emails after a booking, sent AFTER its transaction is committed:
 * a failed email never undoes a booking. Each separately — the participant's
 * failing does not stop Agata's.
 *
 * - To the participant, in their language, `replyTo` = Agata's mailbox
 *   (`ADMIN_NOTIFY_EMAIL`): the email tells them to reply to change or
 *   cancel, and the sender address has no mailbox behind it. In English it
 *   sets its own `List-Unsubscribe` with the `/en` page (CLAUDE.md, "Emails").
 *   A failure is written on the booking ("Mail, który nie doszedł"), so
 *   Agata sees it in the panel — there is no queue and no retry.
 * - To Agata, in Polish, `replyTo` = the participant: one click to answer.
 *   Without `ADMIN_NOTIFY_EMAIL` (local, CI) it is not sent.
 */
export async function sendBookingEmails(
  payload: Payload,
  booking: Booking,
  trip: Trip,
): Promise<void> {
  const lang = booking.locale
  const owner = process.env.ADMIN_NOTIFY_EMAIL?.trim()
  const common = {
    lang,
    firstName: booking.firstName,
    lastName: booking.lastName,
    tripTitle: trip.title,
    startDate: trip.startDate,
    endDate: trip.endDate,
    price: booking.price ?? trip.price,
    deposit: booking.deposit ?? 0,
    waitlist: booking.status === 'waitlist',
  }

  if (booking.email) {
    const email = bookingReceivedEmail(common)
    try {
      await payload.sendEmail({
        to: booking.email,
        ...(owner ? { replyTo: owner } : {}),
        subject: email.subject,
        html: email.html,
        text: email.text,
        ...(lang === 'en'
          ? {
              headers: {
                'List-Unsubscribe': `<${publicUrl()}${localePath('en', SERVICE_EMAILS_UNSUBSCRIBE_PATH)}>`,
              },
            }
          : {}),
      })
    } catch (err) {
      payload.logger.error({ err, booking: booking.id }, 'booking email to participant failed')
      await payload
        .update({
          collection: 'bookings',
          id: booking.id,
          data: {
            emailIssue: `Potwierdzenie zapisu (${new Date().toISOString().slice(0, 10)}): ${
              err instanceof Error ? err.message : String(err)
            }`,
          },
          overrideAccess: true,
        })
        .catch((error) => payload.logger.error({ err: error }, 'could not record the email issue'))
    }
  }

  if (owner) {
    const notice = bookingNoticeEmail({
      ...common,
      email: booking.email ?? '',
      phone: booking.phone ?? '',
      birthDate: booking.birthDate
        ? new Intl.DateTimeFormat('pl-PL', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            timeZone: 'Europe/Warsaw',
          }).format(new Date(booking.birthDate))
        : '',
      address: [
        booking.street,
        [booking.postalCode, booking.city].filter(Boolean).join(' '),
        booking.country,
      ]
        .filter(Boolean)
        .join(', '),
      companion: booking.companion,
      message: booking.message,
      panelUrl: `${publicUrl()}/admin/collections/bookings/${booking.id}`,
    })
    try {
      await payload.sendEmail({
        to: owner,
        ...(booking.email ? { replyTo: booking.email } : {}),
        subject: notice.subject,
        html: notice.html,
        text: notice.text,
      })
    } catch (err) {
      payload.logger.error({ err, booking: booking.id }, 'booking notice to the owner failed')
    }
  }
}
