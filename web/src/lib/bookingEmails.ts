import type { Payload } from 'payload'

import { localePath } from '@/i18n/config'
import { participantExtras, polishExtras } from '@/lib/bookedExtras'
import { streetLine } from '@/lib/bookingAddress'
import { bookingSourceLabel } from '@/lib/bookings'
import { emailFailureReason } from '@/lib/email/failure'
import { bookingNoticeEmail, bookingReceivedEmail } from '@/lib/email/templates'
import { publicUrl, SERVICE_EMAILS_UNSUBSCRIBE_PATH } from '@/lib/email/links'
import type { Booking, Trip } from '@/payload-types'

/**
 * The emails of a booking, sent AFTER its transaction is committed: a failed
 * email never undoes a booking. Each separately — the participant's failing
 * does not stop Agata's.
 *
 * There is NO queue and no automatic retry. A failure is written on the
 * booking ("Mail, który nie doszedł", `recordEmailIssue`, as in
 * abcwspinania): Agata sees it in the panel — the list says how many are
 * open — and sends the confirmation again with the button on the booking,
 * e.g. the next day when Brevo's daily limit (300) has reset.
 */

function owner(): string | undefined {
  return process.env.ADMIN_NOTIFY_EMAIL?.trim() || undefined
}

function emailData(booking: Booking, trip: Trip) {
  return {
    lang: booking.locale,
    firstName: booking.firstName,
    lastName: booking.lastName,
    tripTitle: trip.title,
    startDate: trip.startDate,
    endDate: trip.endDate,
    price: booking.price ?? trip.price,
    extras: participantExtras(booking.locale, booking.extras),
    deposit: booking.deposit ?? 0,
    depositPercent: booking.depositPercent,
    waitlist: booking.status === 'waitlist',
  }
}

const panelTime = new Intl.DateTimeFormat('pl-PL', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Warsaw',
})

/**
 * Notes a failed email on the booking. An issue not yet handled is ADDED to
 * (the confirmation and the notice failing together both show); once ticked
 * "Załatwione" the next one starts over. Never throws — a booking with an
 * unrecorded issue is still a booking.
 */
export async function recordEmailIssue(
  payload: Payload,
  bookingId: number,
  what: string,
  error: unknown,
): Promise<void> {
  payload.logger.error({ err: error, booking: bookingId }, `Booking email failed: ${what}`)
  try {
    const current = await payload.findByID({
      collection: 'bookings',
      id: bookingId,
      depth: 0,
      overrideAccess: true,
    })
    const line = `${panelTime.format(new Date())} — ${what}: ${emailFailureReason(error)}`
    const open = current.emailIssue && !current.emailIssueHandled ? current.emailIssue : null
    await payload.update({
      collection: 'bookings',
      id: bookingId,
      data: {
        emailIssue: (open ? `${open}\n${line}` : line).slice(-2000),
        emailIssueAt: new Date().toISOString(),
        emailIssueHandled: false,
      },
      overrideAccess: true,
    })
  } catch (writeError) {
    payload.logger.error({ err: writeError }, 'Could not note a failed email on the booking')
  }
}

/**
 * The confirmation to the participant, in their language, `replyTo` = Agata
 * (the email says to reply to change or cancel; the sender address has no
 * mailbox). In English its own `List-Unsubscribe` with the `/en` page.
 * Throws when the send fails — the caller decides what to note.
 */
export async function sendConfirmation(payload: Payload, booking: Booking, trip: Trip) {
  if (!booking.email) throw new Error('Zapis nie ma adresu e-mail')
  const email = bookingReceivedEmail(emailData(booking, trip))
  const replyTo = owner()
  await payload.sendEmail({
    to: booking.email,
    ...(replyTo ? { replyTo } : {}),
    subject: email.subject,
    html: email.html,
    text: email.text,
    ...(booking.locale === 'en'
      ? {
          headers: {
            'List-Unsubscribe': `<${publicUrl()}${localePath('en', SERVICE_EMAILS_UNSUBSCRIBE_PATH)}>`,
          },
        }
      : {}),
  })
}

/** Both emails after a booking from the site. Never throws. */
export async function sendBookingEmails(
  payload: Payload,
  booking: Booking,
  trip: Trip,
): Promise<void> {
  if (booking.email) {
    try {
      await sendConfirmation(payload, booking, trip)
    } catch (err) {
      await recordEmailIssue(payload, booking.id, 'Potwierdzenie zapisu do uczestnika', err)
    }
  }

  // Agata's notice — without `ADMIN_NOTIFY_EMAIL` (local, CI) not sent.
  const to = owner()
  if (!to) return
  const notice = bookingNoticeEmail({
    ...emailData(booking, trip),
    extras: polishExtras(booking.extras),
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
      streetLine(booking),
      [booking.postalCode, booking.city].filter(Boolean).join(' '),
      booking.country,
    ]
      .filter(Boolean)
      .join(', '),
    emergency: [booking.emergencyName, booking.emergencyPhone].filter(Boolean).join(', '),
    invoice: booking.invoiceName
      ? [
          booking.invoiceName,
          booking.invoiceStreet,
          [booking.invoicePostalCode, booking.invoiceCity].filter(Boolean).join(' '),
          booking.invoiceNip && `NIP ${booking.invoiceNip}`,
        ]
          .filter(Boolean)
          .join(', ')
      : '',
    discountCode: booking.discountCode,
    imageConsent: Boolean(booking.imageConsentText),
    companion: booking.companion,
    source: bookingSourceLabel(booking.source),
    message: booking.message,
    panelUrl: `${publicUrl()}/admin/collections/bookings/${booking.id}`,
  })
  try {
    await payload.sendEmail({
      to,
      ...(booking.email ? { replyTo: booking.email } : {}),
      subject: notice.subject,
      html: notice.html,
      text: notice.text,
    })
  } catch (err) {
    // Noted too: the panel's count is how Agata learns of a booking whose
    // notice never came (the confirmation may have failed the same way).
    await recordEmailIssue(payload, booking.id, 'Powiadomienie o zapisie do Ciebie', err)
  }
}

/**
 * "Wyślij potwierdzenie ponownie" in the panel. On success the issue is
 * marked handled, with a line saying when it went; on failure a new line is
 * noted. Returns the message the button shows.
 */
export async function resendConfirmation(
  payload: Payload,
  bookingId: number,
): Promise<{ ok: boolean; message: string }> {
  const booking = await payload.findByID({
    collection: 'bookings',
    id: bookingId,
    depth: 0,
    overrideAccess: true,
  })
  if (!booking.email) return { ok: false, message: 'Ten zapis nie ma adresu e-mail.' }
  const tripId = typeof booking.trip === 'object' ? booking.trip.id : booking.trip
  const trip = await payload.findByID({
    collection: 'trips',
    id: tripId,
    depth: 0,
    joins: false,
    locale: booking.locale,
    overrideAccess: true,
  })
  try {
    await sendConfirmation(payload, booking, trip)
  } catch (err) {
    await recordEmailIssue(payload, booking.id, 'Ponowne potwierdzenie zapisu', err)
    return { ok: false, message: `Nie wysłano: ${emailFailureReason(err)}.` }
  }
  const line = `${panelTime.format(new Date())} — potwierdzenie wysłane ponownie`
  await payload.update({
    collection: 'bookings',
    id: booking.id,
    data: {
      emailIssue: booking.emailIssue ? `${booking.emailIssue}\n${line}` : line,
      emailIssueHandled: true,
    },
    overrideAccess: true,
  })
  return { ok: true, message: `Wysłane na ${booking.email}.` }
}
