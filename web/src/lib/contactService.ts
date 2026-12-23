import type { Payload } from 'payload'

import type { Locale } from '@/i18n/config'
import { CONTACT_TOPIC_OPTIONS, type ContactCheck } from '@/lib/contactForm'
import { emailFailureReason } from '@/lib/email/failure'
import { publicUrl } from '@/lib/email/links'
import { contactSender } from '@/lib/email/senders'
import { contactNoticeEmail } from '@/lib/email/templates'
import { formatDateRange } from '@/lib/tripFormat'
import type { Message } from '@/payload-types'

/**
 * The contact form's message: saved, then Agata told (rule 44). Called by
 * the server action (`lib/contactAction.ts`) after its checks — and by the
 * integration tests, which cannot see an email the server sends.
 */

/**
 * Saves the message. The trip is METADATA, the message is what we are here
 * for: a trip gone from the site between the page and the send (deleted,
 * unpublished) is dropped, not allowed to fail the whole save and lose the
 * text (abcwspinania learned it the same way). `overrideAccess`: the
 * collection's `create` is `nobody` — the action did the checks REST would
 * skip.
 */
export async function saveContactMessage(
  payload: Payload,
  input: { check: ContactCheck; locale: Locale; consentText: string },
): Promise<Message> {
  const { values, tripId } = input.check
  const trip = tripId === null ? null : await publishedTripId(payload, tripId)
  return payload.create({
    collection: 'messages',
    data: {
      name: values.name,
      email: values.email,
      phone: values.phone || null,
      topic: values.topic || null,
      trip,
      message: values.message,
      status: 'new',
      locale: input.locale,
      consentText: input.consentText,
      consentDate: new Date().toISOString(),
    },
    overrideAccess: true,
  })
}

/** The id when it is a trip the visitor could see — published — or null. */
async function publishedTripId(payload: Payload, id: number): Promise<number | null> {
  try {
    const { totalDocs } = await payload.count({
      collection: 'trips',
      where: { and: [{ id: { equals: id } }, { _status: { equals: 'published' } }] },
      overrideAccess: true,
    })
    return totalDocs > 0 ? id : null
  } catch {
    return null
  }
}

/**
 * Emails Agata the whole message, `replyTo` = the person who wrote. Never
 * throws: the message is saved already, and the visitor's send succeeded.
 * A failure is written on the message ("Powiadomienie, które nie doszło")
 * and logged; the panel's count of new messages is how she finds it anyway.
 * `mailAllowed` false = over the daily cap (`visitorMailAllowed`): noted, not sent.
 * Without `ADMIN_NOTIFY_EMAIL` (local, CI) nothing is sent.
 */
export async function notifyOwnerOfMessage(
  payload: Payload,
  message: Message,
  mailAllowed = true,
): Promise<void> {
  if (!mailAllowed) {
    payload.logger.warn({ message: message.id }, 'Contact message kept without an email: daily cap')
    await noteEmailIssue(
      payload,
      message,
      'Strona wykorzystała dzienny limit powiadomień (możliwy spam), więc mail nie wyszedł',
    )
    return
  }
  const to = process.env.ADMIN_NOTIFY_EMAIL?.trim()
  if (!to) {
    payload.logger.warn('ADMIN_NOTIFY_EMAIL is not set — no email about a contact message')
    return
  }
  try {
    const email = contactNoticeEmail({
      name: message.name,
      email: message.email,
      phone: message.phone,
      topic: CONTACT_TOPIC_OPTIONS.find((option) => option.value === message.topic)?.label,
      trip: await tripLabel(payload, message.trip),
      message: message.message,
      lang: message.locale,
      panelUrl: `${publicUrl()}/admin/collections/messages/${message.id}`,
    })
    const sender = contactSender()
    await payload.sendEmail({
      to,
      // From `kontakt@`, not the bookings address: Agata tells a question
      // from a booking at a glance (`lib/email/senders.ts`).
      ...(sender ? { from: { address: sender.address, name: sender.name } } : {}),
      replyTo: message.email,
      subject: email.subject,
      html: email.html,
      text: email.text,
    })
  } catch (error) {
    payload.logger.error({ err: error, message: message.id }, 'Contact message email failed')
    await noteEmailIssue(payload, message, emailFailureReason(error))
  }
}

async function noteEmailIssue(payload: Payload, message: Message, emailIssue: string) {
  await payload
    .update({ collection: 'messages', id: message.id, data: { emailIssue }, overrideAccess: true })
    .catch((error: unknown) =>
      payload.logger.error({ err: error }, 'Could not note a failed email on the message'),
    )
}

/** "Majorka — Serra de Tramuntana, 13–20 marca 2027", in Polish (Agata's email). */
async function tripLabel(payload: Payload, trip: Message['trip']): Promise<string | null> {
  if (trip == null) return null
  const id = typeof trip === 'object' ? trip.id : trip
  const found = await payload
    .findByID({
      collection: 'trips',
      id,
      depth: 0,
      joins: false,
      locale: 'pl',
      overrideAccess: true,
    })
    .catch(() => null)
  if (!found) return null
  return `${found.title}, ${formatDateRange('pl', found.startDate, found.endDate)}`
}
